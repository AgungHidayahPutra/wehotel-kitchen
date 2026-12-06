<?php

namespace App\Services\Rosters;

use App\Models\Employee;
use App\Models\KitchenShiftRoster;
use App\Models\Shift;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KitchenRosterService
{
    public function __construct(
        private readonly RosterCalendarService $calendar
    ) {}

    private function eligibleEmployees(): Builder
    {
        return Employee::query()
            ->where('is_active', true)
            ->whereHas(
                'departmentAssignment.department',
                function (Builder $query) {
                    $query
                        ->where('code', 'KITCHEN')
                        ->where('is_active', true);
                }
            );
    }

    public function data(string $date): array
    {
        $currentDate = $this->calendar->currentDate();

        $schedule = $this->calendar->scheduleFor(
            $date
        );

        $roster = KitchenShiftRoster::query()
            ->with([
                'assignments',
                'scheduleVersion.windows',
            ])
            ->whereDate('operational_date', $date)
            ->first();

        $requiresReview = $roster !== null
            && (
                ! $schedule
                || (int) $roster->shift_schedule_version_id
                    !== (int) $schedule->id
            );

        return [
            'operational_date' => $date,

            'current_operational_date' => $currentDate,

            'schedule' => $this->calendar->schedulePayload(
                $schedule
            ),

            'roster' => $roster,

            'revision' => $roster?->revision ?? 0,

            'requires_review' => $requiresReview,

            'can_edit' => $schedule !== null
                && $date >= $currentDate,

            'employees' => $this->eligibleEmployees()
                ->orderBy('name')
                ->orderBy('id')
                ->get([
                'id',
                'employee_code',
                'name',
                'is_active',
            ]),
        ];
    }

    public function save(
        Request $request,
        User $actor
    ): array {
        $data = $request->validate([
            'operational_date' => [
                'required',
                'date_format:Y-m-d',
            ],

            'schedule_version_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'revision' => [
                'required',
                'integer',
                'min:0',
            ],

            'assignments' => [
                'present',
                'array',
                'list',
                'max:500',
            ],

            'assignments.*' => [
                'required',
                'array:window_id,employee_id',
            ],

            'assignments.*.window_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'assignments.*.employee_id' => [
                'required',
                'integer',
                'min:1',
            ],
        ]);

        $date = $data['operational_date'];

        return DB::transaction(function () use (
            $data,
            $date,
            $actor
        ) {
            /*
             * Gunakan penguncian master shift
             * seperti ShiftSettingsService.
             */
            Shift::query()
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($date < $this->calendar->currentDate()) {
                $this->fail(
                    'operational_date',
                    'Jadwal petugas tanggal lampau tidak dapat diubah.'
                );
            }

            $schedule = $this->calendar
                ->scheduleFor($date);

            if (! $schedule) {
                $this->fail(
                    'schedule_version_id',
                    'Belum ada konfigurasi shift yang berlaku pada tanggal ini.'
                );
            }

            if (
                (int) $schedule->id
                !== (int) $data['schedule_version_id']
            ) {
                $this->fail(
                    'schedule_version_id',
                    'Konfigurasi shift telah berubah. Muat ulang jadwal petugas.'
                );
            }

            $roster = KitchenShiftRoster::query()
                ->whereDate(
                    'operational_date',
                    $date
                )
                ->lockForUpdate()
                ->first();

            if (
                (int) ($roster?->revision ?? 0)
                !== (int) $data['revision']
            ) {
                $this->fail(
                    'revision',
                    'Jadwal petugas telah diperbarui. Muat ulang sebelum menyimpan.'
                );
            }

            $windows = $schedule->windows
                ->keyBy('id');

            $employeeIds = collect(
                $data['assignments']
            )
                ->pluck('employee_id')
                ->unique()
                ->values()
                ->all();

            $employees = $this->eligibleEmployees()
                ->whereIn('id', $employeeIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $desired = [];

            $employeePeriods = [];

            foreach (
                $data['assignments'] as $index => $row
            ) {
                $windowId = (int) $row['window_id'];

                $employeeId = (int) $row['employee_id'];

                $window = $windows->get(
                    $windowId
                );

                if (! $window) {
                    $this->fail(
                        "assignments.{$index}.window_id",
                        'Shift tidak termasuk dalam konfigurasi yang berlaku.'
                    );
                }

                $employee = $employees->get(
                    $employeeId
                );

                if (! $employee) {
                    $this->fail(
                        "assignments.{$index}.employee_id",
                        'Petugas harus aktif dan berasal dari departemen Kitchen.'
                    );
                }

                $key = "{$windowId}:{$employeeId}";

                if (isset($desired[$key])) {
                    $this->fail(
                        "assignments.{$index}.employee_id",
                        "{$employee->name} sudah terdaftar pada shift ini."
                    );
                }

                $start = (int)
                    $window->start_offset_minutes;

                $end = $start
                    + (int) $window->duration_minutes;

                foreach (
                    $employeePeriods[$employeeId] ?? [] as $period
                ) {
                    if (
                        $start < $period['end']
                        && $end > $period['start']
                    ) {
                        $this->fail(
                            "assignments.{$index}.employee_id",
                            "{$employee->name} memiliki jadwal yang bertumpang tindih antara {$period['name']} dan {$window->shift_name}."
                        );
                    }
                }

                $employeePeriods[$employeeId][] = [
                    'start' => $start,

                    'end' => $end,

                    'name' => $window->shift_name,
                ];

                $desired[$key] = [
                    'shift_schedule_window_id' => $windowId,

                    'employee_id' => $employeeId,

                    'employee_code' => $employee->employee_code,

                    'employee_name' => $employee->name,
                ];
            }

            /*
             * Semua validasi selesai.
             * Baru simpan roster dan penempatan petugas.
             */

            if (! $roster) {
                $roster = KitchenShiftRoster::create([
                    'operational_date' => $date,

                    'shift_schedule_version_id' => $schedule->id,

                    'revision' => 1,

                    'created_by' => $actor->id,

                    'updated_by' => $actor->id,
                ]);
            } else {
                $versionChanged =
                    (int) $roster->shift_schedule_version_id
                    !== (int) $schedule->id;

                if ($versionChanged) {
                    $roster->assignments()->delete();
                }

                $roster->update([
                    'shift_schedule_version_id' => $schedule->id,

                    'revision' => $roster->revision + 1,

                    'updated_by' => $actor->id,
                ]);
            }

            $existing = $roster->assignments()
                ->get()
                ->keyBy(
                    fn ($assignment) => $assignment->shift_schedule_window_id
                        .':'
                        .$assignment->employee_id
                );

            foreach (
                $existing as $key => $assignment
            ) {
                if (! isset($desired[$key])) {
                    $assignment->delete();
                }
            }

            foreach (
                $desired as $key => $assignment
            ) {
                if (! $existing->has($key)) {
                    $roster->assignments()->create(
                        $assignment
                    );
                }
            }

            return $this->data($date);
        }, 3);
    }

    private function fail(
        string $field,
        string $message
    ): never {
        throw ValidationException::withMessages([
            $field => $message,
        ]);
    }
}
