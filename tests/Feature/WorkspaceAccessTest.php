<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WorkspaceAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }

    private function createStaff(string $role): User
    {
        $employee = Employee::create([
            'employee_code' => fake()->unique()->numerify('EMP######'),
            'name' => 'Test Employee',
            'is_active' => true,
        ]);

        return User::factory()->create([
            'role' => $role,
            'employee_id' => $employee->id,
            'is_active' => true,
        ]);
    }

    public function test_resto_staff_can_login(): void
    {
        $user = $this->createStaff(
            WorkspaceAccess::RESTO
        );

        $this->post('/login', [
            'username' => $user->username,
            'password' => 'test-password-only',
        ])->assertRedirect('/dashboard');

        $this->assertAuthenticatedAs($user);
    }

    public function test_resto_gets_its_own_dashboard(): void
    {
        $user = $this->createStaff(
            WorkspaceAccess::RESTO
        );

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Resto/Workspace', false)
                ->where('section', 'home')
            );
    }

    public function test_resto_can_access_resto_routes(): void
    {
        $user = $this->createStaff(
            WorkspaceAccess::RESTO
        );

        $this->actingAs($user)
            ->get('/resto/orders')
            ->assertOk();

        $this->get('/resto/history')
            ->assertOk();

        $this->get('/resto/profile')
            ->assertOk();
    }

    public function test_resto_cannot_access_other_roles(): void
    {
        $user = $this->createStaff(
            WorkspaceAccess::RESTO
        );

        $this->actingAs($user)
            ->get('/admin/foundation')
            ->assertForbidden();

        $this->get('/kitchen/display')
            ->assertForbidden();
    }

    public function test_kitchen_has_its_own_access(): void
    {
        $user = $this->createStaff(
            WorkspaceAccess::KITCHEN
        );

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk();

        $this->get('/kitchen/display')
            ->assertOk();

        $this->get('/resto/orders')
            ->assertForbidden();

        $this->get('/admin/foundation')
            ->assertForbidden();
    }

    public function test_admin_has_administrative_access(): void
    {
        $user = User::factory()->create([
            'role' => WorkspaceAccess::ADMIN,
            'is_active' => true,
        ]);

        $this->actingAs($user)
            ->get('/admin/foundation')
            ->assertOk();

        $this->get('/resto/orders')
            ->assertForbidden();

        $this->get('/kitchen/display')
            ->assertForbidden();
    }

    public function test_resto_without_employee_cannot_login(): void
    {
        $user = User::factory()->create([
            'role' => WorkspaceAccess::RESTO,
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->post('/login', [
            'username' => $user->username,
            'password' => 'test-password-only',
        ])->assertSessionHasErrors('username');

        $this->assertGuest();
    }

    public function test_inactive_resto_employee_loses_access(): void
    {
        $user = $this->createStaff(
            WorkspaceAccess::RESTO
        );

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk();

        $user->employee()->update([
            'is_active' => false,
        ]);

        $this->get('/dashboard')
            ->assertRedirect('/login');

        $this->assertGuest();
    }

    public function test_guest_cannot_open_resto_workspace(): void
    {
        $this->get('/resto/orders')
            ->assertRedirect('/login');
    }

    public function test_resto_can_logout(): void
    {
        $user = $this->createStaff(
            WorkspaceAccess::RESTO
        );

        $this->actingAs($user)
            ->post('/logout')
            ->assertRedirect('/login');

        $this->assertGuest();
    }
}
