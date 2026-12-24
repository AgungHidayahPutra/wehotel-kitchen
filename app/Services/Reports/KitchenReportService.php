<?php

namespace App\Services\Reports;

use App\Services\Orders\KitchenFoodReleaseQueryService;

class KitchenReportService
{
    public function __construct(
        private readonly KitchenFoodReleaseQueryService $releaseQuery
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Kitchen Report
    |--------------------------------------------------------------------------
    */

    public function generate(array $filters): array
    {
        $groups = [];

        $orderIds = [];

        $releaseCount = 0;

        $totalQuantity = 0;

        /*
        |--------------------------------------------------------------------------
        | 1. Read Historical Food Releases
        |--------------------------------------------------------------------------
        */

        foreach (
            $this->releaseQuery->reportEntries($filters) as $release
        ) {

            $quantity = (int) $release['quantity'];

            $orderId = (int) $release['captain_order_id'];

            $employees = $this->normalizeEmployees(
                $release['scheduled_employees']
            );

            /*
            |--------------------------------------------------------------------------
            | 2. Group by Operational Date, Shift and Employee Snapshot
            |--------------------------------------------------------------------------
            |
            | Different scheduled employee groups must remain
            | separated even within the same reporting shift.
            |
            */

            $groupKey = json_encode([
                $release['operational_date'],
                $release['shift_id'],
                $release['shift_code'],
                $release['shift_name'],
                $release['roster_status'],
                $employees,
            ], JSON_THROW_ON_ERROR);

            if (! isset($groups[$groupKey])) {

                $groups[$groupKey] = [

                    'operational_date' => $release['operational_date'],

                    'shift_id' => (int) $release['shift_id'],

                    'shift_code' => $release['shift_code'],

                    'shift_name' => $release['shift_name'],

                    'roster_status' => $release['roster_status'],

                    'scheduled_employees' => $employees,

                    'release_count' => 0,

                    'total_quantity' => 0,

                    'order_ids' => [],

                    'rows' => [],
                ];
            }

            /*
            |--------------------------------------------------------------------------
            | 3. Group Matching Captain Order and Food
            |--------------------------------------------------------------------------
            |
            | Multiple partial releases of the same food may
            | become one report row when their context matches.
            |
            */

            $rowKey = json_encode([
                $release['captain_order_id'],
                $release['co_number'],
                $release['menu_item_id'],
                $release['menu_code'],
                $release['menu_name'],
            ], JSON_THROW_ON_ERROR);

            if (
                ! isset(
                    $groups[$groupKey]['rows'][$rowKey]
                )
            ) {

                $groups[$groupKey]['rows'][$rowKey] = [

                    'captain_order_id' => $orderId,

                    'co_number' => $release['co_number'],

                    'menu_item_id' => (int) $release['menu_item_id'],

                    'menu_code' => $release['menu_code'],

                    'menu_name' => $release['menu_name'],

                    'quantity' => 0,

                    'release_count' => 0,
                ];
            }

            /*
            |--------------------------------------------------------------------------
            | 4. Accumulate Report Quantities
            |--------------------------------------------------------------------------
            */

            $groups[$groupKey]['rows'][$rowKey]['quantity']
                += $quantity;

            $groups[$groupKey]['rows'][$rowKey]['release_count']++;

            $groups[$groupKey]['release_count']++;

            $groups[$groupKey]['total_quantity']
                += $quantity;

            $groups[$groupKey]['order_ids'][$orderId]
                = true;

            /*
             * Global report totals.
             */

            $orderIds[$orderId] = true;

            $releaseCount++;

            $totalQuantity += $quantity;
        }

        /*
        |--------------------------------------------------------------------------
        | 5. Prepare Report Groups
        |--------------------------------------------------------------------------
        */

        $reportGroups = [];

        $rowCount = 0;

        foreach ($groups as $group) {

            $rows = array_values(
                $group['rows']
            );

            $groupRowCount = count($rows);

            $rowCount += $groupRowCount;

            $reportGroups[] = [

                'operational_date' => $group['operational_date'],

                'shift_id' => $group['shift_id'],

                'shift_code' => $group['shift_code'],

                'shift_name' => $group['shift_name'],

                'roster_status' => $group['roster_status'],

                'scheduled_employees' => $group['scheduled_employees'],

                'order_count' => count($group['order_ids']),

                'release_count' => $group['release_count'],

                'row_count' => $groupRowCount,

                'total_quantity' => $group['total_quantity'],

                'rows' => $rows,
            ];
        }

        /*
        |--------------------------------------------------------------------------
        | 6. Return Complete Report
        |--------------------------------------------------------------------------
        */

        return [

            'period' => [

                'date_from' => $filters['date_from'],

                'date_to' => $filters['date_to'],
            ],

            'summary' => [

                'order_count' => count($orderIds),

                'release_count' => $releaseCount,

                'total_quantity' => $totalQuantity,

                'row_count' => $rowCount,

                'group_count' => count($reportGroups),
            ],

            'groups' => $reportGroups,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Normalize Historical Scheduled Employees
    |--------------------------------------------------------------------------
    */

    private function normalizeEmployees(
        array $employees
    ): array {

        $normalized = array_map(
            static fn (array $employee) => [

                'employee_id' => (int) $employee['employee_id'],

                'employee_code' => $employee['employee_code'],

                'employee_name' => $employee['employee_name'],

            ],
            array_values($employees)
        );

        /*
         * Keep a deterministic employee order.
         *
         * The same employee group should be recognized
         * regardless of the original snapshot ordering.
         */

        usort(
            $normalized,
            static fn (array $a, array $b): int => $a['employee_id'] <=> $b['employee_id']
        );

        return $normalized;
    }
}
