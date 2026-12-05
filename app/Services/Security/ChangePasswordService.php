<?php

namespace App\Services\Security;

use App\Models\AccountAuditLog;
use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ChangePasswordService
{
    public function change(
        Request $request,
        User $actor
    ): void {
        $byteLimit = function (
            $attribute,
            $value,
            $fail
        ) {
            if (
                is_string($value) &&
                strlen($value) > 72
            ) {
                $fail(
                    'Password maksimal 72 byte.'
                );
            }
        };

        $data = $request->validate([
            'current_password' => [
                'bail',
                'required',
                'string',
                'max:72',
                $byteLimit,
            ],

            'password' => [
                'bail',
                'required',
                'string',
                'min:12',
                'max:72',
                'confirmed',
                $byteLimit,
            ],
        ], [
            'current_password.required' => 'Password saat ini wajib diisi.',

            'password.min' => 'Password baru minimal 12 karakter.',

            'password.confirmed' => 'Konfirmasi password baru tidak sesuai.',
        ]);

        DB::transaction(function () use (
            $actor,
            $data
        ) {
            $user = User::query()
                ->lockForUpdate()
                ->findOrFail($actor->id);

            abort_unless(
                WorkspaceAccess::canAccess($user),
                403
            );

            if (! Hash::check(
                $data['current_password'],
                $user->password
            )) {
                throw ValidationException::withMessages([
                    'current_password' => 'Password saat ini tidak sesuai.',
                ]);
            }

            if (Hash::check(
                $data['password'],
                $user->password
            )) {
                throw ValidationException::withMessages([
                    'password' => 'Password baru harus berbeda dari password sebelumnya.',
                ]);
            }

            // User model already applies the hashed cast.
            $user->password = $data['password'];

            $user->setRememberToken(
                Str::random(60)
            );

            $user->save();

            AccountSessionService::revokeAll($user);

            AccountAuditService::record(
                $user,
                $user,
                AccountAuditLog::PASSWORD_CHANGED,
                ['password']
            );
        }, 3);
    }
}
