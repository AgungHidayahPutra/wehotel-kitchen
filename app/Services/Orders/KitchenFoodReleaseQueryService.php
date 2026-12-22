<?php

namespace App\Services\Orders;

use App\Models\KitchenFoodRelease;
use Illuminate\Database\Eloquent\Builder;

class KitchenFoodReleaseQueryService
{
    /*
    |--------------------------------------------------------------------------
    | Historical Release Query
    |--------------------------------------------------------------------------
    */

    private function query(
        array $filters
    ): Builder {

        $query = KitchenFoodRelease::query();

        /*
         * Scope specific Captain Order.
         */

        if (! empty($filters['captain_order_id'])) {
            $query->where(
                'captain_order_id',
                $filters['captain_order_id']
            );
        }

        /*
         * Operational date range.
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
         * Reporting shift.
         */

        if (! empty($filters['shift_id'])) {
            $query->where(
                'shift_id',
                $filters['shift_id']
            );
        }

        /*
         * Historical menu identity.
         */

        if (! empty($filters['menu_item_id'])) {
            $query->where(
                'menu_item_id',
                $filters['menu_item_id']
            );
        }

        /*
         * Recording employee.
         */

        if (! empty($filters['recorded_by_employee_id'])) {
            $query->where(
                'recorded_by_employee_id',
                $filters['recorded_by_employee_id']
            );
        }

        /*
         * Historical CO and menu search.
         */

        $search = trim(
            $filters['q'] ?? ''
        );

        if ($search !== '') {

            $query->where(
                function ($query) use ($search) {

                    $query
                        ->where(
                            'co_number',
                            'like',
                            '%'.$search.'%'
                        )
                        ->orWhere(
                            'menu_code',
                            'like',
                            '%'.$search.'%'
                        )
                        ->orWhere(
                            'menu_name',
                            'like',
                            '%'.$search.'%'
                        );
                }
            );
        }

        return $query;
    }

    /*
    |--------------------------------------------------------------------------
    | Calculate Release Summary
    |--------------------------------------------------------------------------
    */

    private function summarize(
        Builder $query
    ): array {

        $summary = (clone $query)
            ->toBase()
            ->selectRaw(
                'COUNT(*) AS release_count,
                 COUNT(DISTINCT captain_order_id) AS order_count,
                 COALESCE(SUM(quantity), 0) AS total_quantity'
            )
            ->first();

        return [

            'release_count' => (int) $summary->release_count,

            'order_count' => (int) $summary->order_count,

            'total_quantity' => (int) $summary->total_quantity,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Release Summary Only
    |--------------------------------------------------------------------------
    */

    public function summary(
        array $filters = []
    ): array {

        return $this->summarize(
            $this->query($filters)
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Recent Release Records
    |--------------------------------------------------------------------------
    */

    public function recent(
        array $filters = [],
        int $limit = 5
    ): array {

        $limit = max(
            1,
            min(25, $limit)
        );

        return $this->query($filters)
            ->orderByDesc('released_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(
                fn (KitchenFoodRelease $release) => $this
                    ->serializeRelease($release)
            )
            ->values()
            ->all();
    }

    /*
    |--------------------------------------------------------------------------
    | Kitchen Food Release List
    |--------------------------------------------------------------------------
    */

    public function index(array $filters): array
    {
        $query = $this->query($filters);

        $summary = $this->summarize($query);

        $releases = $query
            ->orderByDesc('released_at')
            ->orderByDesc('id')
            ->paginate(
                25,
                ['*'],
                'page',
                (int) ($filters['page'] ?? 1)
            );

        return [

            'summary' => $summary,

            'releases' => $releases
                ->getCollection()
                ->map(
                    fn (KitchenFoodRelease $release) => $this
                        ->serializeRelease($release)
                )
                ->values()
                ->all(),

            'pagination' => [

                'current_page' => $releases->currentPage(),

                'last_page' => $releases->lastPage(),

                'per_page' => $releases->perPage(),

                'total' => $releases->total(),
            ],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Historical Release Snapshot
    |--------------------------------------------------------------------------
    */

    private function serializeRelease(
        KitchenFoodRelease $release
    ): array {

        $context =
            $release->context_snapshot ?? [];

        $recorder =
            $context['recorder'] ?? [];

        $roster =
            $context['roster'] ?? [];

        return [

            'id' => $release->id,

            'captain_order_id' => $release->captain_order_id,

            'captain_order_item_id' => $release->captain_order_item_id,

            'co_number' => $release->co_number,

            /*
             * Historical food information.
             */

            'menu_item_id' => $release->menu_item_id,

            'menu_code' => $release->menu_code,

            'menu_name' => $release->menu_name,

            'quantity' => (int) $release->quantity,

            /*
             * Release time and reporting shift.
             */

            'released_at' => $release->released_at?->toISOString(),

            'operational_date' => $release->operational_date?->format('Y-m-d'),

            'shift_id' => $release->shift_id,

            'shift_code' => $release->shift_code,

            'shift_name' => $release->shift_name,

            /*
             * Historical recording employee.
             */

            'recorder' => [

                'user_id' => $release->recorded_by_user_id,

                'employee_id' => $release->recorded_by_employee_id,

                'employee_code' => $recorder['employee_code'] ?? null,

                'employee_name' => $recorder['employee_name'] ?? null,

                'is_scheduled' => $recorder['is_scheduled'] ?? null,
            ],

            /*
             * Historical roster information.
             */

            'roster_status' => $roster['status'] ?? 'unknown',

            'scheduled_employees' => array_values(
                $context['scheduled_employees'] ?? []
            ),

            'warnings' => array_values(
                $context['warnings'] ?? []
            ),
        ];
    }
}
