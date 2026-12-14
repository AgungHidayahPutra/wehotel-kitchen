<?php

namespace Tests\Feature;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\Department;
use App\Models\Employee;
use App\Models\LocationCategory;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\OrderLocation;
use App\Models\OrderSession;
use App\Models\PreparationStation;
use App\Models\User;
use App\Services\Orders\HistoryDateRange;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class OrderSessionTest extends TestCase
{
    use RefreshDatabase;

    private User $resto;

    private LocationCategory $category;

    private OrderLocation $room;

    private OrderLocation $table;

    private function createStaff(
        string $code,
        string $role
    ): User {
        $departmentCode = $role === 'kitchen_staff'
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

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->resto = $this->createStaff(
            'RESTO001',
            'resto_staff'
        );

        $this->category = LocationCategory::create([
            'code' => 'LOCATION-TEST',

            'name' => 'Location Test',

            'is_active' => true,
        ]);

        $this->room = OrderLocation::create([
            'location_category_id' => $this->category->id,

            'code' => 'R6',

            'name' => 'Room 6',

            'is_active' => true,
        ]);

        $this->table = OrderLocation::create([
            'location_category_id' => $this->category->id,

            'code' => 'T6',

            'name' => 'Table 6',

            'is_active' => true,
        ]);
    }

    private function openSession(
        array $overrides = []
    ): TestResponse {
        return $this->actingAs($this->resto)
            ->postJson(
                '/resto/order-sessions',
                array_replace([
                    'location_id' => $this->room->id,

                    'guest_name' => 'Pak Budi',

                    'request_key' => (string) Str::uuid(),
                ], $overrides)
            );
    }

    /*
|--------------------------------------------------------------------------
| Close Session Test Helpers
|--------------------------------------------------------------------------
*/

    private function createCloseSessionTestMenu(): MenuItem
    {
        $station = PreparationStation::firstOrCreate(
            ['code' => 'KITCHEN'],
            [
                'name' => 'Kitchen',
                'is_active' => true,
            ]
        );

        $category = MenuCategory::create([
            'code' => 'CLOSE-SESSION-FOOD',
            'name' => 'Close Session Test Food',
            'is_active' => true,
        ]);

        return MenuItem::create([
            'menu_category_id' => $category->id,

            'menu_group_id' => null,

            'preparation_station_id' => $station->id,

            'code' => 'CLOSE-FOOD001',

            'name' => 'Nasi Goreng Test',

            'item_type' => 'food',

            'is_available' => true,

            'is_favorite' => false,

            'is_active' => true,
        ]);
    }

    private function closeSessionOrderPayload(
        array $session,
        MenuItem $menu,
        int $quantity = 2
    ): array {
        return [
            'expected_event_id' => $session['latest_event_id'],

            'request_key' => (string) Str::uuid(),

            'notes' => null,

            'items' => [
                [
                    'menu_item_id' => $menu->id,

                    'quantity' => $quantity,

                    'notes' => null,
                ],
            ],
        ];
    }

    private function closeSessionPayload(
        array $session,
        array $overrides = []
    ): array {
        return array_replace([
            'expected_event_id' => $session['latest_event_id'],

            'expected_orders_count' => $session['orders_count'],

            'request_key' => (string) Str::uuid(),
        ], $overrides);
    }

    private function openSessionWithCaptainOrder(): array
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $menu = $this->createCloseSessionTestMenu();

        $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",

            $this->closeSessionOrderPayload(
                $session,
                $menu
            )
        )->assertSuccessful();

        return $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()
            ->assertJsonPath(
                'session.orders_count',
                1
            )
            ->json('session');
    }

    private function transferPayload(
        array $session,
        array $overrides = []
    ): array {
        return array_replace([
            'location_id' => $this->table->id,

            'expected_event_id' => $session['latest_event_id'],

            'request_key' => (string) Str::uuid(),
        ], $overrides);
    }

    /*
    |--------------------------------------------------------------------------
    | Test 1 — Open session
    |--------------------------------------------------------------------------
    */

    public function test_resto_can_open_session_with_history(): void
    {
        $response = $this->openSession()
            ->assertCreated()
            ->assertJsonPath(
                'session.guest_name',
                'Pak Budi'
            )
            ->assertJsonPath(
                'session.status',
                'open'
            )
            ->assertJsonPath(
                'session.orders_count',
                0
            )
            ->assertJsonPath(
                'session.ordered_quantity',
                0
            )
            ->assertJsonPath(
                'replayed',
                false
            );

        $id = $response->json('session.id');

        $this->assertSame(
            sprintf('SES-%06d', $id),
            $response->json('session.session_number')
        );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $id,

                'opened_by_user_id' => $this->resto->id,

                'current_location_id' => $this->room->id,
            ]
        );

        $this->assertDatabaseHas(
            'order_session_events',
            [
                'order_session_id' => $id,

                'event_type' => 'opened',

                'from_location_id' => null,

                'to_location_id' => $this->room->id,

                'actor_user_id' => $this->resto->id,
            ]
        );

        $this->assertDatabaseCount(
            'captain_orders',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 2 — Optional name and shared location
    |--------------------------------------------------------------------------
    */

    public function test_multiple_sessions_can_share_location_without_guest_name(): void
    {
        $first = $this->openSession([
            'guest_name' => null,
        ])
            ->assertCreated()
            ->assertJsonPath(
                'session.guest_name',
                null
            );

        $second = $this->openSession([
            'guest_name' => '   ',
        ])
            ->assertCreated()
            ->assertJsonPath(
                'session.guest_name',
                null
            );

        $this->assertNotSame(
            $first->json('session.id'),

            $second->json('session.id')
        );

        $this->assertDatabaseCount(
            'order_sessions',
            2
        );

        $this->assertDatabaseCount(
            'order_session_events',
            2
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 3 — Duplicate submission protection
    |--------------------------------------------------------------------------
    */

    public function test_repeated_open_request_does_not_create_duplicate_session(): void
    {
        $key = (string) Str::uuid();

        $first = $this->openSession([
            'request_key' => $key,
        ])
            ->assertCreated();

        $second = $this->openSession([
            'request_key' => $key,
        ])
            ->assertOk()
            ->assertJsonPath(
                'replayed',
                true
            );

        $this->assertSame(
            $first->json('session.id'),

            $second->json('session.id')
        );

        $this->assertDatabaseCount(
            'order_sessions',
            1
        );

        $this->assertDatabaseCount(
            'order_session_events',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 4 — Request key reuse with different data
    |--------------------------------------------------------------------------
    */

    public function test_request_key_cannot_be_reused_for_different_payload(): void
    {
        $key = (string) Str::uuid();

        $this->openSession([
            'request_key' => $key,
        ])->assertCreated();

        $this->openSession([
            'request_key' => $key,

            'guest_name' => 'Pak Andi',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'request_key'
            );

        $this->assertDatabaseCount(
            'order_sessions',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 5 — Active location validation
    |--------------------------------------------------------------------------
    */

    public function test_session_cannot_be_opened_at_inactive_location_or_category(): void
    {
        $this->room->update([
            'is_active' => false,
        ]);

        $this->openSession()
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'location_id'
            );

        $this->room->update([
            'is_active' => true,
        ]);

        $this->category->update([
            'is_active' => false,
        ]);

        $this->openSession()
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'location_id'
            );

        $this->assertDatabaseCount(
            'order_sessions',
            0
        );

        $this->assertDatabaseCount(
            'order_session_events',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 6 — Filter active sessions
    |--------------------------------------------------------------------------
    */

    public function test_active_sessions_can_be_filtered_by_location(): void
    {
        $first = $this->openSession()
            ->assertCreated()
            ->json('session');

        $this->openSession([
            'location_id' => $this->table->id,
        ])->assertCreated();

        $closed = $this->openSession()
            ->assertCreated()
            ->json('session');

        OrderSession::findOrFail(
            $closed['id']
        )->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_by_user_id' => $this->resto->id,

            'closed_at' => now(),
        ]);

        $this->getJson(
            '/resto/order-sessions'
        )
            ->assertOk()
            ->assertJsonPath('total', 2);

        $this->getJson(
            '/resto/order-sessions?location_id='
            .$this->room->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first['id']
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 7 — Transfer preserves previous CO
    |--------------------------------------------------------------------------
    */

    public function test_transfer_preserves_existing_order_location_and_history(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $employee = $this->resto->employee;

        $order = CaptainOrder::create([
            'order_session_id' => $session['id'],

            'co_number' => 'CO-20261206-0001',

            'co_date' => '2026-12-06',

            'sequence' => 1,

            'request_key' => (string) Str::uuid(),

            'request_hash' => hash('sha256', 'test-order'),

            'order_location_id' => $this->room->id,

            'location_code' => $this->room->code,

            'location_name' => $this->room->name,

            'guest_name' => $session['guest_name'],

            'created_by_user_id' => $this->resto->id,

            'created_by_employee_id' => $employee->id,

            'writer_name' => $employee->name,

            'writer_username' => $this->resto->username,

            'writer_employee_code' => $employee->employee_code,

            'status' => CaptainOrder::STATUS_SUBMITTED,

            'ordered_at' => now(),
        ]);

        $station = PreparationStation::firstOrCreate(
            ['code' => 'KITCHEN'],
            [
                'name' => 'Kitchen',

                'is_active' => true,
            ]
        );

        $category = MenuCategory::create([
            'code' => 'FOOD-SESSION-TEST',

            'name' => 'Food Test',

            'is_active' => true,
        ]);

        $menu = MenuItem::create([
            'menu_category_id' => $category->id,

            'menu_group_id' => null,

            'preparation_station_id' => $station->id,

            'code' => 'FOOD001',

            'name' => 'Nasi Goreng',

            'item_type' => 'food',

            'is_available' => true,

            'is_favorite' => false,

            'is_active' => true,
        ]);

        $order->items()->create([
            'line_number' => 1,

            'menu_item_id' => $menu->id,

            'menu_code' => $menu->code,

            'menu_name' => $menu->name,

            'item_type' => 'food',

            'preparation_station_id' => $station->id,

            'station_code' => $station->code,

            'station_name' => $station->name,

            'quantity' => 2,

            'status' => 'new',
        ]);

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/location",

            $this->transferPayload($session)
        )
            ->assertOk()
            ->assertJsonPath(
                'session.current_location_id',
                $this->table->id
            )
            ->assertJsonPath(
                'session.orders_count',
                1
            )
            ->assertJsonPath(
                'session.ordered_quantity',
                2
            );

        $this->assertDatabaseHas(
            'captain_orders',
            [
                'id' => $order->id,

                'order_location_id' => $this->room->id,

                'location_code' => 'R6',
            ]
        );

        $this->assertDatabaseHas(
            'order_session_events',
            [
                'order_session_id' => $session['id'],

                'event_type' => 'transferred',

                'from_location_code' => 'R6',

                'to_location_code' => 'T6',
            ]
        );

        $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()
            ->assertJsonPath(
                'orders.total',
                1
            )
            ->assertJsonPath(
                'orders.data.0.location_code',
                'R6'
            )
            ->assertJsonPath(
                'events.total',
                2
            )
            ->assertJsonPath(
                'events.data.0.event_type',
                'transferred'
            )
            ->assertJsonMissingPath(
                'events.data.0.request_hash'
            );

        $this->assertDatabaseCount(
            'order_sessions',
            1
        );

        /*
|--------------------------------------------------------------------------
| Verify Session Menu Summary
|--------------------------------------------------------------------------
*/

        $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()

            ->assertJsonPath(
                'menu_summary.menu_count',
                1
            )

            ->assertJsonPath(
                'menu_summary.total_quantity',
                2
            )

            ->assertJsonPath(
                'menu_summary.kitchen_quantity',
                2
            )

            ->assertJsonPath(
                'menu_summary.resto_quantity',
                0
            )

            ->assertJsonPath(
                'menu_summary.items.0.total_quantity',
                2
            )

            ->assertJsonPath(
                'menu_summary.items.0.orders_count',
                1
            );

        /*
        |--------------------------------------------------------------------------
        | Create Additional Captain Order
        |--------------------------------------------------------------------------
        */

        $additionalOrder = $order->replicate();

        $additionalOrder->forceFill([
            'co_number' => 'CO-20261206-0002',

            'sequence' => 2,

            'request_key' => (string) Str::uuid(),

            'request_hash' => hash(
                'sha256',
                'additional-test-order'
            ),

            'order_location_id' => $this->table->id,

            'location_code' => $this->table->code,

            'location_name' => $this->table->name,

            'ordered_at' => now(),
        ]);

        $additionalOrder->save();

        $originalItem = $order->items()
            ->firstOrFail();

        $additionalItem = $originalItem->replicate();

        $additionalItem->forceFill([
            'line_number' => 1,

            'quantity' => 3,
        ]);

        $additionalOrder->items()
            ->save($additionalItem);

        /*
        |--------------------------------------------------------------------------
        | Cancelled Item Must Not Be Counted
        |--------------------------------------------------------------------------
        */

        $cancelledItem = $originalItem->replicate();

        $cancelledItem->forceFill([
            'line_number' => 2,

            'quantity' => 4,

            'status' => CaptainOrderItem::STATUS_CANCELLED,
        ]);

        $additionalOrder->items()
            ->save($cancelledItem);

        /*
        |--------------------------------------------------------------------------
        | Verify Combined Quantity
        |--------------------------------------------------------------------------
        */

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
                5
            )

            ->assertJsonPath(
                'menu_summary.menu_count',
                1
            )

            ->assertJsonPath(
                'menu_summary.total_quantity',
                5
            )

            ->assertJsonPath(
                'menu_summary.kitchen_quantity',
                5
            )

            ->assertJsonPath(
                'menu_summary.resto_quantity',
                0
            )

            ->assertJsonPath(
                'menu_summary.items.0.total_quantity',
                5
            )

            ->assertJsonPath(
                'menu_summary.items.0.orders_count',
                2
            );

        /*
        |--------------------------------------------------------------------------
        | Summary Must Ignore Order Pagination
        |--------------------------------------------------------------------------
        */

        $this->getJson(
            "/resto/order-sessions/{$session['id']}?orders_page=2"
        )
            ->assertOk()

            ->assertJsonCount(
                0,
                'orders.data'
            )

            ->assertJsonPath(
                'menu_summary.total_quantity',
                5
            );

        $this->assertDatabaseCount(
            'captain_orders',
            2
        );

        $current = $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()
            ->json('session');

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/guest",

            [
                'guest_name' => 'Pak Budi Santoso',

                'expected_event_id' => $current['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertOk()

            ->assertJsonPath(
                'session.guest_name',
                'Pak Budi Santoso'
            )

            ->assertJsonPath(
                'session.orders_count',
                2
            )

            ->assertJsonPath(
                'session.ordered_quantity',
                5
            );

        $this->assertDatabaseHas(
            'captain_orders',
            [
                'id' => $order->id,

                'guest_name' => 'Pak Budi',

                'location_code' => 'R6',
            ]
        );

        $this->assertDatabaseHas(
            'captain_orders',
            [
                'id' => $additionalOrder->id,

                'guest_name' => 'Pak Budi',

                'location_code' => 'T6',
            ]
        );

        $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()

            ->assertJsonPath(
                'menu_summary.total_quantity',
                5
            );

        $this->assertDatabaseCount(
            'captain_orders',
            2
        );

        $this->assertDatabaseCount(
            'order_session_events',
            3
        );

        /*
|--------------------------------------------------------------------------
| Reject Cancellation When Captain Orders Exist
|--------------------------------------------------------------------------
*/

        $current = $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()
            ->json('session');

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/cancel",

            [
                'expected_event_id' => $current['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'session'
            );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'open',
            ]
        );

        $this->assertDatabaseCount(
            'captain_orders',
            2
        );

        $this->assertDatabaseCount(
            'order_session_events',
            3
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 8 — Transfer idempotency
    |--------------------------------------------------------------------------
    */

    public function test_repeated_transfer_request_creates_only_one_transfer_event(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $url =
            "/resto/order-sessions/{$session['id']}/location";

        $payload = $this->transferPayload(
            $session
        );

        $this->putJson($url, $payload)
            ->assertOk()
            ->assertJsonPath(
                'replayed',
                false
            );

        $this->putJson($url, $payload)
            ->assertOk()
            ->assertJsonPath(
                'replayed',
                true
            );

        $this->assertDatabaseCount(
            'order_session_events',
            2
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 9 — Stale session data
    |--------------------------------------------------------------------------
    */

    public function test_transfer_rejects_stale_session_data_from_another_staff(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $url =
            "/resto/order-sessions/{$session['id']}/location";

        $this->putJson(
            $url,
            $this->transferPayload($session)
        )->assertOk();

        $other = $this->createStaff(
            'RESTO002',
            'resto_staff'
        );

        $this->actingAs($other)
            ->withSession([
                'password_hash_web' => $other->getAuthPassword(),
            ])
            ->putJson(
                $url,
                $this->transferPayload(
                    $session,
                    [
                        'location_id' => $this->room->id,
                    ]
                )
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'expected_event_id'
            );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'current_location_id' => $this->table->id,
            ]
        );

        $this->assertDatabaseCount(
            'order_session_events',
            2
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 10 — Invalid transfers
    |--------------------------------------------------------------------------
    */

    public function test_transfer_rejects_same_inactive_and_closed_locations(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $url =
            "/resto/order-sessions/{$session['id']}/location";

        $this->putJson(
            $url,
            $this->transferPayload(
                $session,
                [
                    'location_id' => $this->room->id,
                ]
            )
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'location_id'
            );

        $this->table->update([
            'is_active' => false,
        ]);

        $this->putJson(
            $url,
            $this->transferPayload($session)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'location_id'
            );

        $this->table->update([
            'is_active' => true,
        ]);

        OrderSession::findOrFail(
            $session['id']
        )->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_by_user_id' => $this->resto->id,

            'closed_at' => now(),
        ]);

        $this->putJson(
            $url,
            $this->transferPayload($session)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'session'
            );

        $this->assertDatabaseCount(
            'order_session_events',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 11 — Role authorization
    |--------------------------------------------------------------------------
    */

    public function test_guest_kitchen_and_admin_cannot_access_resto_sessions(): void
    {
        $this->getJson(
            '/resto/order-sessions'
        )->assertUnauthorized();

        // Endpoint overview untuk pengguna belum login
        $this->getJson(
            '/resto/order-locations/overview'
        )->assertUnauthorized();

        $this->postJson(
            '/resto/order-sessions',
            []
        )->assertUnauthorized();

        $kitchen = $this->createStaff(
            'KITCHEN001',
            'kitchen_staff'
        );

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        foreach ([$kitchen, $admin] as $user) {
            $this->actingAs($user)
                ->withSession([
                    'password_hash_web' => $user->getAuthPassword(),
                ]);

            $this->getJson(
                '/resto/order-sessions'
            )->assertForbidden();

            // Endpoint overview khusus akun Resto
            $this->getJson(
                '/resto/order-locations/overview'
            )->assertForbidden();

            $this->postJson(
                '/resto/order-sessions',
                []
            )->assertForbidden();

            $this->getJson(
                '/resto/order-sessions/1'
            )->assertForbidden();

            $this->putJson(
                '/resto/order-sessions/1/location',
                []
            )->assertForbidden();
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Test 12 — Invalid request payload
    |--------------------------------------------------------------------------
    */

    public function test_open_session_requires_valid_request_key_and_location(): void
    {
        $this->openSession([
            'request_key' => 'invalid-key',

            'location_id' => 0,

            'guest_name' => str_repeat('A', 151),
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'request_key',
                'location_id',
                'guest_name',
            ]);

        $this->assertDatabaseCount(
            'order_sessions',
            0
        );

        $this->assertDatabaseCount(
            'order_session_events',
            0
        );
    }

    public function test_location_overview_counts_only_open_sessions(): void
    {
        $this->openSession([
            'guest_name' => 'Pak Budi',
        ])->assertCreated();

        $this->openSession([
            'guest_name' => 'Pak Andi',
        ])->assertCreated();

        $closed = $this->openSession([
            'guest_name' => 'Tamu sebelumnya',
        ])
            ->assertCreated()
            ->json('session');

        OrderSession::findOrFail(
            $closed['id']
        )->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_by_user_id' => $this->resto->id,

            'closed_at' => now(),
        ]);

        $response = $this->getJson(
            '/resto/order-locations/overview'
        )->assertOk();

        $locations = collect(
            $response->json('data')
        )->keyBy('id');

        $this->assertSame(
            2,
            $locations[$this->room->id]['active_sessions_count']
        );

        $this->assertSame(
            0,
            $locations[$this->table->id]['active_sessions_count']
        );

        $this->assertEquals(
            $this->category->id,
            $locations[$this->room->id]['category']['id']
        );
    }

    public function test_location_overview_updates_after_session_transfer(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $before = $this->getJson(
            '/resto/order-locations/overview'
        )->assertOk();

        $locationsBefore = collect(
            $before->json('data')
        )->keyBy('id');

        $this->assertSame(
            1,
            $locationsBefore[$this->room->id]['active_sessions_count']
        );

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/location",

            $this->transferPayload($session)
        )->assertOk();

        $after = $this->getJson(
            '/resto/order-locations/overview'
        )->assertOk();

        $locationsAfter = collect(
            $after->json('data')
        )->keyBy('id');

        $this->assertSame(
            0,
            $locationsAfter[$this->room->id]['active_sessions_count']
        );

        $this->assertSame(
            1,
            $locationsAfter[$this->table->id]['active_sessions_count']
        );

        $this->assertDatabaseCount(
            'order_sessions',
            1
        );
    }

    public function test_location_overview_excludes_inactive_locations_and_categories(): void
    {
        $this->actingAs($this->resto);

        $this->room->update([
            'is_active' => false,
        ]);

        $response = $this->getJson(
            '/resto/order-locations/overview'
        )->assertOk();

        $ids = collect(
            $response->json('data')
        )->pluck('id');

        $this->assertFalse(
            $ids->contains($this->room->id)
        );

        $this->assertTrue(
            $ids->contains($this->table->id)
        );

        $this->category->update([
            'is_active' => false,
        ]);

        $response = $this->getJson(
            '/resto/order-locations/overview'
        )->assertOk();

        $ids = collect(
            $response->json('data')
        )->pluck('id');

        $this->assertFalse(
            $ids->contains($this->room->id)
        );

        $this->assertFalse(
            $ids->contains($this->table->id)
        );
    }

    public function test_guest_identity_can_be_updated_and_replayed(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $url =
            "/resto/order-sessions/{$session['id']}/guest";

        $payload = [
            'guest_name' => 'Pak Budi Santoso',

            'expected_event_id' => $session['latest_event_id'],

            'request_key' => (string) Str::uuid(),
        ];

        $response = $this->putJson(
            $url,
            $payload
        )
            ->assertOk()

            ->assertJsonPath(
                'session.id',
                $session['id']
            )

            ->assertJsonPath(
                'session.session_number',
                $session['session_number']
            )

            ->assertJsonPath(
                'session.guest_name',
                'Pak Budi Santoso'
            )

            ->assertJsonPath(
                'session.current_location_id',
                $this->room->id
            )

            ->assertJsonPath(
                'replayed',
                false
            );

        $this->assertNotSame(
            $session['latest_event_id'],
            $response->json(
                'session.latest_event_id'
            )
        );

        $this->putJson(
            $url,
            $payload
        )
            ->assertOk()

            ->assertJsonPath(
                'replayed',
                true
            );

        $this->assertDatabaseHas(
            'order_session_events',
            [
                'order_session_id' => $session['id'],

                'event_type' => 'guest_renamed',

                'previous_guest_name' => 'Pak Budi',

                'new_guest_name' => 'Pak Budi Santoso',

                'actor_user_id' => $this->resto->id,
            ]
        );

        $this->assertDatabaseCount(
            'order_session_events',
            2
        );

        $this->assertDatabaseCount(
            'order_sessions',
            1
        );

        $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()

            ->assertJsonPath(
                'events.data.0.event_type',
                'guest_renamed'
            )

            ->assertJsonPath(
                'events.data.0.previous_guest_name',
                'Pak Budi'
            )

            ->assertJsonPath(
                'events.data.0.new_guest_name',
                'Pak Budi Santoso'
            )

            ->assertJsonMissingPath(
                'events.data.0.request_hash'
            );

        $this->putJson(
            $url,
            array_replace($payload, [
                'guest_name' => 'Nama Lain',
            ])
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'request_key'
            );
    }

    public function test_guest_identity_rejects_stale_session_version(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/location",

            $this->transferPayload($session)
        )->assertOk();

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/guest",

            [
                'guest_name' => 'Pak Budi Santoso',

                'expected_event_id' => $session['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'expected_event_id'
            );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'guest_name' => 'Pak Budi',

                'current_location_id' => $this->table->id,
            ]
        );

        $this->assertDatabaseCount(
            'order_session_events',
            2
        );
    }

    public function test_guest_identity_supports_optional_names(): void
    {
        $session = $this->openSession([
            'guest_name' => null,
        ])
            ->assertCreated()
            ->json('session');

        $url =
            "/resto/order-sessions/{$session['id']}/guest";

        $updated = $this->putJson(
            $url,
            [
                'guest_name' => 'Bu Susi',

                'expected_event_id' => $session['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertOk()
            ->json('session');

        $this->putJson(
            $url,
            [
                'guest_name' => '  Bu Susi  ',

                'expected_event_id' => $updated['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'guest_name'
            );

        $this->putJson(
            $url,
            [
                'guest_name' => null,

                'expected_event_id' => $updated['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertOk()

            ->assertJsonPath(
                'session.guest_name',
                null
            );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'guest_name' => null,
            ]
        );

        $this->assertDatabaseCount(
            'order_session_events',
            3
        );
    }

    public function test_guest_identity_rejects_invalid_names_and_closed_sessions(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $url =
            "/resto/order-sessions/{$session['id']}/guest";

        $payload = [
            'guest_name' => str_repeat('A', 151),

            'expected_event_id' => $session['latest_event_id'],

            'request_key' => (string) Str::uuid(),
        ];

        $this->putJson(
            $url,
            $payload
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'guest_name'
            );

        OrderSession::query()
            ->whereKey($session['id'])
            ->update([
                'status' => OrderSession::STATUS_CLOSED,

                'closed_at' => now(),
            ]);

        $this->putJson(
            $url,

            array_replace($payload, [
                'guest_name' => 'Nama Baru',

                'request_key' => (string) Str::uuid(),
            ])
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'session'
            );

        $this->assertDatabaseCount(
            'order_session_events',
            1
        );
    }

    public function test_kitchen_staff_cannot_update_guest_identity(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $kitchen = $this->createStaff(
            'KITCHEN-GUEST-001',
            'kitchen_staff'
        );

        $this->actingAs($kitchen)

            ->withSession([
                'password_hash_web' => $kitchen->getAuthPassword(),
            ])

            ->putJson(
                "/resto/order-sessions/{$session['id']}/guest",

                [
                    'guest_name' => 'Nama Baru',

                    'expected_event_id' => $session['latest_event_id'],

                    'request_key' => (string) Str::uuid(),
                ]
            )
            ->assertForbidden();

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'guest_name' => 'Pak Budi',
            ]
        );
    }

    public function test_resto_can_cancel_empty_session(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $otherSession = $this->openSession([
            'guest_name' => 'Bu Susi',
        ])
            ->assertCreated()
            ->json('session');

        $response = $this->putJson(
            "/resto/order-sessions/{$session['id']}/cancel",

            [
                'expected_event_id' => $session['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertOk()

            ->assertJsonPath(
                'session.id',
                $session['id']
            )

            ->assertJsonPath(
                'session.status',
                'closed'
            )

            ->assertJsonPath(
                'session.orders_count',
                0
            )

            ->assertJsonPath(
                'session.ordered_quantity',
                0
            )

            ->assertJsonPath(
                'replayed',
                false
            );

        $this->assertNotNull(
            $response->json('session.closed_at')
        );

        $this->assertNotSame(
            $session['latest_event_id'],

            $response->json(
                'session.latest_event_id'
            )
        );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'closed',

                'closed_by_user_id' => $this->resto->id,
            ]
        );

        $this->assertDatabaseHas(
            'order_session_events',
            [
                'order_session_id' => $session['id'],

                'event_type' => 'empty_cancelled',

                'actor_user_id' => $this->resto->id,
            ]
        );

        /*
         * Other sessions at the same location
         * must remain active.
         */

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $otherSession['id'],

                'status' => 'open',
            ]
        );

        $this->getJson(
            '/resto/order-sessions?location_id='
            .$this->room->id
        )
            ->assertOk()

            ->assertJsonPath(
                'total',
                1
            )

            ->assertJsonPath(
                'data.0.id',
                $otherSession['id']
            );

        /*
         * Cancelled session history
         * must remain accessible.
         */

        $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()

            ->assertJsonPath(
                'events.total',
                2
            )

            ->assertJsonPath(
                'events.data.0.event_type',
                'empty_cancelled'
            );

        $this->assertDatabaseCount(
            'order_sessions',
            2
        );

        $this->assertDatabaseCount(
            'captain_orders',
            0
        );

        $this->assertDatabaseCount(
            'order_session_events',
            3
        );
    }

    public function test_repeated_cancellation_request_creates_only_one_event(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $url =
            "/resto/order-sessions/{$session['id']}/cancel";

        $payload = [
            'expected_event_id' => $session['latest_event_id'],

            'request_key' => (string) Str::uuid(),
        ];

        $this->putJson(
            $url,
            $payload
        )
            ->assertOk()

            ->assertJsonPath(
                'replayed',
                false
            );

        $this->putJson(
            $url,
            $payload
        )
            ->assertOk()

            ->assertJsonPath(
                'replayed',
                true
            );

        $this->assertDatabaseCount(
            'order_sessions',
            1
        );

        $this->assertDatabaseCount(
            'order_session_events',
            2
        );
    }

    public function test_empty_session_cancellation_rejects_stale_version(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        /*
         * Another activity changes
         * the current session version.
         */

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/location",

            $this->transferPayload($session)
        )->assertOk();

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/cancel",

            [
                'expected_event_id' => $session['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'expected_event_id'
            );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'open',

                'current_location_id' => $this->table->id,
            ]
        );

        $this->assertDatabaseCount(
            'order_session_events',
            2
        );
    }

    public function test_closed_session_cannot_be_cancelled(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        OrderSession::query()
            ->whereKey($session['id'])
            ->update([
                'status' => OrderSession::STATUS_CLOSED,

                'closed_by_user_id' => $this->resto->id,

                'closed_at' => now(),
            ]);

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/cancel",

            [
                'expected_event_id' => $session['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'session'
            );

        $this->assertDatabaseCount(
            'order_session_events',
            1
        );
    }

    public function test_kitchen_staff_cannot_cancel_empty_session(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $kitchen = $this->createStaff(
            'KITCHEN-CANCEL-001',
            'kitchen_staff'
        );

        $this->actingAs($kitchen)

            ->withSession([
                'password_hash_web' => $kitchen->getAuthPassword(),
            ])

            ->putJson(
                "/resto/order-sessions/{$session['id']}/cancel",

                [
                    'expected_event_id' => $session['latest_event_id'],

                    'request_key' => (string) Str::uuid(),
                ]
            )
            ->assertForbidden();

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'open',
            ]
        );

        $this->assertDatabaseCount(
            'order_session_events',
            1
        );
    }

    public function test_session_history_includes_open_cancelled_and_closed_sessions(): void
    {
        $open = $this->openSession([
            'guest_name' => 'Tamu Aktif',
        ])
            ->assertCreated()
            ->json('session');

        $cancelled = $this->openSession([
            'guest_name' => 'Tamu Dibatalkan',
        ])
            ->assertCreated()
            ->json('session');

        $closed = $this->openSession([
            'guest_name' => 'Tamu Ditutup',
        ])
            ->assertCreated()
            ->json('session');

        $this->putJson(
            "/resto/order-sessions/{$cancelled['id']}/cancel",
            [
                'expected_event_id' => $cancelled['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )->assertOk();

        /*
         * Simulate a closed session without
         * an empty cancellation event.
         */

        OrderSession::findOrFail(
            $closed['id']
        )->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_by_user_id' => $this->resto->id,

            'closed_at' => now(),
        ]);

        $response = $this->getJson(
            '/resto/order-session-history'
        )
            ->assertOk()
            ->assertJsonPath('total', 3);

        $sessions = collect(
            $response->json('data')
        )->keyBy('id');

        $this->assertSame(
            'open',
            $sessions[$open['id']]['history_status']
        );

        $this->assertSame(
            'cancelled',
            $sessions[$cancelled['id']]['history_status']
        );

        $this->assertTrue(
            $sessions[$cancelled['id']]['is_cancelled']
        );

        $this->assertSame(
            'closed',
            $sessions[$closed['id']]['history_status']
        );

        $this->assertFalse(
            $sessions[$closed['id']]['is_cancelled']
        );

        /*
         * Active session endpoint must remain
         * unchanged.
         */

        $this->getJson(
            '/resto/order-sessions'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $open['id']
            );
    }

    public function test_session_history_can_filter_status(): void
    {
        $open = $this->openSession([
            'guest_name' => 'Tamu Aktif',
        ])
            ->assertCreated()
            ->json('session');

        $cancelled = $this->openSession([
            'guest_name' => 'Tamu Batal',
        ])
            ->assertCreated()
            ->json('session');

        $closed = $this->openSession([
            'guest_name' => 'Tamu Ditutup',
        ])
            ->assertCreated()
            ->json('session');

        $this->putJson(
            "/resto/order-sessions/{$cancelled['id']}/cancel",
            [
                'expected_event_id' => $cancelled['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )->assertOk();

        OrderSession::findOrFail(
            $closed['id']
        )->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_at' => now(),

            'closed_by_user_id' => $this->resto->id,
        ]);

        foreach ([
            'open' => $open['id'],

            'cancelled' => $cancelled['id'],

            'closed' => $closed['id'],
        ] as $status => $id) {
            $this->getJson(
                '/resto/order-session-history?status='
                .$status
            )
                ->assertOk()
                ->assertJsonPath('total', 1)
                ->assertJsonPath('data.0.id', $id)
                ->assertJsonPath(
                    'data.0.history_status',
                    $status
                );
        }
    }

    public function test_session_history_supports_search_and_location_filter(): void
    {
        $first = $this->openSession([
            'guest_name' => 'Budi Santoso',

            'location_id' => $this->room->id,
        ])
            ->assertCreated()
            ->json('session');

        $second = $this->openSession([
            'guest_name' => 'Andi Saputra',

            'location_id' => $this->table->id,
        ])
            ->assertCreated()
            ->json('session');

        /*
         * Search guest name.
         */

        $this->getJson(
            '/resto/order-session-history?q=Budi'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first['id']
            );

        /*
         * Search formatted session number.
         */

        $this->getJson(
            '/resto/order-session-history?'
            .http_build_query([
                'q' => $second['session_number'],
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $second['id']
            );

        /*
         * Filter current location.
         */

        $this->getJson(
            '/resto/order-session-history?location_id='
            .$this->room->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first['id']
            );

        /*
         * Combined filters.
         */

        $this->getJson(
            '/resto/order-session-history?'
            .http_build_query([
                'q' => 'Budi',

                'location_id' => $this->table->id,
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonCount(0, 'data');

        /*
         * Filter opening staff.
         */

        $this->getJson(
            '/resto/order-session-history?opened_by_user_id='
            .$this->resto->id
        )
            ->assertOk()
            ->assertJsonPath('total', 2);
    }

    public function test_session_history_is_paginated(): void
    {
        for ($index = 1; $index <= 21; $index++) {
            $this->openSession([
                'guest_name' => "Tamu Pengujian {$index}",
            ])->assertCreated();
        }

        $this->getJson(
            '/resto/order-session-history?page=1'
        )
            ->assertOk()
            ->assertJsonPath('total', 21)
            ->assertJsonPath('per_page', 20)
            ->assertJsonPath('current_page', 1)
            ->assertJsonPath('last_page', 2)
            ->assertJsonCount(20, 'data');

        $this->getJson(
            '/resto/order-session-history?page=2'
        )
            ->assertOk()
            ->assertJsonPath('total', 21)
            ->assertJsonPath('current_page', 2)
            ->assertJsonCount(1, 'data');
    }

    public function test_session_history_validates_filters_and_restricts_access(): void
    {
        /*
         * Unauthenticated user.
         */

        $this->getJson(
            '/resto/order-session-history'
        )->assertUnauthorized();

        /*
         * Invalid filter values.
         */

        $this->actingAs($this->resto)
            ->getJson(
                '/resto/order-session-history?'
                .http_build_query([
                    'status' => 'invalid',

                    'location_id' => 0,

                    'opened_by_user_id' => 0,

                    'page' => 0,

                    'q' => str_repeat('A', 151),
                ])
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'status',

                'location_id',

                'opened_by_user_id',

                'page',

                'q',
            ]);

        /*
         * Kitchen staff.
         */

        $kitchen = $this->createStaff(
            'KITCHEN-HISTORY',
            'kitchen_staff'
        );

        /*
         * Administrator.
         */

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        foreach ([$kitchen, $admin] as $user) {
            $this->actingAs($user)
                ->withSession([
                    'password_hash_web' => $user->getAuthPassword(),
                ])
                ->getJson(
                    '/resto/order-session-history'
                )
                ->assertForbidden();
        }
    }

    /*
|--------------------------------------------------------------------------
| Captain Order History Test Helper
|--------------------------------------------------------------------------
*/

    private function createHistoryCaptainOrder(
        array $session,
        int $sequence = 1,
        ?User $writer = null
    ): CaptainOrder {
        $writer ??= $this->resto;

        $employee = $writer->employee;

        $location = OrderLocation::findOrFail(
            $session['current_location_id']
        );

        $order = CaptainOrder::create([
            'order_session_id' => $session['id'],

            'co_number' => sprintf(
                'CO-20261210-%04d',
                $sequence
            ),

            'co_date' => '2026-12-10',

            'sequence' => $sequence,

            'request_key' => (string) Str::uuid(),

            'request_hash' => hash(
                'sha256',
                "history-order-{$sequence}"
            ),

            'order_location_id' => $location->id,

            'location_code' => $location->code,

            'location_name' => $location->name,

            'guest_name' => $session['guest_name'],

            'created_by_user_id' => $writer->id,

            'created_by_employee_id' => $employee->id,

            'writer_name' => $employee->name,

            'writer_username' => $writer->username,

            'writer_employee_code' => $employee->employee_code,

            'status' => CaptainOrder::STATUS_SUBMITTED,

            'ordered_at' => '2026-12-10 12:00:00',

            'notes' => 'History test',
        ]);

        /*
         * Create menu category.
         */

        $category = MenuCategory::firstOrCreate(
            ['code' => 'CO-HISTORY-TEST'],
            [
                'name' => 'CO History Test',
                'is_active' => true,
            ]
        );

        /*
         * Create kitchen and resto items.
         */

        $items = [
            [
                'station' => 'KITCHEN',
                'code' => 'HISTORY-FOOD',
                'name' => 'Nasi Goreng',
                'item_type' => 'food',
                'quantity' => 3,
            ],

            [
                'station' => 'RESTO',
                'code' => 'HISTORY-DRINK',
                'name' => 'Es Teh',
                'item_type' => 'beverage',
                'quantity' => 2,
            ],
        ];

        foreach ($items as $index => $item) {
            $station = PreparationStation::firstOrCreate(
                ['code' => $item['station']],
                [
                    'name' => $item['station'],

                    'is_active' => true,
                ]
            );

            $menu = MenuItem::firstOrCreate(
                ['code' => $item['code']],
                [
                    'menu_category_id' => $category->id,

                    'menu_group_id' => null,

                    'preparation_station_id' => $station->id,

                    'name' => $item['name'],

                    'item_type' => $item['item_type'],

                    'is_available' => true,

                    'is_favorite' => false,

                    'is_active' => true,
                ]
            );

            $order->items()->create([
                'line_number' => $index + 1,

                'menu_item_id' => $menu->id,

                'menu_code' => $menu->code,

                'menu_name' => $menu->name,

                'item_type' => $menu->item_type,

                'preparation_station_id' => $station->id,

                'station_code' => $station->code,

                'station_name' => $station->name,

                'quantity' => $item['quantity'],

                'status' => CaptainOrderItem::STATUS_NEW,
            ]);
        }

        return $order;
    }

    public function test_captain_order_history_returns_order_summary(): void
    {
        $session = $this->openSession([
            'guest_name' => 'Pak Budi',
        ])
            ->assertCreated()
            ->json('session');

        $order = $this->createHistoryCaptainOrder(
            $session
        );

        $this->getJson(
            '/resto/captain-order-history'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)

            ->assertJsonPath(
                'data.0.id',
                $order->id
            )

            ->assertJsonPath(
                'data.0.co_number',
                $order->co_number
            )

            ->assertJsonPath(
                'data.0.session_number',
                $session['session_number']
            )

            ->assertJsonPath(
                'data.0.guest_name',
                'Pak Budi'
            )

            ->assertJsonPath(
                'data.0.items_count',
                2
            )

            ->assertJsonPath(
                'data.0.total_quantity',
                5
            )

            ->assertJsonPath(
                'data.0.kitchen_quantity',
                3
            )

            ->assertJsonPath(
                'data.0.resto_quantity',
                2
            )

            ->assertJsonMissingPath(
                'data.0.request_key'
            )

            ->assertJsonMissingPath(
                'data.0.request_hash'
            );

        /*
         * Existing CO detail must remain accessible.
         */

        $this->getJson(
            "/resto/captain-orders/{$order->id}"
        )
            ->assertOk()
            ->assertJsonPath(
                'order.id',
                $order->id
            )
            ->assertJsonPath(
                'order.total_quantity',
                5
            )
            ->assertJsonCount(
                2,
                'order.items'
            );
    }

    public function test_captain_order_history_preserves_guest_and_location_snapshot(): void
    {
        $session = $this->openSession([
            'guest_name' => 'Pak Budi',
        ])
            ->assertCreated()
            ->json('session');

        /*
         * First CO at R6.
         */

        $first = $this->createHistoryCaptainOrder(
            $session,
            1
        );

        /*
         * Transfer session to T6.
         */

        $transferred = $this->putJson(
            "/resto/order-sessions/{$session['id']}/location",
            $this->transferPayload($session)
        )
            ->assertOk()
            ->json('session');

        /*
         * Update guest identity.
         */

        $updated = $this->putJson(
            "/resto/order-sessions/{$session['id']}/guest",
            [
                'guest_name' => 'Pak Budi Santoso',

                'expected_event_id' => $transferred['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )
            ->assertOk()
            ->json('session');

        /*
         * Second CO at T6.
         */

        $second = $this->createHistoryCaptainOrder(
            $updated,
            2
        );

        $response = $this->getJson(
            '/resto/captain-order-history'
        )
            ->assertOk()
            ->assertJsonPath('total', 2);

        $orders = collect(
            $response->json('data')
        )->keyBy('id');

        $this->assertSame(
            'R6',
            $orders[$first->id]['location_code']
        );

        $this->assertSame(
            'Pak Budi',
            $orders[$first->id]['guest_name']
        );

        $this->assertSame(
            'T6',
            $orders[$second->id]['location_code']
        );

        $this->assertSame(
            'Pak Budi Santoso',
            $orders[$second->id]['guest_name']
        );

        /*
         * Historical location filter.
         */

        $this->getJson(
            '/resto/captain-order-history?location_id='
            .$this->room->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first->id
            );
    }

    public function test_captain_order_history_supports_search_and_filters(): void
    {
        $firstSession = $this->openSession([
            'guest_name' => 'Pak Budi',
        ])
            ->assertCreated()
            ->json('session');

        $secondSession = $this->openSession([
            'guest_name' => 'Ibu Rina',

            'location_id' => $this->table->id,
        ])
            ->assertCreated()
            ->json('session');

        $secondWriter = $this->createStaff(
            'RESTO002',
            'resto_staff'
        );

        $first = $this->createHistoryCaptainOrder(
            $firstSession,
            1
        );

        $second = $this->createHistoryCaptainOrder(
            $secondSession,
            2,
            $secondWriter
        );

        /*
         * Search Captain Order number.
         */

        $this->getJson(
            '/resto/captain-order-history?'
            .http_build_query([
                'q' => $first->co_number,
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first->id
            );

        /*
         * Search guest name.
         */

        $this->getJson(
            '/resto/captain-order-history?q=Rina'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $second->id
            );

        /*
         * Search session number.
         */

        $this->getJson(
            '/resto/captain-order-history?'
            .http_build_query([
                'q' => $firstSession['session_number'],
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first->id
            );

        /*
         * Filter writer.
         */

        $this->getJson(
            '/resto/captain-order-history?created_by_user_id='
            .$secondWriter->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $second->id
            );

        /*
         * Filter session.
         */

        $this->getJson(
            '/resto/captain-order-history?session_id='
            .$firstSession['id']
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first->id
            );

        /*
         * Filter order status.
         */

        $this->getJson(
            '/resto/captain-order-history?status=submitted'
        )
            ->assertOk()
            ->assertJsonPath('total', 2);

        /*
         * Combined filters.
         */

        $this->getJson(
            '/resto/captain-order-history?'
            .http_build_query([
                'q' => 'Budi',

                'location_id' => $this->table->id,
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonCount(0, 'data');
    }

    public function test_captain_order_history_is_paginated(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        for (
            $sequence = 1;
            $sequence <= 21;
            $sequence++
        ) {
            $this->createHistoryCaptainOrder(
                $session,
                $sequence
            );
        }

        $this->getJson(
            '/resto/captain-order-history?page=1'
        )
            ->assertOk()
            ->assertJsonPath('total', 21)
            ->assertJsonPath('per_page', 20)
            ->assertJsonPath('current_page', 1)
            ->assertJsonPath('last_page', 2)
            ->assertJsonCount(20, 'data')

            ->assertJsonPath(
                'data.0.co_number',
                'CO-20261210-0021'
            );

        $this->getJson(
            '/resto/captain-order-history?page=2'
        )
            ->assertOk()
            ->assertJsonPath('total', 21)
            ->assertJsonPath('current_page', 2)
            ->assertJsonCount(1, 'data')

            ->assertJsonPath(
                'data.0.co_number',
                'CO-20261210-0001'
            );
    }

    public function test_captain_order_history_validates_filters_and_restricts_access(): void
    {
        /*
         * Unauthenticated user.
         */

        $this->getJson(
            '/resto/captain-order-history'
        )->assertUnauthorized();

        /*
         * Invalid filters.
         */

        $this->actingAs($this->resto)
            ->getJson(
                '/resto/captain-order-history?'
                .http_build_query([
                    'q' => str_repeat('A', 151),

                    'status' => 'invalid',

                    'session_id' => 0,

                    'location_id' => 0,

                    'created_by_user_id' => 0,

                    'page' => 0,
                ])
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'q',

                'status',

                'session_id',

                'location_id',

                'created_by_user_id',

                'page',
            ]);

        $kitchen = $this->createStaff(
            'KITCHEN-CO-HISTORY',
            'kitchen_staff'
        );

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        foreach ([$kitchen, $admin] as $user) {
            $this->actingAs($user)
                ->withSession([
                    'password_hash_web' => $user->getAuthPassword(),
                ])
                ->getJson(
                    '/resto/captain-order-history'
                )
                ->assertForbidden();
        }
    }

    public function test_session_history_filters_inclusive_calendar_dates(): void
    {
        $dates = [
            '2026-12-09 23:59:59',
            '2026-12-10 00:00:00',
            '2026-12-10 23:59:59',
            '2026-12-11 00:00:00',
        ];

        $ids = [];

        foreach ($dates as $date) {
            $session = $this->openSession()
                ->assertCreated()
                ->json('session');

            $storedDate = CarbonImmutable::parse(
                $date,
                'Asia/Jakarta'
            )->setTimezone(
                config('app.timezone')
            )->format('Y-m-d H:i:s');

            OrderSession::whereKey(
                $session['id']
            )->update([
                'opened_at' => $storedDate,
            ]);

            $ids[] = $session['id'];
        }

        $response = $this->getJson(
            '/resto/order-session-history?'
            .http_build_query([
                'period' => 'custom',

                'date_from' => '2026-12-10',

                'date_to' => '2026-12-10',
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 2);

        $this->assertEqualsCanonicalizing(
            [$ids[1], $ids[2]],

            collect(
                $response->json('data')
            )->pluck('id')->all()
        );
    }

    public function test_captain_order_history_filters_co_date(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $dates = [
            '2026-12-09',
            '2026-12-10',
            '2026-12-11',
        ];

        $ids = [];

        foreach ($dates as $index => $date) {
            $sequence = $index + 1;

            $order = $this->createHistoryCaptainOrder(
                $session,
                $sequence
            );

            $order->update([
                'co_date' => $date,

                'co_number' => sprintf(
                    'CO-%s-%04d',
                    str_replace('-', '', $date),
                    $sequence
                ),

                'ordered_at' => $date.' 12:00:00',
            ]);

            $ids[] = $order->id;
        }

        $this->getJson(
            '/resto/captain-order-history?'
            .http_build_query([
                'period' => 'custom',

                'date_from' => '2026-12-10',

                'date_to' => '2026-12-10',
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $ids[1]
            );
    }

    public function test_history_date_range_resolves_quick_periods_in_jakarta(): void
    {
        $this->travelTo(
            Carbon::parse(
                '2026-12-10 12:00:00',
                'Asia/Jakarta'
            )
        );

        try {
            $ranges = [
                'today' => [
                    'from' => '2026-12-10',
                    'to' => '2026-12-10',
                ],

                'yesterday' => [
                    'from' => '2026-12-09',
                    'to' => '2026-12-09',
                ],

                'last_7_days' => [
                    'from' => '2026-12-04',
                    'to' => '2026-12-10',
                ],

                'this_month' => [
                    'from' => '2026-12-01',
                    'to' => '2026-12-31',
                ],
            ];

            foreach ($ranges as $period => $expected) {
                $this->assertSame(
                    $expected,

                    HistoryDateRange::resolve([
                        'period' => $period,
                    ])
                );
            }

            $this->assertNull(
                HistoryDateRange::resolve([
                    'period' => 'all',
                ])
            );

        } finally {
            $this->travelBack();
        }
    }

    public function test_history_endpoints_validate_custom_date_ranges(): void
    {
        $this->actingAs($this->resto);

        $endpoints = [
            '/resto/order-session-history',

            '/resto/captain-order-history',
        ];

        foreach ($endpoints as $endpoint) {
            /*
             * Invalid period.
             */

            $this->getJson(
                $endpoint.'?period=invalid'
            )
                ->assertUnprocessable()
                ->assertJsonValidationErrors([
                    'period',
                ]);

            /*
             * Missing dates.
             */

            $this->getJson(
                $endpoint.'?period=custom'
            )
                ->assertUnprocessable()
                ->assertJsonValidationErrors([
                    'date_from',
                    'date_to',
                ]);

            /*
             * End date before start date.
             */

            $this->getJson(
                $endpoint.'?'.http_build_query([
                    'period' => 'custom',

                    'date_from' => '2026-12-11',

                    'date_to' => '2026-12-10',
                ])
            )
                ->assertUnprocessable()
                ->assertJsonValidationErrors([
                    'date_to',
                ]);

            /*
             * Invalid calendar date.
             */

            $this->getJson(
                $endpoint.'?'.http_build_query([
                    'period' => 'custom',

                    'date_from' => '2026-02-30',

                    'date_to' => '2026-03-01',
                ])
            )
                ->assertUnprocessable()
                ->assertJsonValidationErrors([
                    'date_from',
                ]);
        }
    }

    public function test_history_staff_options_include_inactive_historical_users(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $writer = $this->createStaff(
            'RESTO-HISTORY-WRITER',
            'resto_staff'
        );

        $this->createHistoryCaptainOrder(
            $session,
            1,
            $writer
        );

        /*
         * Deactivate historical writer.
         */

        $writer->update([
            'is_active' => false,
        ]);

        /*
         * Staff without any history.
         */

        $this->createStaff(
            'RESTO-NO-HISTORY',
            'resto_staff'
        );

        /*
         * Kitchen staff without resto history.
         */

        $this->createStaff(
            'KITCHEN-NO-HISTORY',
            'kitchen_staff'
        );

        $this->actingAs($this->resto)
            ->get('/resto/history')
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->component('Resto/Workspace')

                    ->where('section', 'history')

                    ->has(
                        'historyStaff.session_openers',
                        1
                    )

                    ->where(
                        'historyStaff.session_openers.0.id',
                        $this->resto->id
                    )

                    ->where(
                        'historyStaff.session_openers.0.is_active',
                        true
                    )

                    ->has(
                        'historyStaff.co_writers',
                        1
                    )

                    ->where(
                        'historyStaff.co_writers.0.id',
                        $writer->id
                    )

                    ->where(
                        'historyStaff.co_writers.0.is_active',
                        false
                    )
            );
    }

    public function test_history_staff_filters_distinguish_session_opener_and_order_writer(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $writer = $this->createStaff(
            'RESTO-HISTORY-SECOND',
            'resto_staff'
        );

        $first = $this->createHistoryCaptainOrder(
            $session,
            1,
            $this->resto
        );

        $second = $this->createHistoryCaptainOrder(
            $session,
            2,
            $writer
        );

        $writer->update([
            'is_active' => false,
        ]);

        /*
         * Session opener filter.
         */

        $this->getJson(
            '/resto/order-session-history?opened_by_user_id='
            .$this->resto->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $session['id']
            );

        /*
         * The second writer did not open the session.
         */

        $this->getJson(
            '/resto/order-session-history?opened_by_user_id='
            .$writer->id
        )
            ->assertOk()
            ->assertJsonPath('total', 0);

        /*
         * First CO writer.
         */

        $this->getJson(
            '/resto/captain-order-history?created_by_user_id='
            .$this->resto->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $first->id
            );

        /*
         * Historical inactive CO writer.
         */

        $this->getJson(
            '/resto/captain-order-history?created_by_user_id='
            .$writer->id
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $second->id
            );
    }

    public function test_session_history_summary_counts_all_filtered_sessions(): void
    {
        /*
         * Create 21 open sessions.
         */

        for ($index = 1; $index <= 21; $index++) {
            $this->openSession([
                'guest_name' => "Ringkasan Sesi {$index}",
            ])->assertCreated();
        }

        /*
         * Create a cancelled session.
         */

        $cancelled = $this->openSession([
            'guest_name' => 'Ringkasan Sesi Batal',
        ])
            ->assertCreated()
            ->json('session');

        $this->putJson(
            "/resto/order-sessions/{$cancelled['id']}/cancel",
            [
                'expected_event_id' => $cancelled['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )->assertOk();

        /*
         * Simulate a normally closed session.
         */

        $closed = $this->openSession([
            'guest_name' => 'Ringkasan Sesi Ditutup',
        ])
            ->assertCreated()
            ->json('session');

        OrderSession::whereKey(
            $closed['id']
        )->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_at' => now(),

            'closed_by_user_id' => $this->resto->id,
        ]);

        /*
         * Session at another location.
         */

        $this->openSession([
            'guest_name' => 'Ringkasan Sesi Lokasi Lain',

            'location_id' => $this->table->id,
        ])->assertCreated();

        $filters = [
            'q' => 'Ringkasan Sesi',

            'location_id' => $this->room->id,

            'opened_by_user_id' => $this->resto->id,
        ];

        $expectedSummary = [
            'total_sessions' => 23,

            'open_sessions' => 21,

            'cancelled_sessions' => 1,

            'closed_sessions' => 1,
        ];

        /*
         * First page.
         */

        $this->getJson(
            '/resto/order-session-history?'
            .http_build_query([
                ...$filters,
                'page' => 1,
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 23)
            ->assertJsonCount(20, 'data')
            ->assertJsonPath(
                'summary',
                $expectedSummary
            );

        /*
         * Second page.
         * Summary must remain unchanged.
         */

        $this->getJson(
            '/resto/order-session-history?'
            .http_build_query([
                ...$filters,
                'page' => 2,
            ])
        )
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath(
                'summary',
                $expectedSummary
            );

        /*
         * Filter only cancelled sessions.
         */

        $this->getJson(
            '/resto/order-session-history?'
            .http_build_query([
                ...$filters,
                'status' => 'cancelled',
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'summary.total_sessions',
                1
            )
            ->assertJsonPath(
                'summary.open_sessions',
                0
            )
            ->assertJsonPath(
                'summary.cancelled_sessions',
                1
            )
            ->assertJsonPath(
                'summary.closed_sessions',
                0
            );
    }

    public function test_captain_order_history_summary_counts_all_filtered_quantities(): void
    {
        $session = $this->openSession([
            'guest_name' => 'Ringkasan CO Utama',
        ])
            ->assertCreated()
            ->json('session');

        /*
         * Create 21 orders.
         *
         * Each order contains:
         * - Kitchen: 3 qty
         * - Resto: 2 qty
         */

        for ($sequence = 1; $sequence <= 21; $sequence++) {
            $this->createHistoryCaptainOrder(
                $session,
                $sequence
            );
        }

        /*
         * Create an order outside the filter.
         */

        $otherSession = $this->openSession([
            'guest_name' => 'Ringkasan CO Lokasi Lain',

            'location_id' => $this->table->id,
        ])
            ->assertCreated()
            ->json('session');

        $this->createHistoryCaptainOrder(
            $otherSession,
            22
        );

        $filters = [
            'q' => 'Ringkasan CO',

            'status' => 'submitted',

            'period' => 'custom',

            'date_from' => '2026-12-10',

            'date_to' => '2026-12-10',

            'location_id' => $this->room->id,

            'created_by_user_id' => $this->resto->id,
        ];

        $expectedSummary = [
            'total_orders' => 21,

            'total_quantity' => 105,

            'kitchen_quantity' => 63,

            'resto_quantity' => 42,
        ];

        /*
         * First page.
         */

        $this->getJson(
            '/resto/captain-order-history?'
            .http_build_query([
                ...$filters,
                'page' => 1,
            ])
        )
            ->assertOk()
            ->assertJsonPath('total', 21)
            ->assertJsonCount(20, 'data')
            ->assertJsonPath(
                'summary',
                $expectedSummary
            );

        /*
         * Second page.
         */

        $this->getJson(
            '/resto/captain-order-history?'
            .http_build_query([
                ...$filters,
                'page' => 2,
            ])
        )
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath(
                'summary',
                $expectedSummary
            );
    }

    public function test_history_summaries_return_zero_when_no_records_match(): void
    {
        $session = $this->openSession([
            'guest_name' => 'Tamu Ringkasan',
        ])
            ->assertCreated()
            ->json('session');

        $this->createHistoryCaptainOrder(
            $session
        );

        $keyword =
            'NO-MATCH-SUMMARY-XYZ123';

        $this->getJson(
            '/resto/order-session-history?q='
            .$keyword
        )
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath(
                'summary',
                [
                    'total_sessions' => 0,

                    'open_sessions' => 0,

                    'cancelled_sessions' => 0,

                    'closed_sessions' => 0,
                ]
            );

        $this->getJson(
            '/resto/captain-order-history?q='
            .$keyword
        )
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath(
                'summary',
                [
                    'total_orders' => 0,

                    'total_quantity' => 0,

                    'kitchen_quantity' => 0,

                    'resto_quantity' => 0,
                ]
            );
    }

    public function test_close_session_preserves_orders_and_records_history(): void
    {
        $session = $this->openSessionWithCaptainOrder();

        $order = CaptainOrder::query()
            ->where(
                'order_session_id',
                $session['id']
            )
            ->firstOrFail();

        $originalOrder = $order->getAttributes();

        $originalItems = $order->items()
            ->orderBy('id')
            ->get()
            ->map(
                fn ($item) => $item->getAttributes()
            )
            ->all();

        /*
         * Use another Resto staff to ensure that
         * closing staff and opening staff differ.
         */

        $closer = $this->createStaff(
            'RESTOCLOSER',
            'resto_staff'
        );

        $response = $this->actingAs($closer)
            ->putJson(
                "/resto/order-sessions/{$session['id']}/close",

                $this->closeSessionPayload($session)
            );

        $response
            ->assertOk()
            ->assertJsonPath(
                'session.status',
                'closed'
            )
            ->assertJsonPath(
                'session.orders_count',
                1
            )
            ->assertJsonPath(
                'session.ordered_quantity',
                2
            )
            ->assertJsonPath(
                'replayed',
                false
            );

        $closed = OrderSession::findOrFail(
            $session['id']
        );

        $this->assertSame(
            $closer->id,
            (int) $closed->closed_by_user_id
        );

        $this->assertNotNull(
            $closed->closed_at
        );

        $this->assertDatabaseHas(
            'order_session_events',
            [
                'order_session_id' => $session['id'],

                'event_type' => 'closed',

                'actor_user_id' => $closer->id,

                'from_location_id' => $this->room->id,

                'to_location_id' => $this->room->id,
            ]
        );

        /*
         * Verify that the existing order and
         * its items have not been modified.
         */

        $this->assertSame(
            $originalOrder,
            $order->fresh()->getAttributes()
        );

        $this->assertSame(
            $originalItems,
            $order->items()
                ->orderBy('id')
                ->get()
                ->map(
                    fn ($item) => $item->getAttributes()
                )
                ->all()
        );

        /*
         * The closed session must not appear
         * in active sessions.
         */

        $this->getJson('/resto/order-sessions')
            ->assertOk()
            ->assertJsonPath('total', 0);

        /*
         * Normal closure must appear in history.
         */

        $this->getJson(
            '/resto/order-session-history?status=closed'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'data.0.id',
                $session['id']
            )
            ->assertJsonPath(
                'data.0.history_status',
                'closed'
            )
            ->assertJsonPath(
                'data.0.is_cancelled',
                false
            )
            ->assertJsonPath(
                'summary.closed_sessions',
                1
            );

        $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()
            ->assertJsonPath(
                'session.status',
                'closed'
            )
            ->assertJsonPath(
                'events.data.0.event_type',
                'closed'
            );
    }

    public function test_close_session_rejects_empty_session(): void
    {
        $session = $this->openSession()
            ->assertCreated()
            ->json('session');

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            $this->closeSessionPayload($session)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'session',
            ]);

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'open',

                'closed_at' => null,

                'closed_by_user_id' => null,
            ]
        );

        $this->assertDatabaseMissing(
            'order_session_events',
            [
                'order_session_id' => $session['id'],

                'event_type' => 'closed',
            ]
        );
    }

    public function test_close_session_rejects_stale_event_version(): void
    {
        $session = $this->openSessionWithCaptainOrder();

        $payload = $this->closeSessionPayload(
            $session
        );

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/location",
            [
                'location_id' => $this->table->id,

                'expected_event_id' => $session['latest_event_id'],

                'request_key' => (string) Str::uuid(),
            ]
        )->assertOk();

        /*
         * Submit the previously prepared
         * closing request after transfer.
         */

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'expected_event_id',
            ]);

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'open',

                'current_location_id' => $this->table->id,
            ]
        );
    }

    public function test_close_session_rejects_new_orders_after_confirmation(): void
    {
        $session = $this->openSessionWithCaptainOrder();

        $payload = $this->closeSessionPayload(
            $session
        );

        $menu = MenuItem::query()
            ->where('code', 'CLOSE-FOOD001')
            ->firstOrFail();

        /*
         * Another Resto staff adds an order
         * before the session is closed.
         */

        $otherResto = $this->createStaff(
            'RESTOCLOSE002',
            'resto_staff'
        );

        $this->actingAs($otherResto)
            ->postJson(
                "/resto/order-sessions/{$session['id']}/orders",

                $this->closeSessionOrderPayload(
                    $session,
                    $menu,
                    3
                )
            )
            ->assertSuccessful();

        $updated = $this->getJson(
            "/resto/order-sessions/{$session['id']}"
        )
            ->assertOk()
            ->assertJsonPath(
                'session.orders_count',
                2
            )
            ->json('session');

        /*
         * CO submission does not change
         * the session's latest event.
         */

        $this->assertSame(
            $session['latest_event_id'],

            $updated['latest_event_id']
        );

        /*
         * Closing must reject the old CO count.
         */

        $this->actingAs($this->resto)
            ->putJson(
                "/resto/order-sessions/{$session['id']}/close",

                $payload
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'expected_orders_count',
            ]);

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'open',
            ]
        );

        /*
         * After reviewing the updated session,
         * closing is allowed.
         */

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            $this->closeSessionPayload($updated)
        )
            ->assertOk()
            ->assertJsonPath(
                'session.status',
                'closed'
            )
            ->assertJsonPath(
                'session.orders_count',
                2
            )
            ->assertJsonPath(
                'session.ordered_quantity',
                5
            );
    }

    public function test_close_session_is_idempotent_and_rejects_conflicting_requests(): void
    {
        $session = $this->openSessionWithCaptainOrder();

        $payload = $this->closeSessionPayload(
            $session
        );

        $first = $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            $payload
        )
            ->assertOk()
            ->assertJsonPath(
                'replayed',
                false
            )
            ->json('session');

        /*
         * Retry with the exact same payload.
         */

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            $payload
        )
            ->assertOk()
            ->assertJsonPath(
                'replayed',
                true
            )
            ->assertJsonPath(
                'session.latest_event_id',
                $first['latest_event_id']
            )
            ->assertJsonPath(
                'session.closed_at',
                $first['closed_at']
            );

        /*
         * Same key, different payload.
         */

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            array_replace($payload, [
                'expected_orders_count' => 2,
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'request_key',
            ]);

        /*
         * A new request must not close
         * an already closed session.
         */

        $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            $this->closeSessionPayload($first)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'session',
            ]);

        $closed = OrderSession::findOrFail(
            $session['id']
        );

        $this->assertSame(
            1,
            $closed->events()
                ->where('event_type', 'closed')
                ->count()
        );
    }

    public function test_close_session_prevents_new_captain_orders(): void
    {
        $session = $this->openSessionWithCaptainOrder();

        $closed = $this->putJson(
            "/resto/order-sessions/{$session['id']}/close",

            $this->closeSessionPayload($session)
        )
            ->assertOk()
            ->json('session');

        $menu = MenuItem::query()
            ->where('code', 'CLOSE-FOOD001')
            ->firstOrFail();

        $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",

            $this->closeSessionOrderPayload(
                $closed,
                $menu,
                3
            )
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'session',
            ]);

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'closed',
            ]
        );
    }

    public function test_close_session_forbids_kitchen_staff(): void
    {
        $session = $this->openSessionWithCaptainOrder();

        $kitchen = $this->createStaff(
            'KITCHENCLOSE001',
            'kitchen_staff'
        );

        $this->actingAs($kitchen)
            ->putJson(
                "/resto/order-sessions/{$session['id']}/close",

                $this->closeSessionPayload($session)
            )
            ->assertForbidden();

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'open',
            ]
        );

        $this->assertDatabaseMissing(
            'order_session_events',
            [
                'order_session_id' => $session['id'],

                'event_type' => 'closed',
            ]
        );
    }
}
