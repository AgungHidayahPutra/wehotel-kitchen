<?php

namespace App\Services\Orders;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\LocationCategory;
use App\Models\OrderLocation;
use App\Models\OrderSession;
use App\Models\OrderSessionEvent;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderSessionService
{
    public function __construct(
        private readonly RestoOrderAccess $access
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Read Queries
    |--------------------------------------------------------------------------
    */

    private function query(): Builder
    {
        return OrderSession::query()
            ->select('order_sessions.*')
            ->with('location:id,code,name,is_active')
            ->withCount('orders')
            ->withMax(
                'events as latest_event_id',
                'id'
            )
            ->selectSub(
                DB::table('captain_order_items')
                    ->join(
                        'captain_orders',
                        'captain_orders.id',
                        '=',
                        'captain_order_items.captain_order_id'
                    )
                    ->whereColumn(
                        'captain_orders.order_session_id',
                        'order_sessions.id'
                    )
                    ->where(
                        'captain_orders.status',
                        CaptainOrder::STATUS_SUBMITTED
                    )
                    ->where(
                        'captain_order_items.status',
                        '!=',
                        CaptainOrderItem::STATUS_CANCELLED
                    )
                    ->selectRaw(
                        'COALESCE(SUM(captain_order_items.quantity), 0)'
                    ),
                'ordered_quantity'
            );
    }

    private function payload(
        OrderSession $session
    ): array {
        return [
            'id' => $session->id,

            'session_number' => $session->sessionNumber(),

            'guest_name' => $session->guest_name,

            'status' => $session->status,

            'current_location_id' => $session->current_location_id,

            'location' => $session->location,

            'opened_by_user_id' => $session->opened_by_user_id,

            'opened_at' => $session->opened_at
                ?->toIso8601String(),

            'closed_at' => $session->closed_at
                ?->toIso8601String(),

            'orders_count' => (int) $session->orders_count,

            'ordered_quantity' => (int) $session->ordered_quantity,

            'latest_event_id' => $session->latest_event_id !== null
                    ? (int) $session->latest_event_id
                    : null,
        ];
    }

    public function activeSessions(
        ?int $locationId = null
    ): LengthAwarePaginator {
        return $this->query()
            ->where(
                'status',
                OrderSession::STATUS_OPEN
            )
            ->when(
                $locationId !== null,
                fn (Builder $query) => $query->where(
                    'current_location_id',
                    $locationId
                )
            )
            ->orderByDesc('opened_at')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(
                fn (OrderSession $session) => $this->payload($session)
            );
    }

    /*
|--------------------------------------------------------------------------
| Session History
|--------------------------------------------------------------------------
*/

    public function history(
        array $filters = []
    ): array {
        $cancelEvent = static function (
            Builder $query
        ): void {
            $query->where(
                'event_type',
                OrderSessionEvent::TYPE_EMPTY_CANCELLED
            );
        };

        $query = $this->query()
            ->whereIn('order_sessions.status', [
                OrderSession::STATUS_OPEN,
                OrderSession::STATUS_CLOSED,
            ])
            ->withExists([
                'events as has_empty_cancellation' => $cancelEvent,
            ]);

        /*
|--------------------------------------------------------------------------
| Filter Session Opening Date
|--------------------------------------------------------------------------
*/

        $dateRange = HistoryDateRange::resolve(
            $filters
        );

        if ($dateRange !== null) {
            $bounds = HistoryDateRange::sessionBounds(
                $dateRange
            );

            $query
                ->where(
                    'order_sessions.opened_at',
                    '>=',
                    $bounds['start']
                )
                ->where(
                    'order_sessions.opened_at',
                    '<',
                    $bounds['end_exclusive']
                );
        }

        /*
        |--------------------------------------------------------------------------
        | Filter Current Location
        |--------------------------------------------------------------------------
        */

        if (! empty($filters['location_id'])) {
            $query->where(
                'order_sessions.current_location_id',
                (int) $filters['location_id']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Filter Opening Staff
        |--------------------------------------------------------------------------
        */

        if (! empty($filters['opened_by_user_id'])) {
            $query->where(
                'order_sessions.opened_by_user_id',
                (int) $filters['opened_by_user_id']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Filter History Status
        |--------------------------------------------------------------------------
        */

        $status = $filters['status'] ?? null;

        if ($status === 'open') {
            $query->where(
                'order_sessions.status',
                OrderSession::STATUS_OPEN
            );
        }

        if ($status === 'cancelled') {
            $query
                ->where(
                    'order_sessions.status',
                    OrderSession::STATUS_CLOSED
                )
                ->whereHas(
                    'events',
                    $cancelEvent
                );
        }

        if ($status === 'closed') {
            $query
                ->where(
                    'order_sessions.status',
                    OrderSession::STATUS_CLOSED
                )
                ->whereDoesntHave(
                    'events',
                    $cancelEvent
                );
        }

        /*
        |--------------------------------------------------------------------------
        | Search Session Number / Guest / Captain Order
        |--------------------------------------------------------------------------
        */

        $keyword = trim(
            $filters['q'] ?? ''
        );

        if ($keyword !== '') {
            /*
             * Escape LIKE wildcard characters.
             */

            $pattern = '%'.str_replace(
                ['!', '%', '_'],
                ['!!', '!%', '!_'],
                $keyword
            ).'%';

            $query->where(
                function (Builder $search) use (
                    $keyword,
                    $pattern
                ) {
                    $search->whereRaw(
                        "order_sessions.guest_name LIKE ? ESCAPE '!'",
                        [$pattern]
                    );

                    /*
                     * Session number is generated
                     * from the session ID.
                     */

                    if (
                        preg_match(
                            '/^(?:SES-)?([0-9]+)$/i',
                            $keyword,
                            $matches
                        )
                    ) {
                        $sessionId = filter_var(
                            ltrim($matches[1], '0'),
                            FILTER_VALIDATE_INT,
                            [
                                'options' => [
                                    'min_range' => 1,
                                ],
                            ]
                        );

                        if ($sessionId !== false) {
                            $search->orWhere(
                                'order_sessions.id',
                                $sessionId
                            );
                        }
                    }

                    /*
                     * Find a session by its
                     * Captain Order number.
                     */

                    $search->orWhereHas(
                        'orders',
                        function (
                            Builder $orders
                        ) use ($pattern) {
                            $orders->whereRaw(
                                "co_number LIKE ? ESCAPE '!'",
                                [$pattern]
                            );
                        }
                    );
                }
            );
        }

        /*
|--------------------------------------------------------------------------
| Filtered Session Summary
|--------------------------------------------------------------------------
*/

        $summaryQuery = (clone $query)
            ->select('order_sessions.status')
            ->withExists([
                'events as has_empty_cancellation' => $cancelEvent,
            ]);

        $summary = DB::query()
            ->fromSub(
                $summaryQuery,
                'history_sessions'
            )
            ->selectRaw(
                '
            COUNT(*) AS total_sessions,

            COALESCE(SUM(
                CASE
                    WHEN status = ?
                    THEN 1
                    ELSE 0
                END
            ), 0) AS open_sessions,

            COALESCE(SUM(
                CASE
                    WHEN status = ?
                    AND has_empty_cancellation = 1
                    THEN 1
                    ELSE 0
                END
            ), 0) AS cancelled_sessions,

            COALESCE(SUM(
                CASE
                    WHEN status = ?
                    AND has_empty_cancellation = 0
                    THEN 1
                    ELSE 0
                END
            ), 0) AS closed_sessions
        ',
                [
                    OrderSession::STATUS_OPEN,
                    OrderSession::STATUS_CLOSED,
                    OrderSession::STATUS_CLOSED,
                ]
            )
            ->first();

        /*
        |--------------------------------------------------------------------------
        | Pagination & Response
        |--------------------------------------------------------------------------
        */

        $page = $query
            ->orderByDesc('order_sessions.opened_at')
            ->orderByDesc('order_sessions.id')
            ->paginate(20)
            ->withQueryString()
            ->through(
                function (OrderSession $session): array {
                    $historyStatus =
                        $session->status
                            === OrderSession::STATUS_OPEN
                        ? 'open'
                        : (
                            $session->has_empty_cancellation
                                ? 'cancelled'
                                : 'closed'
                        );

                    return [
                        ...$this->payload($session),

                        'history_status' => $historyStatus,

                        'is_cancelled' => $historyStatus === 'cancelled',
                    ];
                }
            );

        return [
            ...$page->toArray(),

            'summary' => [
                'total_sessions' => (int) $summary->total_sessions,

                'open_sessions' => (int) $summary->open_sessions,

                'cancelled_sessions' => (int) $summary->cancelled_sessions,

                'closed_sessions' => (int) $summary->closed_sessions,
            ],
        ];
    }

    public function summary(
        int $sessionId
    ): array {
        return $this->payload(
            $this->query()->findOrFail($sessionId)
        );
    }

    /*
|--------------------------------------------------------------------------
| Session Menu Summary
|--------------------------------------------------------------------------
*/

    private function menuSummary(
        int $sessionId
    ): array {
        $items = DB::table('captain_order_items as items')
            ->join(
                'captain_orders as orders',
                'orders.id',
                '=',
                'items.captain_order_id'
            )

            ->where(
                'orders.order_session_id',
                $sessionId
            )

            ->where(
                'orders.status',
                CaptainOrder::STATUS_SUBMITTED
            )

            ->where(
                'items.status',
                '!=',
                CaptainOrderItem::STATUS_CANCELLED
            )

            ->select([
                'items.menu_item_id',
                'items.menu_code',
                'items.menu_name',
                'items.item_type',
                'items.station_code',
                'items.station_name',
            ])

            ->selectRaw(
                'SUM(items.quantity) as total_quantity'
            )

            ->selectRaw(
                'COUNT(DISTINCT orders.id) as orders_count'
            )

            ->groupBy(
                'items.menu_item_id',
                'items.menu_code',
                'items.menu_name',
                'items.item_type',
                'items.station_code',
                'items.station_name'
            )

            ->orderBy('items.menu_name')
            ->orderBy('items.menu_code')
            ->orderBy('items.station_code')

            ->get()

            ->map(fn ($item): array => [
                'menu_item_id' => $item->menu_item_id !== null
                        ? (int) $item->menu_item_id
                        : null,

                'menu_code' => $item->menu_code,

                'menu_name' => $item->menu_name,

                'item_type' => $item->item_type,

                'station_code' => $item->station_code,

                'station_name' => $item->station_name,

                'total_quantity' => (int) $item->total_quantity,

                'orders_count' => (int) $item->orders_count,
            ]);

        return [
            'menu_count' => $items->count(),

            'total_quantity' => (int) $items->sum('total_quantity'),

            'kitchen_quantity' => (int) $items
                ->where('station_code', 'KITCHEN')
                ->sum('total_quantity'),

            'resto_quantity' => (int) $items
                ->where('station_code', 'RESTO')
                ->sum('total_quantity'),

            'items' => $items->values()->all(),
        ];
    }

    public function detail(
        int $sessionId
    ): array {
        $session = $this->query()
            ->findOrFail($sessionId);

        /*
        |--------------------------------------------------------------------------
        | Captain Order Summary
        |--------------------------------------------------------------------------
        */

        $orders = $session->orders()
            ->withCount('items')

            ->withSum(
                'items as original_quantity',
                'quantity'
            )

            ->withSum([
                'items as kitchen_quantity' => fn (Builder $query) => $query->where(
                    'station_code',
                    'KITCHEN'
                ),
            ], 'quantity')

            ->withSum([
                'items as resto_quantity' => fn (Builder $query) => $query->where(
                    'station_code',
                    'RESTO'
                ),
            ], 'quantity')

            ->orderByDesc('ordered_at')
            ->orderByDesc('id')

            ->paginate(
                30,
                ['*'],
                'orders_page'
            )

            ->withQueryString()

            ->through(function (CaptainOrder $order): array {
                return [
                    ...$order->toArray(),

                    'items_count' => (int) $order->items_count,

                    'original_quantity' => (int) $order->original_quantity,

                    'total_quantity' => (int) $order->original_quantity,

                    'kitchen_quantity' => (int) $order->kitchen_quantity,

                    'resto_quantity' => (int) $order->resto_quantity,
                ];
            });

        /*
        |--------------------------------------------------------------------------
        | Session Event History
        |--------------------------------------------------------------------------
        */

        $events = $session->events()
            ->orderByDesc('occurred_at')
            ->orderByDesc('id')

            ->paginate(
                30,
                ['*'],
                'events_page'
            )

            ->withQueryString();

        return [
            'session' => $this->payload($session),

            'orders' => $orders,

            'events' => $events,

            'menu_summary' => $this->menuSummary(
                $session->id
            ),
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Open Session
    |--------------------------------------------------------------------------
    */

    public function open(
        User $actor,
        int $locationId,
        ?string $guestName,
        string $requestKey
    ): array {
        $guestName = trim(
            $guestName ?? ''
        );

        $guestName = $guestName !== ''
            ? $guestName
            : null;

        $requestKey = strtolower(
            $requestKey
        );

        $requestHash = $this->hash([
            'action' => 'open',

            'location_id' => $locationId,

            'guest_name' => $guestName,
        ]);

        $result = DB::transaction(
            function () use (
                $actor,
                $locationId,
                $guestName,
                $requestKey,
                $requestHash
            ) {
                $user = $this->access
                    ->lockActor($actor);

                $replay = $this->findReplay(
                    $user,
                    $requestKey,
                    $requestHash
                );

                if ($replay !== null) {
                    return [
                        'session_id' => $replay->order_session_id,

                        'replayed' => true,
                    ];
                }

                $location = $this
                    ->availableLocation(
                        $locationId
                    );

                $now = now();

                $session = OrderSession::create([
                    'current_location_id' => $location->id,

                    'guest_name' => $guestName,

                    'status' => OrderSession::STATUS_OPEN,

                    'opened_by_user_id' => $user->id,

                    'opened_at' => $now,
                ]);

                $this->recordEvent(
                    session: $session,
                    actor: $user,
                    type: OrderSessionEvent::TYPE_OPENED,
                    from: null,
                    to: $location,
                    requestKey: $requestKey,
                    requestHash: $requestHash
                );

                return [
                    'session_id' => $session->id,

                    'replayed' => false,
                ];
            },
            3
        );

        return [
            'session' => $this->summary(
                $result['session_id']
            ),

            'replayed' => $result['replayed'],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Transfer Session Location
    |--------------------------------------------------------------------------
    */

    public function transfer(
        User $actor,
        int $sessionId,
        int $locationId,
        int $expectedEventId,
        string $requestKey
    ): array {
        $requestKey = strtolower(
            $requestKey
        );

        $requestHash = $this->hash([
            'action' => 'transfer',

            'session_id' => $sessionId,

            'location_id' => $locationId,

            'expected_event_id' => $expectedEventId,
        ]);

        $result = DB::transaction(
            function () use (
                $actor,
                $sessionId,
                $locationId,
                $expectedEventId,
                $requestKey,
                $requestHash
            ) {
                $user = $this->access
                    ->lockActor($actor);

                $replay = $this->findReplay(
                    $user,
                    $requestKey,
                    $requestHash
                );

                if ($replay !== null) {
                    return [
                        'session_id' => $replay->order_session_id,

                        'replayed' => true,
                    ];
                }

                $session = OrderSession::query()
                    ->lockForUpdate()
                    ->findOrFail($sessionId);

                if (! $session->isOpen()) {
                    $this->fail(
                        'session',
                        'Sesi yang sudah ditutup tidak dapat dipindahkan.'
                    );
                }

                $latestEvent = $session->events()
                    ->orderByDesc('id')
                    ->lockForUpdate()
                    ->first();

                if (
                    (int) ($latestEvent?->id ?? 0)
                    !== $expectedEventId
                ) {
                    $this->fail(
                        'expected_event_id',
                        'Sesi telah diperbarui oleh petugas lain. Muat ulang data sebelum memindahkan lokasi.'
                    );
                }

                if (
                    (int) $session->current_location_id
                    === $locationId
                ) {
                    $this->fail(
                        'location_id',
                        'Lokasi tujuan sama dengan lokasi sesi saat ini.'
                    );
                }

                $from = OrderLocation::query()
                    ->lockForUpdate()
                    ->findOrFail(
                        $session->current_location_id
                    );

                $to = $this->availableLocation(
                    $locationId
                );

                $session->update([
                    'current_location_id' => $to->id,
                ]);

                $this->recordEvent(
                    session: $session,
                    actor: $user,
                    type: OrderSessionEvent::TYPE_TRANSFERRED,
                    from: $from,
                    to: $to,
                    requestKey: $requestKey,
                    requestHash: $requestHash
                );

                return [
                    'session_id' => $session->id,

                    'replayed' => false,
                ];
            },
            3
        );

        return [
            'session' => $this->summary(
                $result['session_id']
            ),

            'replayed' => $result['replayed'],
        ];
    }

    /*
|--------------------------------------------------------------------------
| Update Guest Identity
|--------------------------------------------------------------------------
*/

    public function updateGuestIdentity(
        User $actor,
        int $sessionId,
        ?string $guestName,
        int $expectedEventId,
        string $requestKey
    ): array {
        $guestName = trim($guestName ?? '');

        $guestName = $guestName !== ''
            ? $guestName
            : null;

        $requestKey = strtolower($requestKey);

        $requestHash = $this->hash([
            'action' => 'update_guest_identity',

            'session_id' => $sessionId,

            'guest_name' => $guestName,

            'expected_event_id' => $expectedEventId,
        ]);

        $result = DB::transaction(
            function () use (
                $actor,
                $sessionId,
                $guestName,
                $expectedEventId,
                $requestKey,
                $requestHash
            ) {
                $user = $this->access
                    ->lockActor($actor);

                $replay = $this->findReplay(
                    $user,
                    $requestKey,
                    $requestHash
                );

                if ($replay !== null) {
                    return [
                        'session_id' => $replay->order_session_id,

                        'replayed' => true,
                    ];
                }

                $session = OrderSession::query()
                    ->lockForUpdate()
                    ->findOrFail($sessionId);

                if (! $session->isOpen()) {
                    $this->fail(
                        'session',
                        'Identitas sesi yang sudah ditutup tidak dapat diubah.'
                    );
                }

                $latestEvent = $session->events()
                    ->orderByDesc('id')
                    ->lockForUpdate()
                    ->first();

                if (
                    (int) ($latestEvent?->id ?? 0)
                    !== $expectedEventId
                ) {
                    $this->fail(
                        'expected_event_id',
                        'Data sesi telah berubah. Muat ulang data sebelum mengubah identitas tamu.'
                    );
                }

                $previousGuestName =
                    $session->guest_name;

                if ($previousGuestName === $guestName) {
                    $this->fail(
                        'guest_name',
                        'Tidak ada perubahan nama tamu.'
                    );
                }

                $location = OrderLocation::query()
                    ->lockForUpdate()
                    ->findOrFail(
                        $session->current_location_id
                    );

                /*
                 * Update hanya identitas sesi.
                 * Captain Order lama tidak diubah.
                 */

                $session->update([
                    'guest_name' => $guestName,
                ]);

                /*
                 * Catat perubahan dalam riwayat sesi.
                 */

                $event = $this->recordEvent(
                    session: $session,

                    actor: $user,

                    type: 'guest_renamed',

                    from: $location,

                    to: $location,

                    requestKey: $requestKey,

                    requestHash: $requestHash
                );

                $event->forceFill([
                    'previous_guest_name' => $previousGuestName,

                    'new_guest_name' => $guestName,
                ])->save();

                return [
                    'session_id' => $session->id,

                    'replayed' => false,
                ];
            },
            3
        );

        return [
            'session' => $this->summary(
                $result['session_id']
            ),

            'replayed' => $result['replayed'],
        ];
    }

    /*
|--------------------------------------------------------------------------
| Cancel Empty Session
|--------------------------------------------------------------------------
*/

    public function cancelEmptySession(
        User $actor,
        int $sessionId,
        int $expectedEventId,
        string $requestKey
    ): array {
        $requestKey = strtolower($requestKey);

        $requestHash = $this->hash([
            'action' => 'cancel_empty_session',

            'session_id' => $sessionId,

            'expected_event_id' => $expectedEventId,
        ]);

        $result = DB::transaction(
            function () use (
                $actor,
                $sessionId,
                $expectedEventId,
                $requestKey,
                $requestHash
            ) {
                /*
                 * Validate and lock the actor.
                 */

                $user = $this->access
                    ->lockActor($actor);

                /*
                 * Idempotency protection.
                 */

                $replay = $this->findReplay(
                    $user,
                    $requestKey,
                    $requestHash
                );

                if ($replay !== null) {
                    return [
                        'session_id' => $replay->order_session_id,

                        'replayed' => true,
                    ];
                }

                /*
                 * Lock the current session.
                 */

                $session = OrderSession::query()
                    ->lockForUpdate()
                    ->findOrFail($sessionId);

                /*
                 * Only open sessions can be cancelled.
                 */

                if (! $session->isOpen()) {
                    $this->fail(
                        'session',
                        'Sesi sudah tidak aktif dan tidak dapat dibatalkan.'
                    );
                }

                /*
                 * Validate the current session version.
                 */

                $latestEvent = $session->events()
                    ->orderByDesc('id')
                    ->lockForUpdate()
                    ->first();

                if (
                    (int) ($latestEvent?->id ?? 0)
                    !== $expectedEventId
                ) {
                    $this->fail(
                        'expected_event_id',
                        'Data sesi telah berubah. Muat ulang data sebelum membatalkan sesi.'
                    );
                }

                /*
                 * A session with any Captain Order
                 * must not be cancelled.
                 */

                $existingOrder = $session->orders()
                    ->lockForUpdate()
                    ->first(['id']);

                if ($existingOrder !== null) {
                    $this->fail(
                        'session',
                        'Sesi sudah memiliki Captain Order. Gunakan proses penutupan sesi.'
                    );
                }

                /*
                 * Preserve the current location.
                 */

                $location = OrderLocation::query()
                    ->lockForUpdate()
                    ->findOrFail(
                        $session->current_location_id
                    );

                /*
                 * Close the empty session.
                 */

                $session->forceFill([
                    'status' => OrderSession::STATUS_CLOSED,

                    'closed_by_user_id' => $user->id,

                    'closed_at' => now(),
                ])->save();

                /*
                 * Record cancellation history.
                 */

                $this->recordEvent(
                    session: $session,

                    actor: $user,

                    type: OrderSessionEvent::TYPE_EMPTY_CANCELLED,

                    from: $location,

                    to: $location,

                    requestKey: $requestKey,

                    requestHash: $requestHash
                );

                return [
                    'session_id' => $session->id,

                    'replayed' => false,
                ];
            },
            3
        );

        return [
            'session' => $this->summary(
                $result['session_id']
            ),

            'replayed' => $result['replayed'],
        ];
    }

    /*
|--------------------------------------------------------------------------
| Close Order Session
|--------------------------------------------------------------------------
*/

    public function closeSession(
        User $actor,
        int $sessionId,
        int $expectedEventId,
        int $expectedOrdersCount,
        string $requestKey
    ): array {
        $requestKey = strtolower($requestKey);

        $requestHash = $this->hash([
            'action' => 'close_session',

            'session_id' => $sessionId,

            'expected_event_id' => $expectedEventId,

            'expected_orders_count' => $expectedOrdersCount,
        ]);

        $result = DB::transaction(
            function () use (
                $actor,
                $sessionId,
                $expectedEventId,
                $expectedOrdersCount,
                $requestKey,
                $requestHash
            ) {
                /*
                |--------------------------------------------------------------------------
                | 1. Validate and lock actor
                |--------------------------------------------------------------------------
                */

                $user = $this->access
                    ->lockActor($actor);

                /*
                |--------------------------------------------------------------------------
                | 2. Idempotency protection
                |--------------------------------------------------------------------------
                */

                $replay = $this->findReplay(
                    $user,
                    $requestKey,
                    $requestHash
                );

                if ($replay !== null) {
                    return [
                        'session_id' => $replay->order_session_id,

                        'replayed' => true,
                    ];
                }

                /*
                |--------------------------------------------------------------------------
                | 3. Lock the current session
                |--------------------------------------------------------------------------
                */

                $session = OrderSession::query()
                    ->lockForUpdate()
                    ->findOrFail($sessionId);

                /*
                |--------------------------------------------------------------------------
                | 4. Validate session status
                |--------------------------------------------------------------------------
                */

                if (! $session->isOpen()) {
                    $this->fail(
                        'session',
                        'Sesi sudah tidak aktif dan tidak dapat ditutup kembali.'
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | 5. Validate session event version
                |--------------------------------------------------------------------------
                */

                $latestEvent = $session->events()
                    ->orderByDesc('id')
                    ->lockForUpdate()
                    ->first();

                if (
                    (int) ($latestEvent?->id ?? 0)
                    !== $expectedEventId
                ) {
                    $this->fail(
                        'expected_event_id',
                        'Data sesi telah berubah. Muat ulang data sebelum menutup sesi.'
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | 6. Validate Captain Orders
                |--------------------------------------------------------------------------
                |
                | The session row has already been locked.
                | Captain Order submission also locks the
                | session before creating a new order.
                |
                */

                $ordersCount = $session->orders()
                    ->lockForUpdate()
                    ->pluck('id')
                    ->count();

                if ($ordersCount === 0) {
                    $this->fail(
                        'session',
                        'Sesi belum memiliki Captain Order. Gunakan fitur Batalkan Sesi.'
                    );
                }

                if ($ordersCount !== $expectedOrdersCount) {
                    $this->fail(
                        'expected_orders_count',
                        'Jumlah Captain Order telah berubah. Periksa kembali seluruh pesanan sebelum menutup sesi.'
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | 7. Preserve current location
                |--------------------------------------------------------------------------
                |
                | Closing must remain possible even if
                | the location has become inactive.
                |
                */

                $location = OrderLocation::query()
                    ->lockForUpdate()
                    ->findOrFail(
                        $session->current_location_id
                    );

                /*
                |--------------------------------------------------------------------------
                | 8. Close order session
                |--------------------------------------------------------------------------
                */

                $session->forceFill([
                    'status' => OrderSession::STATUS_CLOSED,

                    'closed_by_user_id' => $user->id,

                    'closed_at' => now(),
                ])->save();

                /*
                |--------------------------------------------------------------------------
                | 9. Record closing history
                |--------------------------------------------------------------------------
                */

                $this->recordEvent(
                    session: $session,

                    actor: $user,

                    type: OrderSessionEvent::TYPE_CLOSED,

                    from: $location,

                    to: $location,

                    requestKey: $requestKey,

                    requestHash: $requestHash
                );

                /*
                |--------------------------------------------------------------------------
                | 10. Transaction result
                |--------------------------------------------------------------------------
                */

                return [
                    'session_id' => $session->id,

                    'replayed' => false,
                ];
            },
            3
        );

        return [
            'session' => $this->summary(
                $result['session_id']
            ),

            'replayed' => $result['replayed'],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Internal Helpers
    |--------------------------------------------------------------------------
    */

    private function availableLocation(
        int $locationId
    ): OrderLocation {
        $location = OrderLocation::query()
            ->lockForUpdate()
            ->find($locationId);

        if (! $location || ! $location->is_active) {
            $this->fail(
                'location_id',
                'Lokasi tidak tersedia atau sudah nonaktif.'
            );
        }

        $category = LocationCategory::query()
            ->lockForUpdate()
            ->find(
                $location->location_category_id
            );

        if (! $category || ! $category->is_active) {
            $this->fail(
                'location_id',
                'Kategori lokasi sudah nonaktif.'
            );
        }

        return $location;
    }

    private function recordEvent(
        OrderSession $session,
        User $actor,
        string $type,
        ?OrderLocation $from,
        OrderLocation $to,
        string $requestKey,
        string $requestHash
    ): OrderSessionEvent {
        return $session->events()->create([
            'event_type' => $type,

            'from_location_id' => $from?->id,

            'from_location_code' => $from?->code,

            'from_location_name' => $from?->name,

            'to_location_id' => $to->id,

            'to_location_code' => $to->code,

            'to_location_name' => $to->name,

            'actor_user_id' => $actor->id,

            'actor_employee_id' => $actor->employee->id,

            'actor_name' => $actor->employee->name,

            'actor_username' => $actor->username,

            'request_key' => $requestKey,

            'request_hash' => $requestHash,

            'occurred_at' => now(),
        ]);
    }

    private function findReplay(
        User $actor,
        string $requestKey,
        string $requestHash
    ): ?OrderSessionEvent {
        $event = OrderSessionEvent::query()
            ->where(
                'actor_user_id',
                $actor->id
            )
            ->where(
                'request_key',
                $requestKey
            )
            ->lockForUpdate()
            ->first();

        if (
            $event
            && ! hash_equals(
                $event->request_hash,
                $requestHash
            )
        ) {
            $this->fail(
                'request_key',
                'Kode request sudah digunakan untuk permintaan yang berbeda.'
            );
        }

        return $event;
    }

    private function hash(
        array $data
    ): string {
        return hash(
            'sha256',
            json_encode(
                $data,
                JSON_THROW_ON_ERROR
            )
        );
    }

    private function fail(
        string $field,
        string $message
    ): never {
        throw ValidationException::withMessages([
            $field => $message,
        ]);
    }

    public function locationOverview(): array
    {
        $sessionCounts = DB::table('order_sessions')
            ->select('current_location_id')
            ->selectRaw('COUNT(*) AS active_sessions_count')
            ->where(
                'status',
                OrderSession::STATUS_OPEN
            )
            ->groupBy('current_location_id');

        return DB::table('order_locations as l')
            ->join(
                'location_categories as c',
                'c.id',
                '=',
                'l.location_category_id'
            )
            ->leftJoinSub(
                $sessionCounts,
                'session_counts',
                function ($join) {
                    $join->on(
                        'session_counts.current_location_id',
                        '=',
                        'l.id'
                    );
                }
            )
            ->where('l.is_active', true)
            ->where('c.is_active', true)
            ->select([
                'l.id',
                'l.code',
                'l.name',

                'c.id as category_id',
                'c.code as category_code',
                'c.name as category_name',
            ])
            ->selectRaw(
                'COALESCE(session_counts.active_sessions_count, 0) AS active_sessions_count'
            )
            ->orderBy('l.code')
            ->get()
            ->map(fn ($location) => [
                'id' => (int) $location->id,

                'code' => $location->code,

                'name' => $location->name,

                'category' => [
                    'id' => (int) $location->category_id,

                    'code' => $location->category_code,

                    'name' => $location->category_name,
                ],

                'active_sessions_count' => (int) $location->active_sessions_count,
            ])
            ->values()
            ->all();
    }
}
