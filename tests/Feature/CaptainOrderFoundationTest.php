<?php

namespace Tests\Feature;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\Employee;
use App\Models\LocationCategory;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\OrderLocation;
use App\Models\OrderSession;
use App\Models\PreparationStation;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CaptainOrderFoundationTest extends TestCase
{
    use RefreshDatabase;

    private User $resto;

    private Employee $employee;

    private OrderLocation $location;

    private PreparationStation $kitchenStation;

    private PreparationStation $restoStation;

    private MenuItem $food;

    private MenuItem $beverage;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->employee = Employee::create([
            'employee_code' => 'EMP-CO001',
            'name' => 'Rudi',
            'is_active' => true,
        ]);

        $this->resto = User::factory()->create([
            'name' => 'Rudi',
            'username' => 'resto_co_test',
            'role' => 'resto_staff',
            'employee_id' => $this->employee->id,
            'is_active' => true,
        ]);

        $category = LocationCategory::create([
            'code' => 'ROOM-TEST',
            'name' => 'Room Test',
            'is_active' => true,
        ]);

        $this->location = OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'R6-TEST',
            'name' => 'Room 6',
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

        $menuCategory = MenuCategory::create([
            'code' => 'MENU-TEST',
            'name' => 'Menu Test',
            'is_active' => true,
        ]);

        $this->food = MenuItem::create([
            'menu_category_id' => $menuCategory->id,

            'menu_group_id' => null,

            'preparation_station_id' => $this->kitchenStation->id,

            'code' => 'FOOD-TEST001',

            'name' => 'Nasi Goreng',

            'item_type' => 'food',

            'is_available' => true,

            'is_favorite' => false,

            'is_active' => true,
        ]);

        $this->beverage = MenuItem::create([
            'menu_category_id' => $menuCategory->id,

            'menu_group_id' => null,

            'preparation_station_id' => $this->restoStation->id,

            'code' => 'DRINK-TEST001',

            'name' => 'Es Teh',

            'item_type' => 'beverage',

            'is_available' => true,

            'is_favorite' => false,

            'is_active' => true,
        ]);
    }

    private function createSession(
        array $overrides = []
    ): OrderSession {
        return OrderSession::create(
            array_replace([
                'current_location_id' => $this->location->id,

                'guest_name' => 'Pak Budi',

                'status' => OrderSession::STATUS_OPEN,

                'opened_by_user_id' => $this->resto->id,

                'opened_at' => '2026-12-06 12:00:00',
            ], $overrides)
        );
    }

    private function createOrder(
        OrderSession $session,
        int $sequence = 1,
        array $overrides = []
    ): CaptainOrder {
        return CaptainOrder::create(
            array_replace([
                'order_session_id' => $session->id,

                'co_number' => sprintf(
                    'CO-20261206-%04d',
                    $sequence
                ),

                'co_date' => '2026-12-06',

                'sequence' => $sequence,

                'request_key' => (string) Str::uuid(),

                'request_hash' => hash(
                    'sha256',
                    "test-order-{$sequence}"
                ),

                'order_location_id' => $this->location->id,

                'location_code' => $this->location->code,

                'location_name' => $this->location->name,

                'guest_name' => $session->guest_name,

                'created_by_user_id' => $this->resto->id,

                'created_by_employee_id' => $this->employee->id,

                'writer_name' => $this->employee->name,

                'writer_username' => $this->resto->username,

                'writer_employee_code' => $this->employee->employee_code,

                'status' => CaptainOrder::STATUS_SUBMITTED,

                'notes' => null,

                'ordered_at' => '2026-12-06 12:30:00',
            ], $overrides)
        );
    }

    private function createItem(
        CaptainOrder $order,
        MenuItem $menu,
        int $lineNumber,
        int $quantity,
        ?string $notes = null
    ): CaptainOrderItem {
        $station = PreparationStation::findOrFail(
            $menu->preparation_station_id
        );

        return $order->items()->create([
            'line_number' => $lineNumber,

            'menu_item_id' => $menu->id,

            'menu_code' => $menu->code,

            'menu_name' => $menu->name,

            'item_type' => $menu->item_type,

            'preparation_station_id' => $station->id,

            'station_code' => $station->code,

            'station_name' => $station->name,

            'quantity' => $quantity,

            'notes' => $notes,

            'status' => CaptainOrderItem::STATUS_NEW,
        ]);
    }

    public function test_multiple_sessions_can_share_one_location(): void
    {
        $first = $this->createSession([
            'guest_name' => 'Pak Budi',
        ]);

        $second = $this->createSession([
            'guest_name' => 'Pak Andi',
        ]);

        $this->assertNotSame(
            $first->id,
            $second->id
        );

        $this->assertEquals(
            $first->current_location_id,
            $second->current_location_id
        );

        $this->assertTrue($first->isOpen());

        $this->assertTrue($second->isOpen());

        $this->assertDatabaseCount(
            'order_sessions',
            2
        );
    }

    public function test_one_session_can_have_multiple_captain_orders(): void
    {
        $session = $this->createSession();

        $first = $this->createOrder(
            $session,
            1
        );

        $second = $this->createOrder(
            $session,
            2
        );

        $third = $this->createOrder(
            $session,
            3
        );

        $this->assertCount(
            3,
            $session->orders
        );

        $this->assertEquals(
            $session->id,
            $first->session->id
        );

        $this->assertEquals(
            $session->id,
            $second->session->id
        );

        $this->assertEquals(
            $session->id,
            $third->session->id
        );

        $this->assertDatabaseCount(
            'captain_orders',
            3
        );
    }

    public function test_order_items_are_separated_by_preparation_station(): void
    {
        $session = $this->createSession();

        $order = $this->createOrder(
            $session
        );

        $food = $this->createItem(
            $order,
            $this->food,
            1,
            2,
            'Tidak pedas'
        );

        $drink = $this->createItem(
            $order,
            $this->beverage,
            2,
            3
        );

        $this->assertTrue(
            $food->isKitchenItem()
        );

        $this->assertTrue(
            $drink->isRestoItem()
        );

        $this->assertEquals(
            5,
            $order->items()->sum('quantity')
        );

        $this->assertEquals(
            2,
            $order->kitchenItems()->sum('quantity')
        );

        $this->assertEquals(
            3,
            $order->restoItems()->sum('quantity')
        );

        $this->assertDatabaseCount(
            'captain_order_items',
            2
        );

        $this->assertSame(
            'Tidak pedas',
            $food->notes
        );
    }

    public function test_order_preserves_snapshots_after_master_data_changes(): void
    {
        $session = $this->createSession();

        $order = $this->createOrder(
            $session
        );

        $item = $this->createItem(
            $order,
            $this->food,
            1,
            2
        );

        $this->food->update([
            'name' => 'Nasi Goreng Spesial',

            'preparation_station_id' => $this->restoStation->id,
        ]);

        $this->location->update([
            'name' => 'Room 6 Baru',
        ]);

        $this->employee->update([
            'name' => 'Rudi Hartono',
        ]);

        $this->assertSame(
            'Nasi Goreng',
            $item->fresh()->menu_name
        );

        $this->assertSame(
            'KITCHEN',
            $item->fresh()->station_code
        );

        $this->assertSame(
            'Room 6',
            $order->fresh()->location_name
        );

        $this->assertSame(
            'Rudi',
            $order->fresh()->writer_name
        );

        $this->assertCount(
            1,
            $order->kitchenItems
        );
    }

    public function test_captain_order_number_must_be_unique(): void
    {
        $session = $this->createSession();

        $first = $this->createOrder(
            $session,
            1
        );

        $this->expectException(
            QueryException::class
        );

        $this->createOrder(
            $session,
            2,
            [
                'co_number' => $first->co_number,
            ]
        );
    }

    public function test_request_key_must_be_unique(): void
    {
        $session = $this->createSession();

        $first = $this->createOrder(
            $session,
            1
        );

        $this->expectException(
            QueryException::class
        );

        $this->createOrder(
            $session,
            2,
            [
                'request_key' => $first->request_key,
            ]
        );
    }

    public function test_daily_sequence_must_be_unique(): void
    {
        $session = $this->createSession();

        $this->createOrder(
            $session,
            1
        );

        $this->expectException(
            QueryException::class
        );

        $this->createOrder(
            $session,
            1,
            [
                'co_number' => 'CO-TEST-DUPLICATE',
            ]
        );
    }

    public function test_daily_counter_can_restart_on_a_new_date(): void
    {
        DB::table(
            'captain_order_counters'
        )->insert([
            [
                'co_date' => '2026-12-06',
                'last_number' => 58,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'co_date' => '2026-12-07',
                'last_number' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);

        $session = $this->createSession();

        $this->createOrder(
            $session,
            1
        );

        $this->createOrder(
            $session,
            1,
            [
                'co_date' => '2026-12-07',

                'co_number' => 'CO-20261207-0001',

                'ordered_at' => '2026-12-07 00:30:00',
            ]
        );

        $this->assertDatabaseCount(
            'captain_order_counters',
            2
        );

        $this->assertDatabaseHas(
            'captain_order_counters',
            [
                'co_date' => '2026-12-06',
                'last_number' => 58,
            ]
        );

        $this->assertDatabaseHas(
            'captain_order_counters',
            [
                'co_date' => '2026-12-07',
                'last_number' => 1,
            ]
        );

        $this->assertDatabaseCount(
            'captain_orders',
            2
        );
    }
}
