<?php

namespace App\Services\Orders;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;

class KitchenProductionHistoryService
{
    public function __construct(
        private readonly KitchenFoodReleaseQueryService $releaseQuery
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Production Status Expression
    |--------------------------------------------------------------------------
    */

    private const STATUS_EXPRESSION = "
        CASE
            WHEN production_totals.active_items_count = 0
                THEN 'cancelled'

            WHEN production_totals.remaining_quantity = 0
                AND production_totals.cancelled_quantity > 0
                THEN 'completed_with_cancellation'

            WHEN production_totals.remaining_quantity = 0
                THEN 'completed'

            WHEN production_totals.released_quantity > 0
                THEN 'partial'

            ELSE 'pending'
        END
    ";

    /*
    |--------------------------------------------------------------------------
    | Historical Kitchen Orders
    |--------------------------------------------------------------------------
    */

    private function orderQuery(): Builder
    {
        return CaptainOrder::query()
            ->whereIn(
                'captain_orders.status',
                [
                    CaptainOrder::STATUS_SUBMITTED,
                    CaptainOrder::STATUS_CANCELLED,
                ]
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Kitchen Production Lines
    |--------------------------------------------------------------------------
    */

    private function lineQuery(
        ?int $orderId = null
    ): QueryBuilder {

        /*
         * Calculate actual food releases
         * from the historical ledger.
         */

        $releaseTotals = DB::table(
            'kitchen_food_releases'
        )
            ->select('captain_order_item_id')
            ->selectRaw(
                'SUM(quantity) AS released_quantity'
            )
            ->groupBy('captain_order_item_id');

        if ($orderId !== null) {
            $releaseTotals->where(
                'captain_order_id',
                $orderId
            );
        }

        /*
         * Remaining ordered quantity before
         * considering cancellation.
         */

        $outstanding = '
            CASE
                WHEN item.quantity >
                    COALESCE(release_totals.released_quantity, 0)

                THEN item.quantity -
                    COALESCE(release_totals.released_quantity, 0)

                ELSE 0
            END
        ';

        /*
         * Both order-level and item-level
         * cancellations must be respected.
         */

        $cancelledCondition = '
            co.status = ?
            OR item.status = ?
        ';

        $cancelledBindings = [
            CaptainOrder::STATUS_CANCELLED,
            CaptainOrderItem::STATUS_CANCELLED,
        ];

        $query = DB::table(
            'captain_order_items as item'
        )
            ->join(
                'captain_orders as co',
                'co.id',
                '=',
                'item.captain_order_id'
            )
            ->leftJoinSub(
                $releaseTotals,
                'release_totals',
                function ($join) {
                    $join->on(
                        'release_totals.captain_order_item_id',
                        '=',
                        'item.id'
                    );
                }
            )
            ->where(
                'item.station_code',
                'KITCHEN'
            )
            ->whereIn(
                'co.status',
                [
                    CaptainOrder::STATUS_SUBMITTED,
                    CaptainOrder::STATUS_CANCELLED,
                ]
            )
            ->select([
                'item.id',

                'item.captain_order_id',

                'item.line_number',

                'item.menu_item_id',

                'item.menu_code',

                'item.menu_name',

                'item.item_type',

                'item.station_code',

                'item.station_name',

                'item.quantity',

                'item.notes',

                'item.status',
            ])
            ->selectRaw(
                'COALESCE(
                    release_totals.released_quantity,
                    0
                ) AS released_quantity'
            )
            ->selectRaw(
                "CASE
                    WHEN ({$cancelledCondition})
                        THEN {$outstanding}

                    ELSE 0
                END AS cancelled_quantity",
                $cancelledBindings
            )
            ->selectRaw(
                "CASE
                    WHEN ({$cancelledCondition})
                        THEN 0

                    ELSE {$outstanding}
                END AS remaining_quantity",
                $cancelledBindings
            )
            ->selectRaw(
                "CASE
                    WHEN ({$cancelledCondition})
                        THEN 1

                    ELSE 0
                END AS is_cancelled",
                $cancelledBindings
            );

        if ($orderId !== null) {
            $query->where(
                'item.captain_order_id',
                $orderId
            );
        }

        return $query;
    }

    /*
    |--------------------------------------------------------------------------
    | Aggregate Production Per Captain Order
    |--------------------------------------------------------------------------
    */

    private function totalsQuery(): QueryBuilder
    {
        return DB::query()
            ->fromSub(
                $this->lineQuery(),
                'production_lines'
            )
            ->select('captain_order_id')
            ->selectRaw(
                'COUNT(*) AS items_count,

                SUM(quantity) AS total_quantity,

                SUM(released_quantity) AS released_quantity,

                SUM(cancelled_quantity) AS cancelled_quantity,

                SUM(remaining_quantity) AS remaining_quantity,

                SUM(
                    CASE
                        WHEN is_cancelled = 0
                            THEN 1

                        ELSE 0
                    END
                ) AS active_items_count'
            )
            ->groupBy('captain_order_id');
    }

    /*
    |--------------------------------------------------------------------------
    | Production History List
    |--------------------------------------------------------------------------
    */

    public function index(array $filters): array
    {
        $query = $this->orderQuery()
            ->joinSub(
                $this->totalsQuery(),
                'production_totals',
                function ($join) {
                    $join->on(
                        'production_totals.captain_order_id',
                        '=',
                        'captain_orders.id'
                    );
                }
            )
            ->select([
                'captain_orders.*',

                'production_totals.items_count',

                'production_totals.active_items_count',

                'production_totals.total_quantity',

                'production_totals.released_quantity',

                'production_totals.cancelled_quantity',

                'production_totals.remaining_quantity',
            ]);

        /*
         * Filter by Captain Order date.
         *
         * This is not the operational
         * food release date.
         */

        if (! empty($filters['date_from'])) {
            $query->where(
                'captain_orders.co_date',
                '>=',
                $filters['date_from']
            );
        }

        if (! empty($filters['date_to'])) {
            $query->where(
                'captain_orders.co_date',
                '<=',
                $filters['date_to']
            );
        }

        /*
         * Search CO number, location,
         * or historical food name.
         */

        $search = trim(
            $filters['q'] ?? ''
        );

        if ($search !== '') {
            $query->where(
                function ($query) use ($search) {

                    $keyword = '%'.$search.'%';

                    $query
                        ->where(
                            'captain_orders.co_number',
                            'like',
                            $keyword
                        )
                        ->orWhere(
                            'captain_orders.location_code',
                            'like',
                            $keyword
                        )
                        ->orWhere(
                            'captain_orders.location_name',
                            'like',
                            $keyword
                        )
                        ->orWhereHas(
                            'kitchenItems',
                            fn ($items) => $items
                                ->where(
                                    function ($items) use ($keyword) {

                                        $items
                                            ->where(
                                                'menu_code',
                                                'like',
                                                $keyword
                                            )
                                            ->orWhere(
                                                'menu_name',
                                                'like',
                                                $keyword
                                            );
                                    }
                                )
                        );
                }
            );
        }

        /*
         * Filter production progress.
         */

        if (! empty($filters['production_status'])) {
            $query->whereRaw(
                '('.self::STATUS_EXPRESSION.') = ?',
                [$filters['production_status']]
            );
        }

        /*
 * Outstanding Kitchen orders.
 *
 * Includes orders with quantities that
 * have not yet been released or cancelled.
 */

        if (! empty($filters['only_outstanding'])) {
            $query->where(
                'production_totals.remaining_quantity',
                '>',
                0
            );
        }

        /*
         * Summary must cover all matching
         * orders, not only the current page.
         */

        $summaryQuery = (clone $query)
            ->select([
                'production_totals.total_quantity',

                'production_totals.released_quantity',

                'production_totals.cancelled_quantity',

                'production_totals.remaining_quantity',
            ])
            ->selectRaw(
                self::STATUS_EXPRESSION.
                ' AS production_status'
            );

        $summary = DB::query()
            ->fromSub(
                $summaryQuery->toBase(),
                'history'
            )
            ->selectRaw("
                COUNT(*) AS order_count,

                SUM(
                    CASE
                        WHEN production_status = 'pending'
                            THEN 1

                        ELSE 0
                    END
                ) AS pending_count,

                SUM(
                    CASE
                        WHEN production_status = 'partial'
                            THEN 1

                        ELSE 0
                    END
                ) AS partial_count,

                SUM(
                    CASE
                        WHEN production_status IN (
                            'completed',
                            'completed_with_cancellation'
                        )
                            THEN 1

                        ELSE 0
                    END
                ) AS completed_count,

                SUM(
                    CASE
                        WHEN production_status = 'cancelled'
                            THEN 1

                        ELSE 0
                    END
                ) AS cancelled_count,

                COALESCE(
                    SUM(total_quantity),
                    0
                ) AS total_quantity,

                COALESCE(
                    SUM(released_quantity),
                    0
                ) AS released_quantity,

                COALESCE(
                    SUM(cancelled_quantity),
                    0
                ) AS cancelled_quantity,

                COALESCE(
                    SUM(remaining_quantity),
                    0
                ) AS remaining_quantity
            ")
            ->first();

        /*
         * Paginate Captain Orders.
         */

        $perPage = max(
            1,
            min(
                20,
                (int) ($filters['per_page'] ?? 20)
            )
        );

        $orders = $query
            ->orderByDesc('captain_orders.ordered_at')
            ->orderByDesc('captain_orders.id')
            ->paginate(
                $perPage,
                ['*'],
                'page',
                (int) ($filters['page'] ?? 1)
            );

        return [

            'summary' => [

                'order_count' => (int) $summary->order_count,

                'pending_count' => (int) $summary->pending_count,

                'partial_count' => (int) $summary->partial_count,

                'completed_count' => (int) $summary->completed_count,

                'cancelled_count' => (int) $summary->cancelled_count,

                'total_quantity' => (int) $summary->total_quantity,

                'released_quantity' => (int) $summary->released_quantity,

                'cancelled_quantity' => (int) $summary->cancelled_quantity,

                'remaining_quantity' => (int) $summary->remaining_quantity,
            ],

            'orders' => $orders
                ->getCollection()
                ->map(
                    fn (CaptainOrder $order) => [

                        ...$this->serializeOrder($order),

                        ...$this->progress($order),
                    ]
                )
                ->values()
                ->all(),

            'pagination' => [

                'current_page' => $orders->currentPage(),

                'last_page' => $orders->lastPage(),

                'per_page' => $orders->perPage(),

                'total' => $orders->total(),
            ],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Find Historical Kitchen Order
    |--------------------------------------------------------------------------
    */

    private function findOrder(
        int $id
    ): CaptainOrder {

        return $this->orderQuery()
            ->whereHas('kitchenItems')
            ->findOrFail($id);
    }

    /*
    |--------------------------------------------------------------------------
    | Production History Detail
    |--------------------------------------------------------------------------
    */

    public function detail(int $id): array
    {
        $order = $this->findOrder($id);

        $items = $this->lineQuery($id)
            ->orderBy('item.line_number')
            ->get();

        /*
         * Calculate detail progress from
         * the same retrieved item records.
         */

        $totals = (object) [

            'items_count' => $items->count(),

            'active_items_count' => $items
                ->where('is_cancelled', 0)
                ->count(),

            'total_quantity' => $items->sum(
                'quantity'
            ),

            'released_quantity' => $items->sum(
                'released_quantity'
            ),

            'cancelled_quantity' => $items->sum(
                'cancelled_quantity'
            ),

            'remaining_quantity' => $items->sum(
                'remaining_quantity'
            ),
        ];

        return [

            ...$this->serializeOrder($order),

            ...$this->progress($totals),

            'notes' => $order->notes,

            'items' => $items
                ->map(
                    fn ($item) => $this->serializeItem(
                        $item
                    )
                )
                ->values()
                ->all(),
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Historical Food Release Transactions
    |--------------------------------------------------------------------------
    */

    public function releases(
        int $id,
        int $page = 1
    ): array {

        /*
         * Only orders belonging to Kitchen
         * production history may be accessed.
         */

        $this->findOrder($id);

        return $this->releaseQuery->index([

            'captain_order_id' => $id,

            'page' => $page,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Production Progress
    |--------------------------------------------------------------------------
    */

    private function progress(
        object $totals
    ): array {

        $itemsCount =
            (int) $totals->items_count;

        $activeItemsCount =
            (int) $totals->active_items_count;

        $orderedQuantity =
            (int) $totals->total_quantity;

        $releasedQuantity =
            (int) $totals->released_quantity;

        $cancelledQuantity =
            (int) $totals->cancelled_quantity;

        $remainingQuantity =
            (int) $totals->remaining_quantity;

        $status = match (true) {

            $activeItemsCount === 0 => 'cancelled',

            $remainingQuantity === 0
                && $cancelledQuantity > 0 => 'completed_with_cancellation',

            $remainingQuantity === 0 => 'completed',

            $releasedQuantity > 0 => 'partial',

            default => 'pending',
        };

        return [

            'items_count' => $itemsCount,

            'active_items_count' => $activeItemsCount,

            'total_quantity' => $orderedQuantity,

            'released_quantity' => $releasedQuantity,

            'cancelled_quantity' => $cancelledQuantity,

            'remaining_quantity' => $remainingQuantity,

            'production_status' => $status,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Historical Captain Order Snapshot
    |--------------------------------------------------------------------------
    */

    private function serializeOrder(
        CaptainOrder $order
    ): array {

        return [

            'id' => $order->id,

            'order_session_id' => $order->order_session_id,

            'co_number' => $order->co_number,

            'co_date' => $order->co_date?->format(
                'Y-m-d'
            ),

            'ordered_at' => $order->ordered_at?->toISOString(),

            'location_code' => $order->location_code,

            'location_name' => $order->location_name,

            'guest_name' => $order->guest_name,

            'writer_name' => $order->writer_name,

            'status' => $order->status,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Historical Production Item
    |--------------------------------------------------------------------------
    */

    private function serializeItem(
        object $item
    ): array {

        return [

            'id' => (int) $item->id,

            'line_number' => (int) $item->line_number,

            'menu_item_id' => (int) $item->menu_item_id,

            'menu_code' => $item->menu_code,

            'menu_name' => $item->menu_name,

            'item_type' => $item->item_type,

            'station_code' => $item->station_code,

            'station_name' => $item->station_name,

            'quantity' => (int) $item->quantity,

            'released_quantity' => (int) $item->released_quantity,

            'cancelled_quantity' => (int) $item->cancelled_quantity,

            'remaining_quantity' => (int) $item->remaining_quantity,

            'notes' => $item->notes,

            'status' => $item->status,

            'is_cancelled' => (bool) $item->is_cancelled,
        ];
    }

    /*
|--------------------------------------------------------------------------
| Outstanding Production Overview
|--------------------------------------------------------------------------
*/

    public function outstanding(
        int $limit = 5
    ): array {

        return $this->index([

            'only_outstanding' => true,

            'per_page' => $limit,

            'page' => 1,
        ]);
    }
}
