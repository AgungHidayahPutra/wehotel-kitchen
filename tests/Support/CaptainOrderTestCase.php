<?php

namespace Tests\Support;

use App\Models\Department;
use App\Models\Employee;
use App\Models\LocationCategory;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\OrderLocation;
use App\Models\PreparationStation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

abstract class CaptainOrderTestCase extends TestCase
{
    use RefreshDatabase;

    protected User $resto;

    protected OrderLocation $room;

    protected OrderLocation $table;

    protected MenuCategory $menuCategory;

    protected PreparationStation $kitchenStation;

    protected PreparationStation $restoStation;

    protected MenuItem $food;

    protected MenuItem $drink;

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

    protected function createStaff(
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

    protected function authenticate(
        User $user
    ): void {
        $this->actingAs($user)
            ->withSession([
                'password_hash_web' => $user->getAuthPassword(),
            ]);
    }

    protected function openSession(): array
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

    protected function payload(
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

    protected function submit(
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

    protected function transfer(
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
}
