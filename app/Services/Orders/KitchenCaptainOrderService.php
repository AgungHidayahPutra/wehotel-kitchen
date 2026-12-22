<?php

namespace App\Services\Orders;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use Illuminate\Database\Eloquent\Builder;

class KitchenCaptainOrderService
{
    /*
    |--------------------------------------------------------------------------
    | Kitchen Captain Order Query
    |--------------------------------------------------------------------------
    */

    private function query(): Builder
    {
        return CaptainOrder::query()
            ->where(
                'status',
                CaptainOrder::STATUS_SUBMITTED
            )
            ->whereHas(
                'kitchenItems',
                fn ($query) => $query->where(
                    'status',
                    '!=',
                    CaptainOrderItem::STATUS_CANCELLED
                )
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Kitchen Captain Order List
    |--------------------------------------------------------------------------
    */

    public function index(array $filters): array
    {
        $query = $this->query();

        $search = trim(
            $filters['q'] ?? ''
        );

        if ($search !== '') {

            $query->where(function ($query) use ($search) {

                $query
                    ->where(
                        'co_number',
                        'like',
                        '%'.$search.'%'
                    )
                    ->orWhere(
                        'location_code',
                        'like',
                        '%'.$search.'%'
                    )
                    ->orWhere(
                        'location_name',
                        'like',
                        '%'.$search.'%'
                    );
            });
        }

        if (! empty($filters['date'])) {

            $query->where(
                'co_date',
                $filters['date']
            );
        }

        /*
         * Count active kitchen items.
         */

        $query->withCount([
            'kitchenItems as items_count' => fn ($query) => $query
                ->where(
                    'status',
                    '!=',
                    CaptainOrderItem::STATUS_CANCELLED
                ),
        ]);

        /*
         * Calculate original ordered quantity.
         */

        $query->withSum([
            'kitchenItems as total_quantity' => fn ($query) => $query
                ->where(
                    'status',
                    '!=',
                    CaptainOrderItem::STATUS_CANCELLED
                ),
        ], 'quantity');

        /*
         * Calculate released quantity from
         * the kitchen food release ledger.
         *
         * Only active kitchen items are included
         * in Kitchen Display progress.
         */

        $query->withSum([
            'foodReleases as released_quantity' => fn ($query) => $query
                ->whereHas(
                    'item',
                    fn ($itemQuery) => $itemQuery
                        ->where(
                            'station_code',
                            'KITCHEN'
                        )
                        ->where(
                            'status',
                            '!=',
                            CaptainOrderItem::STATUS_CANCELLED
                        )
                ),
        ], 'quantity');

        $orders = $query
            ->orderByDesc('ordered_at')
            ->orderByDesc('id')
            ->paginate(
                20,
                ['*'],
                'page',
                (int) ($filters['page'] ?? 1)
            );

        return [

            'orders' => $orders
                ->getCollection()
                ->map(function (CaptainOrder $order) {

                    $totalQuantity =
                        (int) $order->total_quantity;

                    $releasedQuantity =
                        (int) ($order->released_quantity ?? 0);

                    return [

                        ...$this->serializeOrder($order),

                        'items_count' => (int) $order->items_count,

                        'total_quantity' => $totalQuantity,

                        ...$this->releaseProgress(
                            $totalQuantity,
                            $releasedQuantity
                        ),
                    ];
                })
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
    | Kitchen Captain Order Detail
    |--------------------------------------------------------------------------
    */

    public function detail(int $id): array
    {
        $order = $this->query()
            ->with([
                'kitchenItems' => fn ($query) => $query
                    ->where(
                        'status',
                        '!=',
                        CaptainOrderItem::STATUS_CANCELLED
                    )
                    ->withSum(
                        'foodReleases as released_quantity',
                        'quantity'
                    )
                    ->orderBy('line_number'),
            ])
            ->findOrFail($id);

        $items = $order->kitchenItems;

        $totalQuantity = (int) $items->sum(
            'quantity'
        );

        $releasedQuantity = (int) $items->sum(
            'released_quantity'
        );

        return [

            ...$this->serializeOrder($order),

            'notes' => $order->notes,

            'items_count' => $items->count(),

            'total_quantity' => $totalQuantity,

            ...$this->releaseProgress(
                $totalQuantity,
                $releasedQuantity
            ),

            'items' => $items
                ->map(
                    fn (CaptainOrderItem $item) => $this
                        ->serializeItem($item)
                )
                ->values()
                ->all(),
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Kitchen Food Release Progress
    |--------------------------------------------------------------------------
    */

    private function releaseProgress(
        int $orderedQuantity,
        int $releasedQuantity
    ): array {

        $remainingQuantity = max(
            0,
            $orderedQuantity - $releasedQuantity
        );

        $releaseStatus = match (true) {

            $releasedQuantity === 0 => 'pending',

            $remainingQuantity === 0 => 'released',

            default => 'partial',
        };

        return [

            'released_quantity' => $releasedQuantity,

            'remaining_quantity' => $remainingQuantity,

            'release_status' => $releaseStatus,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Serialize Kitchen Order Item
    |--------------------------------------------------------------------------
    */

    private function serializeItem(
        CaptainOrderItem $item
    ): array {

        $quantity = (int) $item->quantity;

        $releasedQuantity =
            (int) ($item->released_quantity ?? 0);

        $progress = $this->releaseProgress(
            $quantity,
            $releasedQuantity
        );

        $canRelease =
            $progress['remaining_quantity'] > 0
            && in_array(
                $item->status,
                [
                    CaptainOrderItem::STATUS_NEW,
                    CaptainOrderItem::STATUS_PREPARING,
                    CaptainOrderItem::STATUS_READY,
                ],
                true
            );

        return [

            'id' => $item->id,

            'line_number' => $item->line_number,

            'menu_code' => $item->menu_code,

            'menu_name' => $item->menu_name,

            'item_type' => $item->item_type,

            'station_code' => $item->station_code,

            'station_name' => $item->station_name,

            'quantity' => $quantity,

            'notes' => $item->notes,

            'status' => $item->status,

            ...$progress,

            'can_release' => $canRelease,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Historical Order Information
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
}
