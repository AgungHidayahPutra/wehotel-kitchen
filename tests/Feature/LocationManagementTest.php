<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\LocationCategory;
use App\Models\OrderLocation;
use App\Models\User;
use Database\Seeders\LocationCategorySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LocationManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);
    }

    private function staff(string $role): User
    {
        $employee = Employee::create([
            'employee_code' => fake()
                ->unique()
                ->numerify('EMP######'),

            'name' => 'Test Employee',

            'is_active' => true,
        ]);

        return User::factory()->create([
            'role' => $role,
            'employee_id' => $employee->id,
            'is_active' => true,
        ]);
    }

    private function category(
        bool $active = true
    ): LocationCategory {
        return LocationCategory::create([
            'code' => 'TABLE',
            'name' => 'Table',
            'is_active' => $active,
        ]);
    }

    public function test_admin_can_open_location_pages(): void
    {
        $this->actingAs($this->admin())
            ->get('/admin/locations')
            ->assertOk();

        $this->get('/admin/location-categories')
            ->assertOk();
    }

    public function test_admin_can_create_category(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/location-categories', [
                'code' => 'room',
                'name' => 'Room',
                'is_active' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas(
            'location_categories',
            [
                'code' => 'ROOM',
                'name' => 'Room',
                'is_active' => true,
            ]
        );
    }

    public function test_admin_can_create_location(): void
    {
        $category = $this->category();

        $this->actingAs($this->admin())
            ->post('/admin/locations', [
                'location_category_id' => $category->id,
                'code' => 't6',
                'name' => 'Table 6',
                'is_active' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas(
            'order_locations',
            [
                'location_category_id' => $category->id,
                'code' => 'T6',
                'name' => 'Table 6',
            ]
        );
    }

    public function test_duplicate_location_code_is_rejected(): void
    {
        $category = $this->category();

        OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'T6',
            'name' => 'Table 6',
            'is_active' => true,
        ]);

        $this->actingAs($this->admin())
            ->post('/admin/locations', [
                'location_category_id' => $category->id,
                'code' => 't6',
                'name' => 'Duplicate',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('code');

        $this->assertDatabaseCount(
            'order_locations',
            1
        );
    }

    public function test_admin_can_update_location(): void
    {
        $category = $this->category();

        $location = OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'T6',
            'name' => 'Table 6',
            'is_active' => true,
        ]);

        $this->actingAs($this->admin())
            ->put("/admin/locations/{$location->id}", [
                'location_category_id' => $category->id,
                'code' => 'T6',
                'name' => 'Table 6 VIP',
                'is_active' => false,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas(
            'order_locations',
            [
                'id' => $location->id,
                'name' => 'Table 6 VIP',
                'is_active' => false,
            ]
        );
    }

    public function test_active_location_requires_active_category(): void
    {
        $category = $this->category(false);

        $this->actingAs($this->admin())
            ->post('/admin/locations', [
                'location_category_id' => $category->id,
                'code' => 'T6',
                'name' => 'Table 6',
                'is_active' => true,
            ])
            ->assertSessionHasErrors(
                'location_category_id'
            );

        $this->assertDatabaseCount(
            'order_locations',
            0
        );
    }

    public function test_category_with_active_locations_cannot_be_disabled(): void
    {
        $category = $this->category();

        OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'T6',
            'name' => 'Table 6',
            'is_active' => true,
        ]);

        $this->actingAs($this->admin())
            ->put(
                "/admin/location-categories/{$category->id}",
                [
                    'code' => 'TABLE',
                    'name' => 'Table',
                    'is_active' => false,
                ]
            )
            ->assertSessionHasErrors('is_active');

        $this->assertTrue(
            $category->fresh()->is_active
        );
    }

    public function test_resto_only_receives_active_locations(): void
    {
        $category = $this->category();

        OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'T6',
            'name' => 'Table 6',
            'is_active' => true,
        ]);

        OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'T7',
            'name' => 'Table 7',
            'is_active' => false,
        ]);

        $user = $this->staff('resto_staff');

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Resto/Workspace',
                        false
                    )
                    ->has('locations', 1)
                    ->where(
                        'locations.0.code',
                        'T6'
                    )
            );
    }

    public function test_resto_cannot_manage_locations(): void
    {
        $this->actingAs(
            $this->staff('resto_staff')
        );

        $this->get('/admin/locations')
            ->assertForbidden();

        $this->post('/admin/locations', [])
            ->assertForbidden();

        $this->get('/admin/location-categories')
            ->assertForbidden();

        $this->post('/admin/location-categories', [])
            ->assertForbidden();
    }

    public function test_kitchen_cannot_manage_locations(): void
    {
        $this->actingAs(
            $this->staff('kitchen_staff')
        );

        $this->get('/admin/locations')
            ->assertForbidden();

        $this->post('/admin/locations', [])
            ->assertForbidden();

        $this->get('/admin/location-categories')
            ->assertForbidden();
    }

    public function test_admin_can_filter_locations(): void
    {
        $category = $this->category();

        OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'T6',
            'name' => 'Table 6',
            'is_active' => true,
        ]);

        OrderLocation::create([
            'location_category_id' => $category->id,
            'code' => 'T7',
            'name' => 'Table 7',
            'is_active' => false,
        ]);

        $this->actingAs($this->admin())
            ->get('/admin/locations?status=active&q=T6')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/MasterData/Locations',
                        false
                    )
                    ->where('records.total', 1)
                    ->where(
                        'records.data.0.code',
                        'T6'
                    )
            );
    }

    public function test_category_seeder_is_idempotent(): void
    {
        $this->seed(
            LocationCategorySeeder::class
        );

        $this->seed(
            LocationCategorySeeder::class
        );

        $this->assertDatabaseCount(
            'location_categories',
            4
        );
    }
}
