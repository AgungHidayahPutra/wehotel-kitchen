<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\LocationCategory;
use App\Models\MenuCategory;
use App\Models\MenuGroup;
use App\Models\MenuItem;
use App\Models\OrderLocation;
use App\Models\OrderSession;
use App\Models\PreparationStation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class CaptainOrderTest extends TestCase
{
    use RefreshDatabase;

    private User $resto;

    private OrderLocation $room;

    private OrderLocation $table;

    private MenuCategory $menuCategory;

    private PreparationStation $kitchenStation;

    private PreparationStation $restoStation;

    private MenuItem $food;

    private MenuItem $drink;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->resto = $this->createStaff(
            'RESTO-CO001',
            'resto_staff'
        );

        $locationCategory = LocationCategory::create([
            'code' => 'LOC-CO-TEST',
            'name' => 'Location CO Test',
            'is_active' => true,
        ]);

        $this->room = OrderLocation::create([
            'location_category_id' => $locationCategory->id,

            'code' => 'R6',

            'name' => 'Room 6',

            'is_active' => true,
        ]);

        $this->table = OrderLocation::create([
            'location_category_id' => $locationCategory->id,

            'code' => 'T6',

            'name' => 'Table 6',

            'is_active' => true,
        ]);

        $this->kitchenStation =
            PreparationStation::firstOrCreate(
                ['code' => 'KITCHEN'],
                [
                    'name' => 'Kitchen',
                    'is_active' => true,
                ]
            );

        $this->restoStation =
            PreparationStation::firstOrCreate(
                ['code' => 'RESTO'],
                [
                    'name' => 'Resto',
                    'is_active' => true,
                ]
            );

        $this->menuCategory = MenuCategory::create([
            'code' => 'MENU-CO-TEST',

            'name' => 'Menu CO Test',

            'is_active' => true,
        ]);

        $this->food = MenuItem::create([
            'menu_category_id' => $this->menuCategory->id,

            'menu_group_id' => null,

            'preparation_station_id' => $this->kitchenStation->id,

            'code' => 'FOOD-CO001',

            'name' => 'Nasi Goreng',

            'item_type' => 'food',

            'is_available' => true,

            'is_favorite' => true,

            'is_active' => true,
        ]);

        $this->food->aliases()->create([
            'alias' => 'Nasgor',
        ]);

        $this->drink = MenuItem::create([
            'menu_category_id' => $this->menuCategory->id,

            'menu_group_id' => null,

            'preparation_station_id' => $this->restoStation->id,

            'code' => 'DRINK-CO001',

            'name' => 'Es Teh',

            'item_type' => 'beverage',

            'is_available' => true,

            'is_favorite' => false,

            'is_active' => true,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Test Helpers
    |--------------------------------------------------------------------------
    */

    private function createStaff(
        string $code,
        string $role
    ): User {
        $departmentCode =
            $role === 'kitchen_staff'
                ? 'KITCHEN'
                : 'RESTO';

        $department = Department::firstOrCreate(
            ['code' => $departmentCode],
            [
                'name' => ucfirst(
                    strtolower($departmentCode)
                ),

                'is_active' => true,
            ]
        );

        $employee = Employee::create([
            'employee_code' => $code,

            'name' => "Petugas {$code}",

            'is_active' => true,
        ]);

        $employee->departmentAssignment()->create([
            'department_id' => $department->id,
        ]);

        return User::factory()->create([
            'username' => strtolower($code),

            'employee_id' => $employee->id,

            'role' => $role,

            'is_active' => true,
        ]);
    }

    private function authenticate(
        User $user
    ): void {
        $this->actingAs($user)
            ->withSession([
                'password_hash_web' => $user->getAuthPassword(),
            ]);
    }

    private function openSession(): array
    {
        $this->authenticate($this->resto);

        return $this->postJson(
            '/resto/order-sessions',
            [
                'location_id' => $this->room->id,

                'guest_name' => 'Pak Budi',

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertCreated()
            ->json('session');
    }

    private function payload(
        array $session,
        array $overrides = []
    ): array {
        return array_replace([
            'request_key' => (string) Str::uuid(),

            'expected_event_id' => $session['latest_event_id'],

            'notes' => 'Antar ke kamar',

            'items' => [
                [
                    'menu_item_id' => $this->food->id,

                    'quantity' => 2,

                    'notes' => 'Tidak pedas',
                ],
                [
                    'menu_item_id' => $this->drink->id,

                    'quantity' => 3,

                    'notes' => null,
                ],
            ],
        ], $overrides);
    }

    private function submit(
        array $session,
        array $overrides = [],
        ?User $actor = null
    ): TestResponse {
        $this->authenticate(
            $actor ?? $this->resto
        );

        return $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",

            $this->payload(
                $session,
                $overrides
            )
        );
    }

    private function transfer(
        array $session
    ): array {
        $this->authenticate($this->resto);

        return $this->putJson(
            "/resto/order-sessions/{$session['id']}/location",
            [
                'location_id' => $this->table->id,

                'expected_event_id' => $session['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertOk()
            ->json('session');
    }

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
