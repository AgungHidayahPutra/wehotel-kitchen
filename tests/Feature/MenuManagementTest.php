<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\MenuCategory;
use App\Models\MenuGroup;
use App\Models\MenuItem;
use App\Models\PreparationStation;
use App\Models\User;
use Database\Seeders\PreparationStationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MenuManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->seed(
            PreparationStationSeeder::class
        );
    }

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);
    }

    private function category(
        string $code = 'MAIN',
        bool $active = true
    ): MenuCategory {
        return MenuCategory::create([
            'code' => $code,
            'name' => $code,
            'is_active' => $active,
        ]);
    }

    private function station(
        string $code = 'KITCHEN'
    ): PreparationStation {
        return PreparationStation::query()
            ->where('code', $code)
            ->firstOrFail();
    }

    private function payload(
        MenuCategory $category,
        array $overrides = []
    ): array {
        return array_replace([
            'code' => 'FD001',
            'name' => 'Nasi Goreng Seafood',
            'menu_category_id' => $category->id,
            'menu_group_id' => null,

            'preparation_station_id' => $this->station()->id,

            'item_type' => 'food',
            'is_available' => true,
            'is_favorite' => false,
            'is_active' => true,
            'aliases' => 'Nasgor, Nasgor Seafood',
        ], $overrides);
    }

    public function test_admin_can_open_all_menu_pages(): void
    {
        $this->actingAs($this->admin());

        foreach ([
            'items',
            'categories',
            'groups',
            'stations',
        ] as $kind) {
            $this->get("/admin/menu-master/{$kind}")
                ->assertOk();
        }
    }

    public function test_admin_can_create_category(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/menu-master/categories', [
                'code' => 'main',
                'name' => 'Main Course',
                'is_active' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas(
            'menu_categories',
            [
                'code' => 'MAIN',
                'name' => 'Main Course',
            ]
        );
    }

    public function test_admin_can_create_group(): void
    {
        $category = $this->category();

        $this->actingAs($this->admin())
            ->post('/admin/menu-master/groups', [
                'code' => 'NASGOR',
                'name' => 'Nasi Goreng',
                'menu_category_id' => $category->id,
                'is_active' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas(
            'menu_groups',
            [
                'code' => 'NASGOR',
                'menu_category_id' => $category->id,
            ]
        );
    }

    public function test_admin_can_create_menu_with_aliases(): void
    {
        $category = $this->category();

        $this->actingAs($this->admin())
            ->post(
                '/admin/menu-master/items',
                $this->payload($category)
            )
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $menu = MenuItem::firstOrFail();

        $this->assertSame('FD001', $menu->code);

        $this->assertDatabaseHas(
            'menu_aliases',
            [
                'menu_item_id' => $menu->id,
                'alias' => 'Nasgor',
            ]
        );

        $this->assertDatabaseCount(
            'menu_aliases',
            2
        );
    }

    public function test_duplicate_menu_code_is_rejected(): void
    {
        $category = $this->category();

        $this->actingAs($this->admin());

        $this->post(
            '/admin/menu-master/items',
            $this->payload($category)
        )->assertSessionHasNoErrors();

        $this->post(
            '/admin/menu-master/items',
            $this->payload($category, [
                'code' => 'fd001',
            ])
        )->assertSessionHasErrors('code');

        $this->assertDatabaseCount(
            'menu_items',
            1
        );
    }

    public function test_menu_group_must_match_category(): void
    {
        $main = $this->category('MAIN');
        $drink = $this->category('DRINK');

        $group = MenuGroup::create([
            'menu_category_id' => $drink->id,
            'code' => 'JUICE',
            'name' => 'Juice',
            'is_active' => true,
        ]);

        $this->actingAs($this->admin())
            ->post(
                '/admin/menu-master/items',
                $this->payload($main, [
                    'menu_group_id' => $group->id,
                ])
            )
            ->assertSessionHasErrors(
                'menu_group_id'
            );

        $this->assertDatabaseCount(
            'menu_items',
            0
        );
    }

    public function test_active_menu_requires_active_category(): void
    {
        $category = $this->category(
            'MAIN',
            false
        );

        $this->actingAs($this->admin())
            ->post(
                '/admin/menu-master/items',
                $this->payload($category)
            )
            ->assertSessionHasErrors(
                'menu_category_id'
            );
    }

    public function test_active_menu_requires_active_station(): void
    {
        $category = $this->category();

        $this->station()->update([
            'is_active' => false,
        ]);

        $this->actingAs($this->admin())
            ->post(
                '/admin/menu-master/items',
                $this->payload($category)
            )
            ->assertSessionHasErrors(
                'preparation_station_id'
            );
    }

    public function test_category_with_active_menu_cannot_be_disabled(): void
    {
        $category = $this->category();

        $this->actingAs($this->admin());

        $this->post(
            '/admin/menu-master/items',
            $this->payload($category)
        )->assertSessionHasNoErrors();

        $this->put(
            "/admin/menu-master/categories/{$category->id}",
            [
                'code' => $category->code,
                'name' => $category->name,
                'is_active' => false,
            ]
        )->assertSessionHasErrors('is_active');

        $this->assertTrue(
            $category->fresh()->is_active
        );
    }

    public function test_admin_can_update_menu_availability_and_aliases(): void
    {
        $category = $this->category();

        $this->actingAs($this->admin());

        $this->post(
            '/admin/menu-master/items',
            $this->payload($category)
        )->assertSessionHasNoErrors();

        $menu = MenuItem::firstOrFail();

        $this->put(
            "/admin/menu-master/items/{$menu->id}",
            $this->payload($category, [
                'is_available' => false,
                'is_favorite' => true,
                'aliases' => "Nasgor Spesial\nNASGOR SPESIAL",
            ])
        )->assertSessionHasNoErrors();

        $this->assertDatabaseHas(
            'menu_items',
            [
                'id' => $menu->id,
                'is_available' => false,
                'is_favorite' => true,
            ]
        );

        $this->assertDatabaseCount(
            'menu_aliases',
            1
        );

        $this->assertDatabaseMissing(
            'menu_aliases',
            [
                'menu_item_id' => $menu->id,
                'alias' => 'Nasgor Seafood',
            ]
        );
    }

    public function test_admin_can_search_menu_by_alias(): void
    {
        $category = $this->category();

        $this->actingAs($this->admin());

        $this->post(
            '/admin/menu-master/items',
            $this->payload($category)
        )->assertSessionHasNoErrors();

        $this->get('/admin/menu-master/items?q=Nasgor')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/MasterData/Menus',
                        false
                    )
                    ->where('records.total', 1)
                    ->where(
                        'records.data.0.code',
                        'FD001'
                    )
            );
    }

    public function test_station_code_cannot_be_changed(): void
    {
        $station = $this->station();

        $this->actingAs($this->admin())
            ->put(
                "/admin/menu-master/stations/{$station->id}",
                [
                    'code' => 'OTHER',
                    'name' => 'Kitchen Utama',
                    'is_active' => true,
                ]
            )
            ->assertSessionHasNoErrors();

        $this->assertSame(
            'KITCHEN',
            $station->fresh()->code
        );
    }

    public function test_admin_cannot_create_unsupported_station(): void
    {
        $this->actingAs($this->admin())
            ->post('/admin/menu-master/stations', [
                'code' => 'OTHER',
                'name' => 'Other Station',
                'is_active' => true,
            ])
            ->assertForbidden();

        $this->assertDatabaseCount(
            'preparation_stations',
            2
        );
    }

    public function test_staff_cannot_manage_menu(): void
    {
        foreach ([
            'resto_staff',
            'kitchen_staff',
        ] as $role) {
            $employee = Employee::create([
                'employee_code' => strtoupper($role),
                'name' => 'Test Employee',
                'is_active' => true,
            ]);

            $user = User::factory()->create([
                'role' => $role,
                'employee_id' => $employee->id,
                'is_active' => true,
            ]);

            $this->actingAs($user);

            $this->get('/admin/menu-master/items')
                ->assertForbidden();

            $this->post('/admin/menu-master/items', [])
                ->assertForbidden();

            $this->put('/admin/menu-master/items/1', [])
                ->assertForbidden();
        }
    }
}
