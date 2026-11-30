<?php

namespace App\Support;

use App\Models\User;

final class WorkspaceAccess
{
    public const ADMIN = 'admin';

    public const RESTO = 'resto_staff';

    public const KITCHEN = 'kitchen_staff';

    public const ROLES = [
        self::ADMIN,
        self::RESTO,
        self::KITCHEN,
    ];

    public static function requiresEmployee(string $role): bool
    {
        return in_array($role, [
            self::RESTO,
            self::KITCHEN,
        ], true);
    }

    public static function canAccess(?User $user): bool
    {
        if (! $user || ! $user->is_active) {
            return false;
        }

        if (! in_array($user->role, self::ROLES, true)) {
            return false;
        }

        if (self::requiresEmployee($user->role)) {
            return $user->employee()
                ->where('is_active', true)
                ->exists();
        }

        return true;
    }
}
