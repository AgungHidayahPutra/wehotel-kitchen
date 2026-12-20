<?php

namespace App\Services\Orders;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\LocationCategory;
use App\Models\OrderLocation;
use App\Models\OrderSession;
use App\Models\User;
use App\Services\Printing\PrintJobEnqueuer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CaptainOrderService
{
    public function __construct(
        private readonly RestoOrderAccess $access,
        private readonly RestoMenuCatalog $catalog,
        private readonly CaptainOrderNumberService $numbers,
        private readonly PrintJobEnqueuer $printJobs
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Submit Captain Order
    |--------------------------------------------------------------------------
    */

    public function submit(
        User $actor,
        int $sessionId,
        array $data
    ): array {
        /*
         * Data telah divalidasi oleh controller.
         */

        $requestKey = strtolower(
            $data['request_key']
        );

        $expectedEventId =
            (int) $data['expected_event_id'];

        $notes = $this->normalizeNotes(
            $data['notes'] ?? null
        );

        $items = [];

        foreach ($data['items'] as $item) {
            $items[] = [
                'menu_item_id' => (int) $item['menu_item_id'],

                'quantity' => (int) $item['quantity'],

                'notes' => $this->normalizeNotes(
                    $item['notes'] ?? null
                ),
            ];
        }

        $requestHash = hash(
            'sha256',
            json_encode([
                'session_id' => $sessionId,

                'expected_event_id' => $expectedEventId,

                'notes' => $notes,

                'items' => $items,
            ], JSON_THROW_ON_ERROR)
        );

        /*
         * Gunakan waktu server, bukan waktu
         * yang dikirim dari perangkat Resto.
         */

        $orderedAt = now('Asia/Jakarta');

        $result = DB::transaction(
            function () use (
                $actor,
                $sessionId,
                $expectedEventId,
                $requestKey,
                $requestHash,
                $notes,
                $items,
                $orderedAt
            ) {
                /*
                |--------------------------------------------------------------------------
                | 1. Validate actor
                |--------------------------------------------------------------------------
                */

                $user = $this->access
                    ->lockActor($actor);

                /*
                 * Sinkronisasi dengan perubahan
                 * master menu dan pengiriman CO lain.
                 */

                $this->catalog->lockCatalog();

                /*
                |--------------------------------------------------------------------------
                | 2. Idempotency protection
                |--------------------------------------------------------------------------
                */

                $existing = CaptainOrder::query()
                    ->where(
                        'request_key',
                        $requestKey
                    )
                    ->lockForUpdate()
                    ->first();

                if ($existing) {
                    if (
                        (int) $existing->created_by_user_id
                            !== (int) $user->id
                        || ! hash_equals(
                            $existing->request_hash,
                            $requestHash
                        )
                    ) {
                        $this->fail(
                            'request_key',
                            'Kode pengiriman sudah digunakan untuk permintaan yang berbeda.'
                        );
                    }

                    return [
                        'order_id' => $existing->id,

                        'replayed' => true,
                    ];
                }

                /*
                |--------------------------------------------------------------------------
                | 3. Validate order session
                |--------------------------------------------------------------------------
                */

                $session = OrderSession::query()
                    ->lockForUpdate()
                    ->findOrFail($sessionId);

                if (! $session->isOpen()) {
                    $this->fail(
                        'session',
                        'Sesi pesanan sudah ditutup.'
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
                        'Data sesi telah berubah. Muat ulang sesi sebelum mengirim pesanan.'
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | 4. Validate current location
                |--------------------------------------------------------------------------
                */

                $location = OrderLocation::query()
                    ->lockForUpdate()
                    ->find(
                        $session->current_location_id
                    );

                if (
                    ! $location
                    || ! $location->is_active
                ) {
                    $this->fail(
                        'location_id',
                        'Lokasi sesi sudah tidak tersedia.'
                    );
                }

                $category = LocationCategory::query()
                    ->lockForUpdate()
                    ->find(
                        $location->location_category_id
                    );

                if (
                    ! $category
                    || ! $category->is_active
                ) {
                    $this->fail(
                        'location_id',
                        'Kategori lokasi sesi sudah tidak aktif.'
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | 5. Validate selected menus
                |--------------------------------------------------------------------------
                */

                $menuIds = array_column(
                    $items,
                    'menu_item_id'
                );

                $menus = $this->catalog
                    ->itemsForOrder($menuIds);

                foreach ($items as $index => $item) {
                    if (
                        ! $menus->has(
                            $item['menu_item_id']
                        )
                    ) {
                        $this->fail(
                            "items.{$index}.menu_item_id",
                            'Menu sudah tidak tersedia. Perbarui daftar menu sebelum mengirim.'
                        );
                    }
                }

                /*
                |--------------------------------------------------------------------------
                | 6. Generate Captain Order number
                |--------------------------------------------------------------------------
                */

                $number = $this->numbers
                    ->next($orderedAt);

                /*
                |--------------------------------------------------------------------------
                | 7. Create Captain Order
                |--------------------------------------------------------------------------
                */

                $order = CaptainOrder::create([
                    'order_session_id' => $session->id,

                    'co_number' => $number['co_number'],

                    'co_date' => $number['co_date'],

                    'sequence' => $number['sequence'],

                    'request_key' => $requestKey,

                    'request_hash' => $requestHash,

                    'order_location_id' => $location->id,

                    'location_code' => $location->code,

                    'location_name' => $location->name,

                    'guest_name' => $session->guest_name,

                    'created_by_user_id' => $user->id,

                    'created_by_employee_id' => $user->employee->id,

                    'writer_name' => $user->employee->name,

                    'writer_username' => $user->username,

                    'writer_employee_code' => $user->employee->employee_code,

                    'status' => CaptainOrder::STATUS_SUBMITTED,

                    'notes' => $notes,

                    'ordered_at' => $orderedAt->toDateTimeString(),
                ]);

                /*
                |--------------------------------------------------------------------------
                | 8. Create Captain Order items
                |--------------------------------------------------------------------------
                */

                $lines = [];

                foreach ($items as $index => $item) {
                    $menu = $menus->get(
                        $item['menu_item_id']
                    );

                    $lines[] = [
                        'line_number' => $index + 1,

                        'menu_item_id' => $menu->id,

                        'menu_code' => $menu->code,

                        'menu_name' => $menu->name,

                        'item_type' => $menu->item_type,

                        'preparation_station_id' => $menu->preparation_station_id,

                        'station_code' => $menu->station_code,

                        'station_name' => $menu->station_name,

                        'quantity' => $item['quantity'],

                        'notes' => $item['notes'],

                        'status' => CaptainOrderItem::STATUS_NEW,
                    ];
                }

                $order->items()->createMany(
                    $lines
                );

                /*
                |--------------------------------------------------------------------------
                | 9. Generate original print jobs
                |--------------------------------------------------------------------------
                |
                | Print jobs dibuat dalam transaksi yang sama
                | dengan Captain Order dan Captain Order items.
                |
                */

                $this->printJobs->enqueueOriginal(
                    order: $this->detail($order->id),

                    requestedByUserId: (int) $user->id
                );

                return [
                    'order_id' => $order->id,

                    'replayed' => false,
                ];

            },
            3
        );

        return [
            'order' => $this->detail(
                $result['order_id']
            ),

            'replayed' => $result['replayed'],
        ];
    }

    /*
|--------------------------------------------------------------------------
| Captain Order History
|--------------------------------------------------------------------------
*/

    public function history(
        array $filters = []
    ): array {
        $query = CaptainOrder::query()
            ->select('captain_orders.*')
            ->withCount('items')
            ->withSum(
                'items as total_quantity',
                'quantity'
            )
            ->withSum(
                [
                    'items as kitchen_quantity' => fn (Builder $items) => $items->where(
                        'station_code',
                        'KITCHEN'
                    ),
                ],
                'quantity'
            )
            ->withSum(
                [
                    'items as resto_quantity' => fn (Builder $items) => $items->where(
                        'station_code',
                        'RESTO'
                    ),
                ],
                'quantity'
            );

        /*
|--------------------------------------------------------------------------
| Filter Captain Order Date
|--------------------------------------------------------------------------
*/

        $dateRange = HistoryDateRange::resolve(
            $filters
        );

        if ($dateRange !== null) {
            $query->whereBetween(
                'captain_orders.co_date',
                [
                    $dateRange['from'],
                    $dateRange['to'],
                ]
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Filter Order Session
        |--------------------------------------------------------------------------
        */

        if (! empty($filters['session_id'])) {
            $query->where(
                'captain_orders.order_session_id',
                (int) $filters['session_id']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Filter Historical Location
        |--------------------------------------------------------------------------
        */

        if (! empty($filters['location_id'])) {
            $query->where(
                'captain_orders.order_location_id',
                (int) $filters['location_id']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Filter Captain Order Writer
        |--------------------------------------------------------------------------
        */

        if (! empty($filters['created_by_user_id'])) {
            $query->where(
                'captain_orders.created_by_user_id',
                (int) $filters['created_by_user_id']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Filter Order Status
        |--------------------------------------------------------------------------
        */

        if (! empty($filters['status'])) {
            $query->where(
                'captain_orders.status',
                $filters['status']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Search Captain Order
        |--------------------------------------------------------------------------
        */

        $keyword = trim(
            $filters['q'] ?? ''
        );

        if ($keyword !== '') {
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
                    $search
                        ->whereRaw(
                            "co_number LIKE ? ESCAPE '!'",
                            [$pattern]
                        )
                        ->orWhereRaw(
                            "guest_name LIKE ? ESCAPE '!'",
                            [$pattern]
                        )
                        ->orWhereRaw(
                            "writer_name LIKE ? ESCAPE '!'",
                            [$pattern]
                        )
                        ->orWhereRaw(
                            "writer_username LIKE ? ESCAPE '!'",
                            [$pattern]
                        )
                        ->orWhereRaw(
                            "location_code LIKE ? ESCAPE '!'",
                            [$pattern]
                        )
                        ->orWhereRaw(
                            "location_name LIKE ? ESCAPE '!'",
                            [$pattern]
                        );

                    /*
                     * Search by session number.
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
                                'order_session_id',
                                $sessionId
                            );
                        }
                    }
                }
            );
        }

        /*
|--------------------------------------------------------------------------
| Filtered Captain Order Summary
|--------------------------------------------------------------------------
*/

        $summaryQuery = (clone $query)
            ->select('captain_orders.id');

        $summary = DB::query()
            ->fromSub(
                $summaryQuery,
                'history_orders'
            )
            ->leftJoin(
                'captain_order_items as summary_items',

                'summary_items.captain_order_id',

                '=',

                'history_orders.id'
            )
            ->selectRaw(
                '
            COUNT(
                DISTINCT history_orders.id
            ) AS total_orders,

            COALESCE(
                SUM(summary_items.quantity),
                0
            ) AS total_quantity,

            COALESCE(SUM(
                CASE
                    WHEN summary_items.station_code = ?
                    THEN summary_items.quantity
                    ELSE 0
                END
            ), 0) AS kitchen_quantity,

            COALESCE(SUM(
                CASE
                    WHEN summary_items.station_code = ?
                    THEN summary_items.quantity
                    ELSE 0
                END
            ), 0) AS resto_quantity
        ',
                [
                    'KITCHEN',
                    'RESTO',
                ]
            )
            ->first();

        /*
        |--------------------------------------------------------------------------
        | Pagination & Response
        |--------------------------------------------------------------------------
        */

        $page = $query
            ->orderByDesc(
                'captain_orders.ordered_at'
            )
            ->orderByDesc(
                'captain_orders.id'
            )
            ->paginate(20)
            ->withQueryString()
            ->through(
                function (CaptainOrder $order): array {
                    return [
                        'id' => $order->id,

                        'order_session_id' => $order->order_session_id,

                        'session_number' => sprintf(
                            'SES-%06d',
                            $order->order_session_id
                        ),

                        'co_number' => $order->co_number,

                        'co_date' => $order->co_date
                            ->format('Y-m-d'),

                        'sequence' => (int) $order->sequence,

                        'status' => $order->status,

                        'order_location_id' => $order->order_location_id,

                        'location_code' => $order->location_code,

                        'location_name' => $order->location_name,

                        'guest_name' => $order->guest_name,

                        'created_by_user_id' => $order->created_by_user_id,

                        'created_by_employee_id' => $order->created_by_employee_id,

                        'writer_name' => $order->writer_name,

                        'writer_username' => $order->writer_username,

                        'writer_employee_code' => $order->writer_employee_code,

                        'ordered_at' => $order->ordered_at
                            ->toIso8601String(),

                        'notes' => $order->notes,

                        'items_count' => (int) $order->items_count,

                        'total_quantity' => (int) $order->total_quantity,

                        'kitchen_quantity' => (int) $order->kitchen_quantity,

                        'resto_quantity' => (int) $order->resto_quantity,
                    ];
                }
            );

        return [
            ...$page->toArray(),

            'summary' => [
                'total_orders' => (int) $summary->total_orders,

                'total_quantity' => (int) $summary->total_quantity,

                'kitchen_quantity' => (int) $summary->kitchen_quantity,

                'resto_quantity' => (int) $summary->resto_quantity,
            ],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Captain Order Detail
    |--------------------------------------------------------------------------
    */

    public function detail(
        int $orderId
    ): array {
        $order = CaptainOrder::query()
            ->with([
                'items' => fn ($query) => $query->orderBy('line_number'),
            ])
            ->findOrFail($orderId);

        $items = $order->items;

        return [
            'id' => $order->id,

            'order_session_id' => $order->order_session_id,

            'co_number' => $order->co_number,

            'co_date' => $order->co_date->format('Y-m-d'),

            'sequence' => $order->sequence,

            'status' => $order->status,

            'order_location_id' => $order->order_location_id,

            'location_code' => $order->location_code,

            'location_name' => $order->location_name,

            'guest_name' => $order->guest_name,

            'created_by_user_id' => $order->created_by_user_id,

            'created_by_employee_id' => $order->created_by_employee_id,

            'writer_name' => $order->writer_name,

            'writer_username' => $order->writer_username,

            'writer_employee_code' => $order->writer_employee_code,

            'ordered_at' => $order->ordered_at
                ->toIso8601String(),

            'notes' => $order->notes,

            'items_count' => $items->count(),

            'total_quantity' => (int) $items->sum('quantity'),

            'kitchen_quantity' => (int) $items
                ->where(
                    'station_code',
                    'KITCHEN'
                )
                ->sum('quantity'),

            'resto_quantity' => (int) $items
                ->where(
                    'station_code',
                    'RESTO'
                )
                ->sum('quantity'),

            'items' => $items
                ->map(fn ($item) => [
                    'id' => $item->id,

                    'line_number' => $item->line_number,

                    'menu_item_id' => $item->menu_item_id,

                    'menu_code' => $item->menu_code,

                    'menu_name' => $item->menu_name,

                    'item_type' => $item->item_type,

                    'station_code' => $item->station_code,

                    'station_name' => $item->station_name,

                    'quantity' => $item->quantity,

                    'notes' => $item->notes,

                    'status' => $item->status,
                ])
                ->values()
                ->all(),
        ];
    }

    private function normalizeNotes(
        ?string $notes
    ): ?string {
        $notes = trim($notes ?? '');

        return $notes !== ''
            ? $notes
            : null;
    }

    private function fail(
        string $field,
        string $message
    ): never {
        throw ValidationException::withMessages([
            $field => $message,
        ]);
    }
}
