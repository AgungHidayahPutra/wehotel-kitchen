<?php

namespace Tests\Feature;

use App\Models\AccountAuditLog;
use App\Models\Employee;
use App\Models\User;
use App\Services\Security\AccountAuditService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AccountSecurityTest extends TestCase
{
    use RefreshDatabase;

    private const OLD_PASSWORD =
        'Old-Testing-Password123!';

    private const NEW_PASSWORD =
        'New-Testing-Password456!';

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
            'employee_id' => null,
        ]);
    }

    private function staff(
        string $role = 'kitchen_staff'
    ): User {
        $employee = Employee::create([
            'employee_code' => fake()
                ->unique()
                ->numerify('EMP########'),

            'name' => 'Security Test Employee',

            'is_active' => true,
        ]);

        return User::factory()->create([
            'role' => $role,
            'employee_id' => $employee->id,
            'is_active' => true,
            'password' => self::OLD_PASSWORD,
        ]);
    }

    private function passwordPayload(
        array $overrides = []
    ): array {
        return array_replace([
            'current_password' => self::OLD_PASSWORD,

            'password' => self::NEW_PASSWORD,

            'password_confirmation' => self::NEW_PASSWORD,
        ], $overrides);
    }

    public function test_all_roles_can_open_account_security(): void
    {
        $users = [
            $this->admin(),
            $this->staff('kitchen_staff'),
            $this->staff('resto_staff'),
        ];

        foreach ($users as $user) {
            $this->actingAs($user)
                ->withSession([
                    'password_hash_web' => $user->getAuthPassword(),
                ])
                ->get('/account/security')
                ->assertOk()
                ->assertInertia(
                    fn (Assert $page) => $page
                        ->component(
                            'Account/Security',
                            false
                        )
                );
        }
    }

    public function test_wrong_current_password_is_rejected(): void
    {
        $user = $this->staff();

        $oldHash = $user->password;

        $this->actingAs($user)
            ->put(
                '/account/security/password',
                $this->passwordPayload([
                    'current_password' => 'Incorrect-Password123!',
                ])
            )
            ->assertSessionHasErrors(
                'current_password'
            );

        $this->assertSame(
            $oldHash,
            $user->fresh()->password
        );

        $this->assertDatabaseCount(
            'account_audit_logs',
            0
        );
    }

    public function test_invalid_new_password_is_rejected(): void
    {
        $user = $this->staff();

        $this->actingAs($user);

        $invalidPayloads = [
            $this->passwordPayload([
                'password' => 'short',
                'password_confirmation' => 'short',
            ]),

            $this->passwordPayload([
                'password_confirmation' => 'Different-Password123!',
            ]),

            $this->passwordPayload([
                'password' => self::OLD_PASSWORD,

                'password_confirmation' => self::OLD_PASSWORD,
            ]),
        ];

        foreach ($invalidPayloads as $payload) {
            $this->put(
                '/account/security/password',
                $payload
            )->assertSessionHasErrors('password');
        }

        $this->assertTrue(
            Hash::check(
                self::OLD_PASSWORD,
                $user->fresh()->password
            )
        );

        $this->assertDatabaseCount(
            'account_audit_logs',
            0
        );
    }

    public function test_user_can_change_own_password_and_is_logged_out(): void
    {
        $user = $this->staff();

        $this->actingAs($user)
            ->put(
                '/account/security/password',
                $this->passwordPayload()
            )
            ->assertSessionHasNoErrors()
            ->assertRedirect('/login');

        $this->assertGuest();

        $updated = $user->fresh();

        $this->assertTrue(
            Hash::check(
                self::NEW_PASSWORD,
                $updated->password
            )
        );

        $this->assertFalse(
            Hash::check(
                self::OLD_PASSWORD,
                $updated->password
            )
        );

        $this->assertDatabaseHas(
            'account_audit_logs',
            [
                'actor_user_id' => $user->id,

                'target_user_id' => $user->id,

                'event' => AccountAuditLog::PASSWORD_CHANGED,
            ]
        );
    }

    public function test_account_creation_is_audited(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post('/admin/users', [
                'name' => 'New Administrator',

                'username' => 'new_admin_security',

                'email' => 'new_admin_security@example.com',

                'role' => 'admin',

                'employee_id' => null,

                'is_active' => true,

                'password' => self::NEW_PASSWORD,

                'password_confirmation' => self::NEW_PASSWORD,
            ])
            ->assertSessionHasNoErrors();

        $target = User::where(
            'username',
            'new_admin_security'
        )->firstOrFail();

        $this->assertDatabaseHas(
            'account_audit_logs',
            [
                'actor_user_id' => $admin->id,

                'target_user_id' => $target->id,

                'event' => AccountAuditLog::CREATED,
            ]
        );
    }

    public function test_account_update_is_audited(): void
    {
        $admin = $this->admin();

        $target = $this->staff();

        $this->actingAs($admin)
            ->put(
                "/admin/users/{$target->id}",
                [
                    'name' => $target->name,

                    'username' => $target->username,

                    'email' => $target->email,

                    'role' => 'resto_staff',

                    'employee_id' => $target->employee_id,

                    'is_active' => false,
                ]
            )
            ->assertSessionHasNoErrors();

        $log = AccountAuditLog::where(
            'target_user_id',
            $target->id
        )->firstOrFail();

        $this->assertSame(
            AccountAuditLog::UPDATED,
            $log->event
        );

        $this->assertContains(
            'role',
            $log->changed_fields
        );

        $this->assertContains(
            'is_active',
            $log->changed_fields
        );

        $this->assertSame(
            $admin->id,
            $log->actor_user_id
        );
    }

    public function test_admin_password_reset_revokes_database_sessions(): void
    {
        config([
            'session.driver' => 'database',
            'session.connection' => null,
            'session.table' => 'sessions',
        ]);

        $admin = $this->admin();

        $target = $this->staff();

        $sessionIds = [
            str_repeat('a', 40),
            str_repeat('b', 40),
        ];

        foreach ($sessionIds as $sessionId) {
            DB::table('sessions')->insert([
                'id' => $sessionId,

                'user_id' => $target->id,

                'ip_address' => '127.0.0.1',

                'user_agent' => 'Test Browser',

                'payload' => base64_encode('{}'),

                'last_activity' => now()->timestamp,
            ]);
        }

        $unrelatedSession = str_repeat('c', 40);

        DB::table('sessions')->insert([
            'id' => $unrelatedSession,

            'user_id' => $admin->id,

            'ip_address' => '127.0.0.1',

            'user_agent' => 'Other Test Browser',

            'payload' => base64_encode('{}'),

            'last_activity' => now()->timestamp,
        ]);

        $this->actingAs($admin)
            ->put(
                "/admin/users/{$target->id}/password",
                [
                    'password' => self::NEW_PASSWORD,

                    'password_confirmation' => self::NEW_PASSWORD,
                ]
            )
            ->assertSessionHasNoErrors();

        foreach ($sessionIds as $sessionId) {
            $this->assertDatabaseMissing(
                'sessions',
                ['id' => $sessionId]
            );
        }

        $this->assertDatabaseHas(
            'sessions',
            ['id' => $unrelatedSession]
        );

        $this->assertDatabaseHas(
            'account_audit_logs',
            [
                'actor_user_id' => $admin->id,

                'target_user_id' => $target->id,

                'event' => AccountAuditLog::PASSWORD_RESET,
            ]
        );

        $this->assertTrue(
            Hash::check(
                self::NEW_PASSWORD,
                $target->fresh()->password
            )
        );
    }

    public function test_stale_password_session_is_rejected(): void
    {
        $user = $this->staff();

        $oldHash = $user->password;

        $user->password = self::NEW_PASSWORD;

        $user->save();

        $this->actingAs($user->fresh())
            ->withSession([
                'password_hash_web' => $oldHash,
            ])
            ->get('/dashboard')
            ->assertRedirect('/login');

        $this->assertGuest();
    }

    public function test_admin_can_filter_account_audit_logs(): void
    {
        $admin = $this->admin();

        $target = $this->staff();

        AccountAuditService::record(
            $admin,
            $target,
            AccountAuditLog::CREATED,
            ['username']
        );

        AccountAuditService::record(
            $admin,
            $target,
            AccountAuditLog::PASSWORD_RESET,
            ['password']
        );

        $this->actingAs($admin)
            ->get(
                '/admin/users/audit?event=password_reset'
            )
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/Users/Audit',
                        false
                    )
                    ->where(
                        'records.total',
                        1
                    )
                    ->where(
                        'records.data.0.event',
                        'password_reset'
                    )
                    ->where(
                        'records.data.0.changed_fields',
                        ['password']
                    )
                    ->missing(
                        'records.data.0.password'
                    )
            );
    }

    public function test_staff_cannot_access_account_audit(): void
    {
        foreach ([
            'kitchen_staff',
            'resto_staff',
        ] as $role) {
            $user = $this->staff($role);

            $this->actingAs($user)
                ->withSession([
                    'password_hash_web' => $user->getAuthPassword(),
                ])
                ->get('/admin/users/audit')
                ->assertForbidden();
        }
    }
}
