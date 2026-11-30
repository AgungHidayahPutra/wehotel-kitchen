<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class KitchenAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }

    public function test_guest_is_redirected(): void
    {
        $this->get('/dashboard')
            ->assertRedirect('/login');
    }

    public function test_admin_can_login_and_access_admin(): void
    {
        $user = User::factory()->create([
            'username' => 'admin.test',
        ]);

        $this->post('/login', [
            'username' => 'admin.test',
            'password' => 'test-password-only',
        ])->assertRedirect('/dashboard');

        $this->assertAuthenticatedAs($user);

        $this->get('/admin/foundation')
            ->assertOk();

        $this->post('/logout')
            ->assertRedirect('/login');

        $this->assertGuest();
    }

    public function test_staff_cannot_access_admin(): void
    {
        $employee = Employee::create([
            'employee_code' => 'EMP001',
            'name' => 'Test Staff',
        ]);

        $user = User::factory()->create([
            'role' => 'kitchen_staff',
            'employee_id' => $employee->id,
        ]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk();

        $this->get('/admin/foundation')
            ->assertForbidden();
    }

    public function test_inactive_user_cannot_login(): void
    {
        $user = User::factory()->create([
            'is_active' => false,
        ]);

        $this->post('/login', [
            'username' => $user->username,
            'password' => 'test-password-only',
        ])->assertSessionHasErrors('username');

        $this->assertGuest();
    }

    public function test_inactive_employee_is_logged_out(): void
    {
        $employee = Employee::create([
            'employee_code' => 'EMP002',
            'name' => 'Inactive',
            'is_active' => false,
        ]);

        $user = User::factory()->create([
            'role' => 'kitchen_staff',
            'employee_id' => $employee->id,
        ]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertRedirect('/login');

        $this->assertGuest();
    }

    public function test_invalid_password_is_rejected(): void
    {
        $user = User::factory()->create();

        $this->post('/login', [
            'username' => $user->username,
            'password' => 'wrong',
        ])->assertSessionHasErrors('username');

        $this->assertGuest();
    }

    public function test_login_attempts_are_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->post('/login', [
                'username' => 'unknown',
                'password' => 'wrong',
            ])->assertSessionHasErrors('username');
        }

        $this->post('/login', [
            'username' => 'unknown',
            'password' => 'wrong',
        ])->assertStatus(429);
    }
}
