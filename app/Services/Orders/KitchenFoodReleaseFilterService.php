<?php

namespace App\Services\Orders;

use App\Models\KitchenFoodRelease;
use Illuminate\Database\Eloquent\Builder;

class KitchenFoodReleaseFilterService
{
    /*
    |--------------------------------------------------------------------------
    | Historical Filter Options
    |--------------------------------------------------------------------------
    */

    public function options(array $filters): array
    {
        $query = KitchenFoodRelease::query();

        /*
         * Restrict available options to the
         * selected operational date range.
         */

        if (! empty($filters['date_from'])) {
            $query->where(
                'operational_date',
                '>=',
                $filters['date_from']
            );
        }

        if (! empty($filters['date_to'])) {
            $query->where(
                'operational_date',
                '<=',
                $filters['date_to']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Shift Options
        |--------------------------------------------------------------------------
        */

        $shifts = $this->latestRecords(
            $query,
            'shift_id'
        )
            ->orderBy('shift_name')
            ->get([
                'id',
                'shift_id',
                'shift_code',
                'shift_name',
            ])
            ->map(fn (KitchenFoodRelease $release) => [

                'id' => (int) $release->shift_id,

                'code' => $release->shift_code,

                'name' => $release->shift_name,
            ])
            ->values()
            ->all();

        /*
        |--------------------------------------------------------------------------
        | Menu Options
        |--------------------------------------------------------------------------
        */

        $menus = $this->latestRecords(
            $query,
            'menu_item_id'
        )
            ->orderBy('menu_name')
            ->get([
                'id',
                'menu_item_id',
                'menu_code',
                'menu_name',
            ])
            ->map(fn (KitchenFoodRelease $release) => [

                'id' => (int) $release->menu_item_id,

                'code' => $release->menu_code,

                'name' => $release->menu_name,
            ])
            ->values()
            ->all();

        /*
        |--------------------------------------------------------------------------
        | Recording Employee Options
        |--------------------------------------------------------------------------
        */

        $recorders = $this->latestRecords(
            $query,
            'recorded_by_employee_id'
        )
            ->get([
                'id',
                'recorded_by_employee_id',
                'context_snapshot',
            ])
            ->map(function (KitchenFoodRelease $release) {

                $context =
                    $release->context_snapshot ?? [];

                $recorder =
                    $context['recorder'] ?? [];

                return [

                    'id' => (int) $release->recorded_by_employee_id,

                    'code' => $recorder['employee_code'] ?? null,

                    'name' => $recorder['employee_name'] ?? null,
                ];
            })
            ->sortBy(
                fn (array $recorder) => $recorder['name'] ?? (string) $recorder['id'],
                SORT_NATURAL | SORT_FLAG_CASE
            )
            ->values()
            ->all();

        return [

            'shifts' => $shifts,

            'menus' => $menus,

            'recorders' => $recorders,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Latest Historical Record per Identity
    |--------------------------------------------------------------------------
    |
    | Use stable database identities to avoid duplicate
    | options when names change over time.
    |
    */

    private function latestRecords(
        Builder $query,
        string $identity
    ): Builder {

        $latestIds = (clone $query)
            ->selectRaw('MAX(id)')
            ->groupBy($identity);

        return KitchenFoodRelease::query()
            ->whereIn(
                'id',
                $latestIds
            );
    }
}
