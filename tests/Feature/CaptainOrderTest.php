<?php

namespace Tests\Feature;

use App\Models\MenuGroup;
use App\Models\OrderSession;
use App\Models\User;
use Illuminate\Support\Carbon;
use Tests\Support\CaptainOrderTestCase;

class CaptainOrderTest extends CaptainOrderTestCase
{
    /*
    |--------------------------------------------------------------------------
    | Test 1 — Menu catalog
    |--------------------------------------------------------------------------
    */

    public function test_resto_can_search_and_filter_available_menus(): void
    {
        $this->authenticate($this->resto);

        $this->getJson('/resto/order-menu')
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonPath(
                'data.0.id',
                $this->food->id
            );

        $this->getJson(
            '/resto/order-menu?q=Nasgor'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.name',
                'Nasi Goreng'
            );

        $this->getJson(
            '/resto/order-menu?item_type=beverage'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.name',
                'Es Teh'
            );

        $this->getJson(
            '/resto/order-menu?favorites_only=1'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.name',
                'Nasi Goreng'
            );

        $this->food->update([
            'is_available' => false,
        ]);

        $this->getJson('/resto/order-menu')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.name',
                'Es Teh'
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 2 — Inactive menu dependencies
    |--------------------------------------------------------------------------
    */

    public function test_catalog_excludes_inactive_menu_dependencies(): void
    {
        $this->authenticate($this->resto);

        $group = MenuGroup::create([
            'menu_category_id' => $this->menuCategory->id,

            'code' => 'GROUP-CO-TEST',

            'name' => 'Group Test',

            'is_active' => false,
        ]);

        $this->food->update([
            'menu_group_id' => $group->id,
        ]);

        $this->restoStation->update([
            'is_active' => false,
        ]);

        $this->getJson('/resto/order-menu')
            ->assertOk()
            ->assertJsonPath('total', 0);

        $group->update([
            'is_active' => true,
        ]);

        $this->restoStation->update([
            'is_active' => true,
        ]);

        $this->menuCategory->update([
            'is_active' => false,
        ]);

        $this->getJson('/resto/order-menu')
            ->assertOk()
            ->assertJsonPath('total', 0);
    }

    /*
    |--------------------------------------------------------------------------
    | Test 3 — Submit Captain Order
    |--------------------------------------------------------------------------
    */

    public function test_resto_can_submit_order_with_food_and_beverage(): void
    {
        $this->travelTo(
            Carbon::parse(
                '2026-12-06 12:30:00',
                'Asia/Jakarta'
            )
        );

        $session = $this->openSession();

        $response = $this->submit(
            $session,
            [
                /*
                 * Penulis CO dari request
                 * harus diabaikan.
                 */

                'writer_name' => 'Fake Writer',

                'created_by_user_id' => 999,
            ]
        )
            ->assertCreated()
            ->assertJsonPath(
                'replayed',
                false
            )
            ->assertJsonPath(
                'order.co_number',
                'CO-20261206-0001'
            )
            ->assertJsonPath(
                'order.co_date',
                '2026-12-06'
            )
            ->assertJsonPath(
                'order.location_code',
                'R6'
            )
            ->assertJsonPath(
                'order.guest_name',
                'Pak Budi'
            )
            ->assertJsonPath(
                'order.created_by_user_id',
                $this->resto->id
            )
            ->assertJsonPath(
                'order.writer_name',
                $this->resto->employee->name
            )
            ->assertJsonPath(
                'order.status',
                'submitted'
            )
            ->assertJsonPath(
                'order.items_count',
                2
            )
            ->assertJsonPath(
                'order.total_quantity',
                5
            )
            ->assertJsonPath(
                'order.kitchen_quantity',
                2
            )
            ->assertJsonPath(
                'order.resto_quantity',
                3
            )
            ->assertJsonPath(
                'order.items.0.station_code',
                'KITCHEN'
            )
            ->assertJsonPath(
                'order.items.0.notes',
                'Tidak pedas'
            )
            ->assertJsonPath(
                'order.items.1.station_code',
                'RESTO'
            )
            ->assertJsonMissingPath(
                'order.request_hash'
            )
            ->assertJsonMissingPath(
                'order.request_key'
            );

        $id = $response->json('order.id');

        $this->assertDatabaseHas(
            'captain_orders',
            [
                'id' => $id,

                'order_session_id' => $session['id'],

                'co_number' => 'CO-20261206-0001',

                'created_by_user_id' => $this->resto->id,
            ]
        );

        $this->assertDatabaseHas(
            'captain_order_items',
            [
                'captain_order_id' => $id,

                'menu_item_id' => $this->food->id,

                'quantity' => 2,

                'status' => 'new',
            ]
        );

        $this->assertDatabaseHas(
            'captain_order_counters',
            [
                'co_date' => '2026-12-06',

                'last_number' => 1,
            ]
        );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );

        $this->assertDatabaseCount(
            'captain_order_items',
            2
        );

        $this->travelBack();
    }

    /*
    |--------------------------------------------------------------------------
    | Test 4 — Additional order
    |--------------------------------------------------------------------------
    */

    public function test_additional_order_creates_new_co_in_same_session(): void
    {
        $this->travelTo(
            Carbon::parse(
                '2026-12-06 13:00:00',
                'Asia/Jakarta'
            )
        );

        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated()
            ->assertJsonPath(
                'order.co_number',
                'CO-20261206-0001'
            );

        $this->submit($session)
            ->assertCreated()
            ->assertJsonPath(
                'order.co_number',
                'CO-20261206-0002'
            )
            ->assertJsonPath(
                'order.order_session_id',
                $session['id']
            );

        $this->assertDatabaseCount(
            'order_sessions',
            1
        );

        $this->assertDatabaseCount(
            'captain_orders',
            2
        );

        $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()
            ->assertJsonPath(
                'session.orders_count',
                2
            )
            ->assertJsonPath(
                'session.ordered_quantity',
                10
            );

        $this->travelBack();
    }

    /*
    |--------------------------------------------------------------------------
    | Test 5 — Idempotent replay
    |--------------------------------------------------------------------------
    */

    public function test_repeated_order_returns_original_co_after_master_changes(): void
    {
        $session = $this->openSession();

        $payload = $this->payload($session);

        $first = $this->submit(
            $session,
            $payload
        )
            ->assertCreated()
            ->json('order');

        $this->transfer($session);

        $this->food->update([
            'is_available' => false,
        ]);

        $this->submit(
            $session,
            $payload
        )
            ->assertOk()
            ->assertJsonPath(
                'replayed',
                true
            )
            ->assertJsonPath(
                'order.id',
                $first['id']
            )
            ->assertJsonPath(
                'order.co_number',
                $first['co_number']
            )
            ->assertJsonPath(
                'order.location_code',
                'R6'
            );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );

        $this->assertDatabaseCount(
            'captain_order_items',
            2
        );

        $this->assertDatabaseHas(
            'captain_order_counters',
            [
                'co_date' => $first['co_date'],

                'last_number' => 1,
            ]
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 6 — Request key conflict
    |--------------------------------------------------------------------------
    */

    public function test_request_key_cannot_be_reused_with_different_items(): void
    {
        $session = $this->openSession();

        $payload = $this->payload($session);

        $this->submit(
            $session,
            $payload
        )->assertCreated();

        $payload['items'][0]['quantity'] = 5;

        $this->submit(
            $session,
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'request_key'
            );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 7 — Request key belongs to another actor
    |--------------------------------------------------------------------------
    */

    public function test_another_resto_user_cannot_reuse_existing_request_key(): void
    {
        $session = $this->openSession();

        $payload = $this->payload($session);

        $this->submit(
            $session,
            $payload
        )->assertCreated();

        $other = $this->createStaff(
            'RESTO-CO002',
            'resto_staff'
        );

        $this->submit(
            $session,
            $payload,
            $other
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'request_key'
            );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 8 — Unavailable menu
    |--------------------------------------------------------------------------
    */

    public function test_unavailable_menu_rejects_entire_order(): void
    {
        $session = $this->openSession();

        $this->drink->update([
            'is_available' => false,
        ]);

        $this->submit($session)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'items.1.menu_item_id'
            );

        $this->assertDatabaseCount(
            'captain_orders',
            0
        );

        $this->assertDatabaseCount(
            'captain_order_items',
            0
        );

        $this->assertDatabaseCount(
            'captain_order_counters',
            0
        );

        $this->drink->update([
            'is_available' => true,
        ]);

        $this->submit($session)
            ->assertCreated()
            ->assertJsonPath(
                'order.sequence',
                1
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 9 — Invalid payload
    |--------------------------------------------------------------------------
    */

    public function test_invalid_quantity_and_empty_orders_are_rejected(): void
    {
        $session = $this->openSession();

        $this->submit(
            $session,
            ['items' => []]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'items'
            );

        foreach ([0, -1, 100] as $quantity) {
            $this->submit(
                $session,
                [
                    'items' => [
                        [
                            'menu_item_id' => $this->food->id,

                            'quantity' => $quantity,
                        ],
                    ],
                ]
            )
                ->assertUnprocessable()
                ->assertJsonValidationErrors(
                    'items.0.quantity'
                );
        }

        $this->submit(
            $session,
            [
                'request_key' => 'invalid',

                'items' => [
                    [
                        'menu_item_id' => $this->food->id,

                        'quantity' => 1,

                        'price' => 25000,
                    ],
                ],
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'request_key',
                'items.0',
            ]);

        $this->assertDatabaseCount(
            'captain_orders',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 10 — Stale and closed session
    |--------------------------------------------------------------------------
    */

    public function test_order_rejects_stale_and_closed_session(): void
    {
        $session = $this->openSession();

        $updated = $this->transfer(
            $session
        );

        $this->submit($session)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'expected_event_id'
            );

        OrderSession::findOrFail(
            $session['id']
        )->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_by_user_id' => $this->resto->id,

            'closed_at' => now(),
        ]);

        $this->submit($updated)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'session'
            );

        $this->assertDatabaseCount(
            'captain_orders',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 11 — Midnight sequence
    |--------------------------------------------------------------------------
    */

    public function test_co_sequence_restarts_at_midnight_without_closing_session(): void
    {
        $this->travelTo(
            Carbon::parse(
                '2026-12-06 23:59:00',
                'Asia/Jakarta'
            )
        );

        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated()
            ->assertJsonPath(
                'order.co_number',
                'CO-20261206-0001'
            );

        $this->travelTo(
            Carbon::parse(
                '2026-12-07 00:01:00',
                'Asia/Jakarta'
            )
        );

        $this->submit($session)
            ->assertCreated()
            ->assertJsonPath(
                'order.co_number',
                'CO-20261207-0001'
            )
            ->assertJsonPath(
                'order.order_session_id',
                $session['id']
            );

        $this->assertDatabaseCount(
            'captain_order_counters',
            2
        );

        $this->assertTrue(
            OrderSession::findOrFail(
                $session['id']
            )->isOpen()
        );

        $this->travelBack();
    }

    /*
    |--------------------------------------------------------------------------
    | Test 12 — Separate notes per menu
    |--------------------------------------------------------------------------
    */

    public function test_same_menu_can_have_different_notes_in_one_order(): void
    {
        $session = $this->openSession();

        $this->submit(
            $session,
            [
                'items' => [
                    [
                        'menu_item_id' => $this->food->id,

                        'quantity' => 1,

                        'notes' => 'Pedas',
                    ],
                    [
                        'menu_item_id' => $this->food->id,

                        'quantity' => 1,

                        'notes' => 'Tidak pedas',
                    ],
                ],
            ]
        )
            ->assertCreated()
            ->assertJsonPath(
                'order.items_count',
                2
            )
            ->assertJsonPath(
                'order.total_quantity',
                2
            )
            ->assertJsonPath(
                'order.items.0.notes',
                'Pedas'
            )
            ->assertJsonPath(
                'order.items.1.notes',
                'Tidak pedas'
            )
            ->assertJsonPath(
                'order.resto_quantity',
                0
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 13 — Historical snapshots
    |--------------------------------------------------------------------------
    */

    public function test_order_detail_preserves_original_master_data(): void
    {
        $session = $this->openSession();

        $order = $this->submit(
            $session
        )
            ->assertCreated()
            ->json('order');

        $this->food->update([
            'name' => 'Nasi Goreng Baru',

            'preparation_station_id' => $this->restoStation->id,
        ]);

        $this->room->update([
            'name' => 'Room 6 Baru',
        ]);

        $this->resto->employee->update([
            'name' => 'Nama Petugas Baru',
        ]);

        $this->getJson(
            "/resto/captain-orders/{$order['id']}"
        )
            ->assertOk()
            ->assertJsonPath(
                'order.location_name',
                'Room 6'
            )
            ->assertJsonPath(
                'order.writer_name',
                $order['writer_name']
            )
            ->assertJsonPath(
                'order.items.0.menu_name',
                'Nasi Goreng'
            )
            ->assertJsonPath(
                'order.items.0.station_code',
                'KITCHEN'
            )
            ->assertJsonPath(
                'order.kitchen_quantity',
                2
            );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 14 — Role protection
    |--------------------------------------------------------------------------
    */

    public function test_only_resto_users_can_access_order_endpoints(): void
    {
        $this->getJson('/resto/order-menu')
            ->assertUnauthorized();

        $this->postJson(
            '/resto/order-sessions/1/orders',
            []
        )->assertUnauthorized();

        $kitchen = $this->createStaff(
            'KITCHEN-CO001',
            'kitchen_staff'
        );

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        foreach ([$kitchen, $admin] as $user) {
            $this->authenticate($user);

            $this->getJson('/resto/order-menu')
                ->assertForbidden();

            $this->getJson(
                '/resto/captain-orders/1'
            )->assertForbidden();

            $this->postJson(
                '/resto/order-sessions/1/orders',
                []
            )->assertForbidden();
        }
    }

    public function test_catalog_filter_options_follow_available_menus(): void
    {
        $this->authenticate($this->resto);

        $group = MenuGroup::create([
            'menu_category_id' => $this->menuCategory->id,

            'code' => 'GROUP-CO-AVAILABLE',

            'name' => 'Nasi',

            'is_active' => true,
        ]);

        $this->food->update([
            'menu_group_id' => $group->id,
        ]);

        /*
         * Seluruh kategori dan kelompok.
         */

        $this->getJson('/resto/order-menu')
            ->assertOk()
            ->assertJsonCount(1, 'options.categories')
            ->assertJsonCount(1, 'options.groups')
            ->assertJsonPath(
                'options.categories.0.id',
                $this->menuCategory->id
            )
            ->assertJsonPath(
                'options.groups.0.id',
                $group->id
            )
            ->assertJsonPath(
                'options.groups.0.category_id',
                $this->menuCategory->id
            );

        /*
         * Filter berdasarkan kelompok menu.
         */

        $this->getJson(
            '/resto/order-menu?group_id='.$group->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $this->food->id
            );

        /*
         * Pencarian kosong tidak menghilangkan
         * pilihan filter yang tersedia.
         */

        $this->getJson(
            '/resto/order-menu?q=MenuTidakDitemukan'
        )
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonCount(1, 'options.categories')
            ->assertJsonCount(1, 'options.groups');

        /*
         * Kelompok makanan tidak muncul
         * pada filter minuman.
         */

        $this->getJson(
            '/resto/order-menu?item_type=beverage'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonCount(0, 'options.groups');

        /*
         * Menu tidak tersedia.
         */

        $this->food->update([
            'is_available' => false,
        ]);

        $this->getJson(
            '/resto/order-menu?item_type=food'
        )
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonCount(0, 'options.categories')
            ->assertJsonCount(0, 'options.groups');
    }
}
