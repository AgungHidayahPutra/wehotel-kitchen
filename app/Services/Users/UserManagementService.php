<?php

namespace App\Services\Users;

use App\Models\AccountAuditLog;
use App\Models\Employee;
use App\Models\User;
use App\Services\Security\AccountAuditService;
use App\Services\Security\AccountSessionService;
use App\Support\WorkspaceAccess;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserManagementService
{
    public function save(
        Request $request,
        User $actor,
        ?int $id = null
    ): User {
        try {
            return DB::transaction(function () use (
                $request,
                $actor,
                $id
            ) {
                $accounts = $this->lockAccounts($actor);

                $user = $id !== null
                    ? $accounts->find($id)
                    : new User;

                abort_unless($user, 404);
                $isNew = ! $user->exists;

                $data = $this->validateAccount(
                    $request,
                    $user
                );

                $employeeId =
                    $data['employee_id'] ?? null;

                $this->validateEmployee(
                    $data['role'],
                    $employeeId,
                    $data['is_active']
                );

                if ($user->exists) {
                    $this->protectAccount(
                        $accounts,
                        $user,
                        $actor,
                        $data
                    );
                }

                $revokeSessions = $user->exists && (
                    $user->role !== $data['role'] ||
                    $user->is_active !==
                        (bool) $data['is_active'] ||
                    (int) $user->employee_id !==
                        (int) $employeeId
                );

                if (
                    $user->exists &&
                    $user->email !== $data['email']
                ) {
                    $user->email_verified_at = null;
                }

                $user->fill([
                    'name' => $data['name'],
                    'username' => $data['username'],
                    'email' => $data['email'],
                    'role' => $data['role'],
                    'employee_id' => $employeeId,
                    'is_active' => $data['is_active'],
                ]);

                if (! $user->exists) {
                    // User model already uses the hashed cast.
                    $user->password = $data['password'];
                }

                if ($revokeSessions) {
                    $user->setRememberToken(
                        Str::random(60)
                    );
                }

                $changedFields = array_keys(
                    $user->getDirty()
                );

                $user->save();

                if ($revokeSessions) {
                    $this->revokeSessions($user);
                }

                if ($isNew || count($changedFields) > 0) {
                    AccountAuditService::record(
                        $actor,
                        $user,
                        $isNew
                            ? AccountAuditLog::CREATED
                            : AccountAuditLog::UPDATED,
                        $changedFields
                    );
                }

                return $user;
            }, 3);
        } catch (
            UniqueConstraintViolationException $exception
        ) {
            throw ValidationException::withMessages([
                'username' => 'Username atau email sudah digunakan.',
            ]);
        }
    }

    public function resetPassword(
        Request $request,
        User $actor,
        int $id
    ): void {
        DB::transaction(function () use (
            $request,
            $actor,
            $id
        ) {
            $accounts = $this->lockAccounts($actor);

            $user = $accounts->find($id);

            abort_unless($user, 404);

            if ($user->id === $actor->id) {
                $this->fail(
                    'account',
                    'Reset password akun sendiri dilakukan melalui fitur keamanan profil.'
                );
            }

            $data = $request->validate([
                'password' => $this->passwordRules(),
            ]);

            $user->password = $data['password'];

            $user->setRememberToken(
                Str::random(60)
            );

            $user->save();

            $this->revokeSessions($user);

            AccountAuditService::record(
                $actor,
                $user,
                AccountAuditLog::PASSWORD_RESET,
                ['password']
            );
        }, 3);
    }

    private function lockAccounts(
        User $actor
    ): Collection {
        $accounts = User::query()
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $currentActor = $accounts->find(
            $actor->id
        );

        abort_unless(
            $currentActor &&
            $currentActor->is_active &&
            $currentActor->role === WorkspaceAccess::ADMIN,
            403
        );

        return $accounts;
    }

    private function validateAccount(
        Request $request,
        User $user
    ): array {
        foreach ([
            'name',
            'username',
            'email',
        ] as $field) {
            if (is_string($request->input($field))) {
                $value = trim(
                    $request->input($field)
                );

                if ($field !== 'name') {
                    $value = strtolower($value);
                }

                $request->merge([
                    $field => $value,
                ]);
            }
        }

        $uniqueUsername = Rule::unique(
            'users',
            'username'
        );

        $uniqueEmail = Rule::unique(
            'users',
            'email'
        );

        if ($user->exists) {
            $uniqueUsername->ignore($user);
            $uniqueEmail->ignore($user);
        }

        $rules = [
            'name' => [
                'required',
                'string',
                'max:150',
            ],

            'username' => [
                'required',
                'string',
                'alpha_dash:ascii',
                'max:100',
                $uniqueUsername,
            ],

            'email' => [
                'required',
                'email',
                'max:255',
                $uniqueEmail,
            ],

            'role' => [
                'required',
                Rule::in(WorkspaceAccess::ROLES),
            ],

            'employee_id' => [
                'nullable',
                'integer',
                'exists:employees,id',
            ],

            'is_active' => [
                'required',
                'boolean',
            ],
        ];

        if (! $user->exists) {
            $rules['password'] =
                $this->passwordRules();
        }

        return $request->validate(
            $rules,
            [
                'username.unique' => 'Username sudah digunakan.',

                'email.unique' => 'Email sudah digunakan.',

                'role.in' => 'Role tidak valid.',

                'password.confirmed' => 'Konfirmasi password tidak sesuai.',
            ]
        );
    }

    private function passwordRules(): array
    {
        return [
            'required',
            'string',
            'min:12',
            'max:72',
            'confirmed',

            function ($attribute, $value, $fail) {
                if (
                    is_string($value) &&
                    strlen($value) > 72
                ) {
                    $fail(
                        'Password maksimal 72 byte.'
                    );
                }
            },
        ];
    }

    private function validateEmployee(
        string $role,
        ?int $employeeId,
        bool $active
    ): void {
        if (
            WorkspaceAccess::requiresEmployee($role) &&
            ! $employeeId
        ) {
            $this->fail(
                'employee_id',
                'Akun staff wajib terhubung dengan petugas.'
            );
        }

        if (! $employeeId) {
            return;
        }

        $employee = Employee::query()
            ->lockForUpdate()
            ->findOrFail($employeeId);

        if (
            $active &&
            WorkspaceAccess::requiresEmployee($role) &&
            ! $employee->is_active
        ) {
            $this->fail(
                'employee_id',
                'Akun staff aktif harus menggunakan petugas aktif.'
            );
        }
    }

    private function protectAccount(
        Collection $accounts,
        User $user,
        User $actor,
        array $data
    ): void {
        if ($user->id === $actor->id) {
            if (
                $data['role'] !== WorkspaceAccess::ADMIN ||
                ! $data['is_active']
            ) {
                $this->fail(
                    'account',
                    'Anda tidak dapat menonaktifkan atau mengubah role akun sendiri.'
                );
            }

            if (
                (int) $user->employee_id !==
                (int) ($data['employee_id'] ?? null)
            ) {
                $this->fail(
                    'account',
                    'Penempatan petugas akun sendiri tidak dapat diubah.'
                );
            }
        }

        $removesAdminAccess =
            $user->role === WorkspaceAccess::ADMIN &&
            $user->is_active &&
            (
                $data['role'] !== WorkspaceAccess::ADMIN ||
                ! $data['is_active']
            );

        if ($removesAdminAccess) {
            $otherAdmins = $accounts->filter(
                fn (User $account) => $account->id !== $user->id &&
                    $account->role === WorkspaceAccess::ADMIN &&
                    $account->is_active
            )->count();

            if ($otherAdmins === 0) {
                $this->fail(
                    'account',
                    'Minimal satu akun Admin harus tetap aktif.'
                );
            }
        }
    }

    private function revokeSessions(
        User $user
    ): void {
        AccountSessionService::revokeAll($user);
    }

    private function fail(
        string $field,
        string $message
    ): never {
        throw ValidationException::withMessages([
            $field => $message,
        ]);
    }
}
