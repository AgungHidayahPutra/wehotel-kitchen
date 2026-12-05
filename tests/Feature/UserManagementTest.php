<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UserManagementTest extends TestCase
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

    private function employee(
        bool $active = true
    ): Employee {
        return Employee::create([
            'employee_code' => fake()
                ->unique()
                ->numerify('EMP######'),

            'name' => 'Test Employee',

            'is_active' => $active,
        ]);
    }

    private function staff(
        string $role = 'kitchen_staff'
    ): User {
        return User::factory()->create([
            'role' => $role,

            'employee_id' => $this->employee()->id,

            'is_active' => true,
        ]);
    }

    private function payload(
        array $overrides = []
    ): array {
        return array_replace([
            'name' => 'Andi',
            'username' => 'kitchen_andi',
            'email' => 'andi@example.com',
            'role' => 'kitchen_staff',
            'employee_id' => null,
            'is_active' => true,
            'password' => 'Example-Test-Password123!',
            'password_confirmation' => 'Example-Test-Password123!',
        ], $overrides);
    }

    private function updatePayload(
        User $user,
        array $overrides = []
    ): array {
        return array_replace([
            'name' => $user->name,
            'username' => $user->username,
            'email' => $user->email,
            'role' => $user->role,
            'employee_id' => $user->employee_id,
            'is_active' => $user->is_active,
        ], $overrides);
    }

    public function test_admin_can_open_user_management(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->get('/admin/users')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/Users/Index',
                        false
                    )
                    ->where(
                        'currentUserId',
                        $admin->id
                    )
                    ->where('records.total', 1)
                    ->missing(
                        'records.data.0.password'
                    )
                    ->missing(
                        'records.data.0.remember_token'
                    )
            );
    }

    public function test_admin_can_create_staff_account(): void
    {
        $employee = $this->employee();

        $this->actingAs($this->admin())
            ->post(
                '/admin/users',
                $this->payload([
                    'employee_id' => $employee->id,
                ])
            )
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $user = User::where(
            'username',
            'kitchen_andi'
        )->firstOrFail();

        $this->assertSame(
            $employee->id,
            $user->employee_id
        );

        $this->assertTrue(
            Hash::check(
                'Example-Test-Password123!',
                $user->password
            )
        );

        $this->assertNotSame(
            'Example-Test-Password123!',
            $user->password
        );
    }

    public function test_admin_account_can_exist_without_employee(): void
    {
        $this->actingAs($this->admin())
            ->post(
                '/admin/users',
                $this->payload([
                    'role' => 'admin',
                    'employee_id' => null,
                ])
            )
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas(
            'users',
            [
                'username' => 'kitchen_andi',
                'role' => 'admin',
                'employee_id' => null,
            ]
        );
    }

    public function test_staff_account_requires_employee(): void
    {
        $this->actingAs($this->admin())
            ->post(
                '/admin/users',
                $this->payload()
            )
            ->assertSessionHasErrors(
                'employee_id'
            );
    }

    public function test_active_staff_requires_active_employee(): void
    {
        $employee = $this->employee(false);

        $this->actingAs($this->admin())
            ->post(
                '/admin/users',
                $this->payload([
                    'employee_id' => $employee->id,
                ])
            )
            ->assertSessionHasErrors(
                'employee_id'
            );
    }

    public function test_duplicate_username_and_email_are_rejected(): void
    {
        $existing = $this->staff();

        $this->actingAs($this->admin())
            ->post(
                '/admin/users',
                $this->payload([
                    'username' => $existing->username,
                    'email' => $existing->email,
                    'employee_id' => $this->employee()->id,
                ])
            )
            ->assertSessionHasErrors([
                'username',
                'email',
            ]);
    }

    public function test_admin_can_update_account_without_changing_password(): void
    {
        $user = $this->staff();

        $oldPassword = $user->password;

        $this->actingAs($this->admin())
            ->put(
                "/admin/users/{$user->id}",
                $this->updatePayload($user, [
                    'name' => 'Updated Employee',
                    'role' => 'resto_staff',
                ])
            )
            ->assertSessionHasNoErrors();

        $updated = $user->fresh();

        $this->assertSame(
            'Updated Employee',
            $updated->name
        );

        $this->assertSame(
            'resto_staff',
            $updated->role
        );

        $this->assertSame(
            $oldPassword,
            $updated->password
        );
    }

    public function test_admin_cannot_remove_own_admin_access(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin);

        $this->put(
            "/admin/users/{$admin->id}",
            $this->updatePayload($admin, [
                'is_active' => false,
            ])
        )->assertSessionHasErrors('account');

        $this->put(
            "/admin/users/{$admin->id}",
            $this->updatePayload($admin, [
                'role' => 'kitchen_staff',
                'employee_id' => $this->employee()->id,
            ])
        )->assertSessionHasErrors('account');

        $this->assertTrue(
            $admin->fresh()->is_active
        );

        $this->assertSame(
            'admin',
            $admin->fresh()->role
        );
    }

    public function test_admin_can_disable_another_admin_while_keeping_own_access(): void
    {
        $admin = $this->admin();

        $other = $this->admin();

        $this->actingAs($admin)
            ->put(
                "/admin/users/{$other->id}",
                $this->updatePayload($other, [
                    'is_active' => false,
                ])
            )
            ->assertSessionHasNoErrors();

        $this->assertFalse(
            $other->fresh()->is_active
        );

        $this->assertTrue(
            $admin->fresh()->is_active
        );

        $this->assertSame(
            1,
            User::where('role', 'admin')
                ->where('is_active', true)
                ->count()
        );
    }

    public function test_admin_can_reset_another_users_password(): void
    {
        $user = $this->staff();

        $oldPassword = $user->password;

        $this->actingAs($this->admin())
            ->put(
                "/admin/users/{$user->id}/password",
                [
                    'password' => 'New-Example-Password123!',

                    'password_confirmation' => 'New-Example-Password123!',
                ]
            )
            ->assertSessionHasNoErrors();

        $updated = $user->fresh();

        $this->assertNotSame(
            $oldPassword,
            $updated->password
        );

        $this->assertTrue(
            Hash::check(
                'New-Example-Password123!',
                $updated->password
            )
        );

        $this->assertNotEmpty(
            $updated->getRememberToken()
        );
    }

    public function test_password_confirmation_is_required(): void
    {
        $user = $this->staff();

        $oldPassword = $user->password;

        $this->actingAs($this->admin())
            ->put(
                "/admin/users/{$user->id}/password",
                [
                    'password' => 'New-Example-Password123!',

                    'password_confirmation' => 'Different-Password123!',
                ]
            )
            ->assertSessionHasErrors('password');

        $this->assertSame(
            $oldPassword,
            $user->fresh()->password
        );
    }

    public function test_admin_cannot_use_staff_reset_for_own_password(): void
    {
        $admin = $this->admin();

        $oldPassword = $admin->password;

        $this->actingAs($admin)
            ->put(
                "/admin/users/{$admin->id}/password",
                [
                    'password' => 'New-Example-Password123!',

                    'password_confirmation' => 'New-Example-Password123!',
                ]
            )
            ->assertSessionHasErrors('account');

        $this->assertSame(
            $oldPassword,
            $admin->fresh()->password
        );
    }

    public function test_admin_can_filter_users(): void
    {
        $admin = $this->admin();

        $kitchen = $this->staff();

        $this->staff('resto_staff');

        $this->actingAs($admin)
            ->get(
                '/admin/users?role=kitchen_staff&status=active'
            )
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/Users/Index',
                        false
                    )
                    ->where('records.total', 1)
                    ->where(
                        'records.data.0.id',
                        $kitchen->id
                    )
                    ->where('summary.total', 3)
            );
    }

    public function test_staff_cannot_manage_user_accounts(): void
    {
        $target = $this->admin();

        foreach ([
            'kitchen_staff',
            'resto_staff',
        ] as $role) {
            $this->actingAs(
                $this->staff($role)
            );

            $this->get('/admin/users')
                ->assertForbidden();

            $this->post('/admin/users', [])
                ->assertForbidden();

            $this->put(
                "/admin/users/{$target->id}",
                []
            )->assertForbidden();

            $this->put(
                "/admin/users/{$target->id}/password",
                []
            )->assertForbidden();
        }
    }
}
