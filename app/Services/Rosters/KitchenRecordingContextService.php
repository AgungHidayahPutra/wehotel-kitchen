<?php

namespace App\Services\Rosters;

use App\Models\KitchenShiftRoster;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use App\Services\Shifts\ReportingShiftResolver;
use App\Services\Shifts\ShiftClock;
use App\Support\WorkspaceAccess;
use DateTimeInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KitchenRecordingContextService
{
    public function __construct(
        private readonly ReportingShiftResolver $resolver
    ) {}

    public function resolve(
        User $actor,
        ?DateTimeInterface $recordedAt = null
    ): array {
        /*
         * Gunakan waktu server apabila waktu
         * pencatatan tidak diberikan oleh backend.
         */

        $recordedAt ??= now();

        return DB::transaction(function () use (
            $actor,
            $recordedAt
        ) {
            /*
            |--------------------------------------------------------------------------
            | 1. Validate Recording Employee
            |--------------------------------------------------------------------------
            */

            $user = User::query()
                ->with('employee')
                ->find($actor->getKey());

            if (
                ! $user
                || ! $user->is_active
                || $user->role !== WorkspaceAccess::KITCHEN
                || ! $user->employee
                || ! $user->employee->is_active
            ) {
                throw new AuthorizationException(
                    'Pencatatan hanya dapat dilakukan oleh akun Kitchen dengan petugas aktif.'
                );
            }

            $employee = $user->employee;

            /*
            |--------------------------------------------------------------------------
            | 2. Resolve Reporting Shift
            |--------------------------------------------------------------------------
            */

            $reporting = $this->resolver->resolve(
                $recordedAt
            );

            if (! $reporting) {
                throw ValidationException::withMessages([
                    'shift' => 'Belum ada konfigurasi shift yang berlaku pada waktu pencatatan.',
                ]);
            }

            $date = $reporting['operational_date'];

            $schedule = ShiftScheduleVersion::query()
                ->with('windows')
                ->findOrFail(
                    $reporting['schedule_version_id']
                );

            /*
            |--------------------------------------------------------------------------
            | 3. Resolve Active Working Shifts
            |--------------------------------------------------------------------------
            */

            $local = ShiftClock::local(
                $recordedAt
            );

            $offset = ShiftClock::offset(
                ShiftClock::minuteOfDay($local),
                (int) $schedule->day_start_minutes
            );

            $workingWindows = $schedule->windows
                ->filter(function ($window) use ($offset) {
                    $start = (int)
                        $window->start_offset_minutes;

                    $end = $start
                        + (int) $window->duration_minutes;

                    return $offset >= $start
                        && $offset < $end;
                })
                ->sortBy('start_offset_minutes')
                ->values();

            $workingShifts = $workingWindows
                ->map(fn ($window) => [
                    'window_id' => $window->id,

                    'shift_id' => $window->shift_id,

                    'shift_code' => $window->shift_code,

                    'shift_name' => $window->shift_name,

                    'is_reporting' => (bool) $window->is_reporting,
                ])
                ->values()
                ->all();

            /*
            |--------------------------------------------------------------------------
            | 4. Load Daily Employee Roster
            |--------------------------------------------------------------------------
            */

            $roster = KitchenShiftRoster::query()
                ->with('assignments')
                ->whereDate(
                    'operational_date',
                    $date
                )
                ->first();

            $rosterStatus = match (true) {
                $roster === null => 'missing',

                (int) $roster->shift_schedule_version_id
                    !== (int) $schedule->id => 'requires_review',

                default => 'ready',
            };

            /*
            |--------------------------------------------------------------------------
            | 5. Resolve Scheduled Employees
            |--------------------------------------------------------------------------
            */

            $scheduledEmployees = [];

            $recorderIsScheduled = null;

            $warnings = [];

            if ($rosterStatus === 'ready') {
                $windowsById = $workingWindows
                    ->keyBy('id');

                $assignments = $roster->assignments
                    ->filter(
                        fn ($assignment) => $windowsById->has(
                            $assignment->shift_schedule_window_id
                        )
                    );

                $scheduledEmployees = $assignments
                    ->groupBy('employee_id')
                    ->map(function ($items) use (
                        $windowsById
                    ) {
                        $first = $items->first();

                        $employeeShifts = $items
                            ->map(function ($assignment) use (
                                $windowsById
                            ) {
                                $window = $windowsById->get(
                                    $assignment->shift_schedule_window_id
                                );

                                return [
                                    'window_id' => $window->id,

                                    'shift_id' => $window->shift_id,

                                    'shift_code' => $window->shift_code,

                                    'shift_name' => $window->shift_name,
                                ];
                            })
                            ->values()
                            ->all();

                        return [
                            'employee_id' => $first->employee_id,

                            'employee_code' => $first->employee_code,

                            'employee_name' => $first->employee_name,

                            'working_shifts' => $employeeShifts,
                        ];
                    })
                    ->sortBy('employee_name')
                    ->values()
                    ->all();

                $recorderIsScheduled = collect(
                    $scheduledEmployees
                )->contains(
                    fn ($item) => (int) $item['employee_id']
                        === (int) $employee->id
                );

                if (! $scheduledEmployees) {
                    $warnings[] =
                        'Belum ada petugas yang dijadwalkan pada jam pencatatan ini.';
                }

                if (! $recorderIsScheduled) {
                    $warnings[] =
                        'Petugas pencatat tidak tercantum dalam roster pada jam ini.';
                }
            }

            if ($rosterStatus === 'missing') {
                $warnings[] =
                    'Jadwal petugas belum tersedia untuk tanggal operasional ini.';
            }

            if ($rosterStatus === 'requires_review') {
                $warnings[] =
                    'Roster masih menggunakan konfigurasi shift lama dan perlu diperiksa ulang.';
            }

            /*
            |--------------------------------------------------------------------------
            | 6. Return Recording Context
            |--------------------------------------------------------------------------
            */

            return [
                'recorded_at' => $reporting['recorded_at'],

                'timezone' => $reporting['timezone'],

                'operational_date' => $date,

                'reporting_shift' => $reporting,

                'working_shifts' => $workingShifts,

                'roster' => [
                    'id' => $roster?->id,

                    'revision' => $roster?->revision,

                    'status' => $rosterStatus,
                ],

                'scheduled_employees' => $scheduledEmployees,

                'recorder' => [
                    'user_id' => $user->id,

                    'username' => $user->username,

                    'employee_id' => $employee->id,

                    'employee_code' => $employee->employee_code,

                    'employee_name' => $employee->name,

                    'is_scheduled' => $recorderIsScheduled,
                ],

                'warnings' => $warnings,
            ];
        });
    }
}
