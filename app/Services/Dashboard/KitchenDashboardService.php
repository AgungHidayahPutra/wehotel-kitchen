<?php

namespace App\Services\Dashboard;

use App\Models\User;
use App\Services\Orders\KitchenFoodReleaseQueryService;
use App\Services\Orders\KitchenProductionHistoryService;
use App\Services\Rosters\KitchenRecordingContextService;
use Illuminate\Validation\ValidationException;

class KitchenDashboardService
{
    public function __construct(
        private readonly KitchenRecordingContextService $contextService,
        private readonly KitchenFoodReleaseQueryService $releaseQuery,
        private readonly KitchenProductionHistoryService $productionHistory
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Kitchen Dashboard Overview
    |--------------------------------------------------------------------------
    */

    public function overview(
        User $actor
    ): array {

        /*
         * Capture one server timestamp
         * for the current recording context.
         */

        $recordedAt = now();

        $context = null;

        $contextWarning = null;

        /*
         * Resolve reporting shift and
         * current scheduled employees.
         */

        try {

            $context = $this->contextService->resolve(
                $actor,
                $recordedAt
            );

        } catch (ValidationException $exception) {

            $errors = $exception->errors();

            /*
             * Missing shift configuration must
             * not hide outstanding orders.
             *
             * Other validation errors are not
             * silently suppressed.
             */

            if (! isset($errors['shift'])) {
                throw $exception;
            }

            $contextWarning =
                $errors['shift'][0];
        }

        /*
         * Outstanding production across all
         * Captain Order dates.
         */

        $outstanding = $this->productionHistory
            ->outstanding(5);

        $summary =
            $outstanding['summary'];

        $daySummary = null;

        $shiftSummary = null;

        $recentReleases = [];

        /*
         * Operational date and reporting shift
         * must come from the server resolver.
         */

        if ($context !== null) {

            $operationalDate =
                $context['operational_date'];

            $shiftId = (int)
                $context['reporting_shift']['shift_id'];

            $dateFilters = [

                'date_from' => $operationalDate,

                'date_to' => $operationalDate,
            ];

            /*
             * All food releases belonging to
             * the current operational date.
             */

            $daySummary = $this->releaseQuery
                ->summary($dateFilters);

            /*
             * Food releases belonging to the
             * current reporting shift.
             */

            $shiftSummary = $this->releaseQuery
                ->summary([

                    ...$dateFilters,

                    'shift_id' => $shiftId,
                ]);

            /*
             * Latest release transactions
             * on the current operational date.
             */

            $recentReleases = $this->releaseQuery
                ->recent(
                    $dateFilters,
                    5
                );
        }

        /*
         * Return read-only dashboard data.
         */

        return [

            'generated_at' => $recordedAt
                ->toISOString(),

            'context' => $context,

            'context_warning' => $contextWarning,

            'operational_day_summary' => $daySummary,

            'shift_summary' => $shiftSummary,

            'backlog' => [

                'order_count' => $summary['order_count'],

                'pending_count' => $summary['pending_count'],

                'partial_count' => $summary['partial_count'],

                'remaining_quantity' => $summary['remaining_quantity'],

                'orders' => $outstanding['orders'],
            ],

            'recent_releases' => $recentReleases,
        ];
    }
}
