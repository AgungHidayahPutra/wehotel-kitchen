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
         * Count active kitchen items only.
         */

        $query->withCount([
            'kitchenItems as items_count' => fn ($query) => $query->where(
                'status',
                '!=',
                CaptainOrderItem::STATUS_CANCELLED
            ),
        ]);

        /*
         * Calculate kitchen quantity only.
         */

        $query->withSum([
            'kitchenItems as total_quantity' => fn ($query) => $query->where(
                'status',
                '!=',
                CaptainOrderItem::STATUS_CANCELLED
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
                ->map(fn (CaptainOrder $order) => [

                    ...$this->serializeOrder($order),

                    'items_count' => (int) $order->items_count,

                    'total_quantity' => (int) $order->total_quantity,

                ])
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
                    ->orderBy('line_number'),
            ])
            ->findOrFail($id);

        $items = $order->kitchenItems;

        return [

            ...$this->serializeOrder($order),

            'notes' => $order->notes,

            'items_count' => $items->count(),

            'total_quantity' => (int) $items->sum(
                'quantity'
            ),

            'items' => $items
                ->map(fn (CaptainOrderItem $item) => [

                    'id' => $item->id,

                    'line_number' => $item->line_number,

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
