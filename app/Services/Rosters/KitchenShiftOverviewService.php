<?php

namespace App\Services\Rosters;

use App\Models\KitchenShiftRoster;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use App\Services\Orders\KitchenFoodReleaseQueryService;
use App\Services\Shifts\ShiftClock;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KitchenShiftOverviewService
{
    public function __construct(
        private readonly KitchenRecordingContextService $contextService,
        private readonly KitchenFoodReleaseQueryService $releaseQuery
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Kitchen Operational Shift Overview
    |--------------------------------------------------------------------------
    */

    public function overview(
        User $actor
    ): array {

        $recordedAt = now();

        return DB::transaction(function () use (
            $actor,
            $recordedAt
        ) {

            /*
             * Resolve the current reporting
             * and working shift context.
             */

            $context = $this->contextService
                ->resolve(
                    $actor,
                    $recordedAt
                );

            $operationalDate =
                $context['operational_date'];

            $local = ShiftClock::local(
                $recordedAt
            );

            /*
             * Load the published schedule
             * applicable to the operational date.
             */

            $schedule = ShiftScheduleVersion::query()
                ->with('windows')
                ->findOrFail(
                    $context['reporting_shift']['schedule_version_id']
                );

            $dayStart = (int)
                $schedule->day_start_minutes;

            $operationalStart =
                new DateTimeImmutable(
                    $operationalDate.' 00:00:00',
                    new DateTimeZone(
                        ShiftClock::TIMEZONE
                    )
                );

            $operationalStart =
                $operationalStart->modify(
                    "+{$dayStart} minutes"
                );

            $operationalEnd =
                $operationalStart->modify(
                    '+1 day'
                );

            /*
             * Load assignments only when the
             * roster matches the applicable schedule.
             */

            $roster = null;

            if ($context['roster']['status'] === 'ready') {

                $roster = KitchenShiftRoster::query()
                    ->with('assignments')
                    ->whereKey(
                        $context['roster']['id']
                    )
                    ->where(
                        'shift_schedule_version_id',
                        $schedule->id
                    )
                    ->where(
                        'revision',
                        $context['roster']['revision']
                    )
                    ->first();

                if ($roster === null) {

                    throw ValidationException::withMessages([
                        'roster' => 'Roster sedang berubah. Silakan perbarui halaman.',
                    ]);
                }
            }

            $assignmentsByWindow = (
                $roster?->assignments ?? collect()
            )->groupBy(
                'shift_schedule_window_id'
            );

            /*
             * Build every working shift window
             * for this operational day.
             */

            $windows = $schedule->windows
                ->sortBy('start_offset_minutes')
                ->map(function ($window) use (
                    $operationalStart,
                    $local,
                    $assignmentsByWindow,
                    $context
                ) {

                    $startOffset = (int)
                        $window->start_offset_minutes;

                    $endOffset =
                        $startOffset
                        + (int) $window->duration_minutes;

                    $startsAt =
                        $operationalStart->modify(
                            "+{$startOffset} minutes"
                        );

                    $endsAt =
                        $operationalStart->modify(
                            "+{$endOffset} minutes"
                        );

                    /*
                     * Timing status is based on
                     * the published schedule,
                     * not attendance or manual sessions.
                     */

                    $timingStatus = match (true) {

                        $local < $startsAt => 'upcoming',

                        $local >= $endsAt => 'elapsed',

                        default => 'active',
                    };

                    $employees = $assignmentsByWindow
                        ->get(
                            $window->id,
                            collect()
                        )
                        ->sortBy('employee_name')
                        ->map(fn ($assignment) => [

                            'employee_id' => (int) $assignment->employee_id,

                            'employee_code' => $assignment->employee_code,

                            'employee_name' => $assignment->employee_name,

                            'is_recorder' => (int) $assignment->employee_id
                                === (int) $context['recorder']['employee_id'],
                        ])
                        ->values()
                        ->all();

                    return [

                        'window_id' => $window->id,

                        'shift_id' => $window->shift_id,

                        'shift_code' => $window->shift_code,

                        'shift_name' => $window->shift_name,

                        'is_reporting' => (bool) $window->is_reporting,

                        'starts_at' => $startsAt->format(DATE_ATOM),

                        'ends_at' => $endsAt->format(DATE_ATOM),

                        'timing_status' => $timingStatus,

                        'is_current_reporting_window' => (int) $window->id
                            === (int) $context['reporting_shift']['schedule_window_id'],

                        'scheduled_employees' => $employees,
                    ];
                })
                ->values();

            /*
             * Historical release ledger.
             */

            $dateFilters = [

                'date_from' => $operationalDate,

                'date_to' => $operationalDate,
            ];

            $daySummary = $this->releaseQuery
                ->summary($dateFilters);

            $actualSummaries = collect(
                $this->releaseQuery
                    ->summaryByReportingShift(
                        $dateFilters
                    )
            )->keyBy('shift_id');

            /*
             * Build one summary per reporting shift.
             *
             * Working-only shifts do not receive
             * additional release totals.
             */

            $reportingSummaries = $windows
                ->filter(
                    fn ($window) => $window['is_reporting']
                )
                ->unique('shift_id')
                ->map(function ($window) use (
                    $actualSummaries,
                    $context
                ) {

                    $actual = $actualSummaries
                        ->get(
                            $window['shift_id']
                        );

                    return [

                        'shift_id' => $window['shift_id'],

                        'shift_code' => $window['shift_code'],

                        'shift_name' => $window['shift_name'],

                        'release_count' => $actual['release_count'] ?? 0,

                        'order_count' => $actual['order_count'] ?? 0,

                        'total_quantity' => $actual['total_quantity'] ?? 0,

                        'is_in_current_schedule' => true,

                        'is_current_reporting_shift' => (int) $window['shift_id']
                            === (int) $context['reporting_shift']['shift_id'],
                    ];
                })
                ->values();

            /*
             * Preserve releases from a historical
             * reporting shift that is no longer
             * included in the current schedule.
             */

            $plannedShiftIds = $reportingSummaries
                ->pluck('shift_id');

            $historicalSummaries = $actualSummaries
                ->reject(
                    fn ($summary) => $plannedShiftIds->contains(
                        $summary['shift_id']
                    )
                )
                ->map(fn ($summary) => [

                    ...$summary,

                    'is_in_current_schedule' => false,

                    'is_current_reporting_shift' => false,
                ])
                ->values();

            return [

                'generated_at' => $recordedAt->toISOString(),

                'context' => $context,

                'operational_day' => [

                    'date' => $operationalDate,

                    'starts_at' => $operationalStart->format(DATE_ATOM),

                    'ends_at' => $operationalEnd->format(DATE_ATOM),
                ],

                'windows' => $windows->all(),

                'reporting_summaries' => $reportingSummaries
                    ->concat($historicalSummaries)
                    ->values()
                    ->all(),

                'operational_day_summary' => $daySummary,
            ];
        });
    }
}
