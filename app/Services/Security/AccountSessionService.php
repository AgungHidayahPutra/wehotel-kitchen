<?php

namespace App\Services\Security;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class AccountSessionService
{
    public static function revokeAll(
        User $user
    ): void {
        if (config('session.driver') !== 'database') {
            return;
        }

        DB::connection(
            config('session.connection')
        )
            ->table(
                config('session.table', 'sessions')
            )
            ->where('user_id', $user->id)
            ->delete();
    }
}
