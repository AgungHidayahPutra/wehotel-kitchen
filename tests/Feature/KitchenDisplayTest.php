<?php

namespace Tests\Feature;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\OrderSession;
use App\Models\PrintJob;
use App\Models\User;
use Tests\Support\CaptainOrderTestCase;

class KitchenDisplayTest extends CaptainOrderTestCase
{
    /*
    |--------------------------------------------------------------------------
    | Kitchen Order Visibility
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_can_view_mixed_order_with_kitchen_items_only(): void
    {
        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $kitchen = $this->createStaff(
            'KDS-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $printJobsBefore = PrintJob::query()->count();

        /*
         * Resto order contains:
         * 2 Nasi Goreng
         * 3 Es Teh
         *
         * Kitchen must receive only Nasi Goreng.
         */

        $this->getJson('/kitchen/captain-orders')
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('orders.0.id', $orderId)
            ->assertJsonPath('orders.0.items_count', 1)
            ->assertJsonPath('orders.0.total_quantity', 2)
            ->assertJsonPath('pagination.total', 1);

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )
            ->assertOk()
            ->assertJsonPath('order.id', $orderId)
            ->assertJsonPath('order.items_count', 1)
            ->assertJsonPath('order.total_quantity', 2)
            ->assertJsonCount(1, 'order.items')
            ->assertJsonPath(
                'order.items.0.menu_name',
                'Nasi Goreng'
            )
            ->assertJsonPath(
                'order.items.0.station_code',
                'KITCHEN'
            )
            ->assertJsonPath(
                'order.items.0.quantity',
                2
            )
            ->assertJsonMissing([
                'menu_name' => 'Es Teh',
            ])
            ->assertJsonMissingPath('order.request_key')
            ->assertJsonMissingPath('order.request_hash');

        /*
         * Reading a Captain Order must not
         * generate additional print jobs.
         */

        $this->assertSame(
            $printJobsBefore,
            PrintJob::query()->count()
        );
    }

    public function test_beverage_only_order_is_not_available_in_kitchen(): void
    {
        $session = $this->openSession();

        $orderId = (int) $this->submit(
            $session,
            [
                'items' => [
                    [
                        'menu_item_id' => $this->drink->id,

                        'quantity' => 3,

                        'notes' => null,
                    ],
                ],
            ]
        )
            ->assertCreated()
            ->json('order.id');

        $kitchen = $this->createStaff(
            'KDS-002',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/kitchen/captain-orders')
            ->assertOk()
            ->assertJsonCount(0, 'orders')
            ->assertJsonPath('pagination.total', 0);

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )->assertNotFound();
    }

    /*
    |--------------------------------------------------------------------------
    | Cancelled Order Items
    |--------------------------------------------------------------------------
    */

    public function test_cancelled_kitchen_items_are_excluded_from_quantities(): void
    {
        $secondFood = $this->food->replicate();

        $secondFood->code = 'FOOD-KDS-002';

        $secondFood->name = 'Ayam Bakar';

        $secondFood->save();

        $session = $this->openSession();

        $orderId = (int) $this->submit(
            $session,
            [
                'items' => [
                    [
                        'menu_item_id' => $this->food->id,

                        'quantity' => 2,

                        'notes' => null,
                    ],
                    [
                        'menu_item_id' => $secondFood->id,

                        'quantity' => 4,

                        'notes' => null,
                    ],
                ],
            ]
        )
            ->assertCreated()
            ->json('order.id');

        CaptainOrderItem::query()
            ->where(
                'captain_order_id',
                $orderId
            )
            ->where(
                'menu_item_id',
                $secondFood->id
            )
            ->update([
                'status' => CaptainOrderItem::STATUS_CANCELLED,
            ]);

        $kitchen = $this->createStaff(
            'KDS-003',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/kitchen/captain-orders')
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('orders.0.items_count', 1)
            ->assertJsonPath('orders.0.total_quantity', 2);

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )
            ->assertOk()
            ->assertJsonCount(1, 'order.items')
            ->assertJsonPath('order.total_quantity', 2)
            ->assertJsonMissing([
                'menu_name' => 'Ayam Bakar',
            ]);

        /*
         * When all kitchen items are cancelled,
         * the order is no longer available here.
         */

        CaptainOrderItem::query()
            ->where(
                'captain_order_id',
                $orderId
            )
            ->where(
                'station_code',
                'KITCHEN'
            )
            ->update([
                'status' => CaptainOrderItem::STATUS_CANCELLED,
            ]);

        $this->getJson('/kitchen/captain-orders')
            ->assertOk()
            ->assertJsonCount(0, 'orders');

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )->assertNotFound();
    }

    public function test_cancelled_captain_order_is_not_available_in_kitchen(): void
    {
        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        CaptainOrder::query()
            ->whereKey($orderId)
            ->update([
                'status' => CaptainOrder::STATUS_CANCELLED,
            ]);

        $kitchen = $this->createStaff(
            'KDS-004',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/kitchen/captain-orders')
            ->assertOk()
            ->assertJsonCount(0, 'orders');

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )->assertNotFound();
    }

    /*
    |--------------------------------------------------------------------------
    | Historical Captain Orders
    |--------------------------------------------------------------------------
    */

    public function test_closed_session_order_remains_available_with_original_snapshot(): void
    {
        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        /*
         * Prepare closed session state for
         * historical read-access testing.
         */

        OrderSession::query()
            ->whereKey($session['id'])
            ->update([
                'status' => 'closed',
            ]);

        /*
         * Change current master data.
         */

        $this->food->update([
            'name' => 'Nasi Goreng Baru',
        ]);

        $this->room->update([
            'name' => 'Room Updated',
        ]);

        $kitchen = $this->createStaff(
            'KDS-005',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/kitchen/captain-orders')
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath(
                'orders.0.id',
                $orderId
            )
            ->assertJsonPath(
                'orders.0.location_name',
                'Room 6'
            );

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )
            ->assertOk()
            ->assertJsonPath(
                'order.location_name',
                'Room 6'
            )
            ->assertJsonPath(
                'order.items.0.menu_name',
                'Nasi Goreng'
            )
            ->assertJsonPath(
                'order.guest_name',
                'Pak Budi'
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Search, Date Filter, and Pagination
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_can_search_and_filter_captain_orders(): void
    {
        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $order = CaptainOrder::query()
            ->findOrFail($orderId);

        $date = $order->co_date->format(
            'Y-m-d'
        );

        $differentDate = $order->co_date
            ->copy()
            ->subDay()
            ->format('Y-m-d');

        $kitchen = $this->createStaff(
            'KDS-006',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * Search by location code.
         */

        $this->getJson(
            '/kitchen/captain-orders?q=R6'
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders');

        /*
         * Search by Captain Order number.
         */

        $this->getJson(
            '/kitchen/captain-orders?q='
            .urlencode($order->co_number)
        )
            ->assertOk()
            ->assertJsonPath(
                'orders.0.id',
                $orderId
            );

        /*
         * Non-matching search.
         */

        $this->getJson(
            '/kitchen/captain-orders?q=NOT-FOUND-CO'
        )
            ->assertOk()
            ->assertJsonCount(0, 'orders');

        /*
         * Matching order date.
         */

        $this->getJson(
            '/kitchen/captain-orders?date='.$date
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders');

        /*
         * Non-matching order date.
         */

        $this->getJson(
            '/kitchen/captain-orders?date='.$differentDate
        )
            ->assertOk()
            ->assertJsonCount(0, 'orders');

        /*
         * Pagination.
         */

        $this->getJson(
            '/kitchen/captain-orders?page=2'
        )
            ->assertOk()
            ->assertJsonCount(0, 'orders')
            ->assertJsonPath(
                'pagination.current_page',
                2
            )
            ->assertJsonPath(
                'pagination.per_page',
                20
            )
            ->assertJsonPath(
                'pagination.total',
                1
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Workspace Authorization
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_order_endpoints_are_restricted_to_kitchen_staff(): void
    {
        /*
         * Unauthenticated requests.
         */

        $this->getJson('/kitchen/captain-orders')
            ->assertUnauthorized();

        $this->getJson('/kitchen/captain-orders/1')
            ->assertUnauthorized();

        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        /*
         * Resto staff cannot access Kitchen endpoints.
         */

        $this->authenticate($this->resto);

        $this->getJson('/kitchen/captain-orders')
            ->assertForbidden();

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )->assertForbidden();

        /*
         * Admin has a separate workspace.
         */

        $admin = User::factory()->create([
            'username' => 'admin-kds-test',

            'role' => 'admin',

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->getJson('/kitchen/captain-orders')
            ->assertForbidden();

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )->assertForbidden();

        /*
         * Kitchen staff can access Kitchen endpoints.
         */

        $kitchen = $this->createStaff(
            'KDS-007',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/kitchen/captain-orders')
            ->assertOk();

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )->assertOk();

        $this->getJson(
            '/kitchen/captain-orders/999999'
        )->assertNotFound();
    }

    /*
    |--------------------------------------------------------------------------
    | Request Validation
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_order_filters_are_validated(): void
    {
        $kitchen = $this->createStaff(
            'KDS-008',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson(
            '/kitchen/captain-orders?date=invalid'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date']);

        $this->getJson(
            '/kitchen/captain-orders?page=0'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['page']);

        $this->getJson(
            '/kitchen/captain-orders?q='
            .str_repeat('a', 151)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['q']);
    }
}
