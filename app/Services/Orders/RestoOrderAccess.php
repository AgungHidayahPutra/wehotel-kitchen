<?php

namespace App\Services\Orders;

use App\Models\Employee;
use App\Models\User;
use App\Support\WorkspaceAccess;
use Illuminate\Auth\Access\AuthorizationException;

class RestoOrderAccess
{
    /*
     * Must be called inside a database transaction.
     */

    public function lockActor(
        User $actor
    ): User {
        $user = User::query()
            ->lockForUpdate()
            ->find($actor->getKey());

        if (
            ! $user
            || ! $user->is_active
            || $user->role !== WorkspaceAccess::RESTO
            || ! $user->employee_id
        ) {
            throw new AuthorizationException(
                'Operasional pesanan hanya dapat dilakukan oleh akun Resto aktif.'
            );
        }

        $employee = Employee::query()
            ->lockForUpdate()
            ->find($user->employee_id);

        if (
            ! $employee
            || ! $employee->is_active
        ) {
            throw new AuthorizationException(
                'Identitas petugas Resto tidak aktif atau tidak tersedia.'
            );
        }

        $user->setRelation(
            'employee',
            $employee
        );

        return $user;
    }
}
