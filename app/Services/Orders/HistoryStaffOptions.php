<?php

namespace App\Services\Orders;

use App\Models\CaptainOrder;
use App\Models\OrderSession;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class HistoryStaffOptions
{
    /*
    |--------------------------------------------------------------------------
    | History Staff Options
    |--------------------------------------------------------------------------
    */

    public function options(): array
    {
        return [
            'session_openers' => $this->sessionOpeners(),

            'co_writers' => $this->captainOrderWriters(),
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Session Opening Staff
    |--------------------------------------------------------------------------
    */

    private function sessionOpeners(): array
    {
        $query = User::query()
            ->whereIn(
                'users.id',
                OrderSession::query()
                    ->select('opened_by_user_id')
            );

        return $this->formatOptions($query);
    }

    /*
    |--------------------------------------------------------------------------
    | Captain Order Writers
    |--------------------------------------------------------------------------
    */

    private function captainOrderWriters(): array
    {
        $query = User::query()
            ->whereIn(
                'users.id',
                CaptainOrder::query()
                    ->select('created_by_user_id')
            );

        return $this->formatOptions($query);
    }

    /*
    |--------------------------------------------------------------------------
    | Format Staff Options
    |--------------------------------------------------------------------------
    */

    private function formatOptions(
        Builder $query
    ): array {
        return $query
            ->with(
                'employee:id,name,employee_code,is_active'
            )
            ->get([
                'id',
                'username',
                'employee_id',
                'is_active',
            ])
            ->map(
                function (User $user): array {
                    return [
                        'id' => $user->id,

                        'name' => $user->employee?->name
                            ?? $user->username,

                        'username' => $user->username,

                        'employee_code' => $user->employee?->employee_code,

                        'is_active' => (bool) $user->is_active
                            && (
                                $user->employee === null
                                || (bool) $user->employee->is_active
                            ),
                    ];
                }
            )
            ->sortBy([
                ['name', 'asc'],
                ['username', 'asc'],
            ])
            ->values()
            ->all();
    }
}
