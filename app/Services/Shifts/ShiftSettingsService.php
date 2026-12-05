<?php

namespace App\Services\Shifts;

use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ShiftSettingsService
{
    public function __construct(
        private readonly ShiftMasterService $masterService,
        private readonly ShiftScheduleService $scheduleService
    ) {}

    public static function signature(
        Collection $shifts
    ): string {
        $records = $shifts
            ->sortBy('id')
            ->map(fn (Shift $shift) => [
                $shift->id,
                $shift->code,
                $shift->name,
                $shift->is_active,
            ])
            ->values()
            ->all();

        return hash(
            'sha256',
            json_encode(
                $records,
                JSON_THROW_ON_ERROR
            )
        );
    }

    public function save(
        Request $request,
        User $actor
    ): array {
        $data = $request->validate([
            'master_signature' => [
                'required',
                'string',
                'size:64',
            ],

            'base_version_id' => [
                'present',
                'nullable',
                'integer',
            ],

            'effective_from' => [
                'required',
                'date_format:Y-m-d',
            ],

            'day_start' => [
                'required',
                'date_format:H:i',
            ],

            'rows' => [
                'required',
                'array',
                'list',
                'min:1',
                'max:100',
            ],

            'rows.*' => [
                'required',
                'array:id,code,name,enabled,start_time,end_time,is_reporting',
            ],

            'rows.*.id' => [
                'present',
                'nullable',
                'integer',
            ],

            'rows.*.code' => [
                'required',
                'string',
                'alpha_dash:ascii',
                'max:30',
                'distinct:ignore_case',
            ],

            'rows.*.name' => [
                'required',
                'string',
                'max:100',
            ],

            'rows.*.enabled' => [
                'required',
                'boolean',
            ],

            'rows.*.start_time' => [
                'nullable',
                'date_format:H:i',
            ],

            'rows.*.end_time' => [
                'nullable',
                'date_format:H:i',
            ],

            'rows.*.is_reporting' => [
                'required',
                'boolean',
            ],
        ]);

        return DB::transaction(function () use (
            $data,
            $actor
        ) {
            $shifts = Shift::query()
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if (! hash_equals(
                self::signature($shifts),
                $data['master_signature']
            )) {
                $this->fail(
                    'settings',
                    'Master shift telah berubah. Muat ulang halaman terlebih dahulu.'
                );
            }

            $latest = ShiftScheduleVersion::query()
                ->whereNotNull('published_at')
                ->orderByDesc('effective_from')
                ->lockForUpdate()
                ->first();

            if (
                (int) ($latest?->id ?? 0) !==
                (int) ($data['base_version_id'] ?? 0)
            ) {
                $this->fail(
                    'settings',
                    'Versi jadwal telah berubah. Muat ulang halaman terlebih dahulu.'
                );
            }

            $existingIds = $shifts->modelKeys();

            $submittedIds = [];

            foreach ($data['rows'] as $row) {
                if ($row['id'] !== null) {
                    $submittedIds[] = (int) $row['id'];
                }
            }

            sort($existingIds);
            sort($submittedIds);

            if ($existingIds !== $submittedIds) {
                $this->fail(
                    'settings',
                    'Daftar master shift tidak sesuai dengan database.'
                );
            }

            $dayStart = ShiftClock::toMinutes(
                $data['day_start']
            );

            $windows = [];

            $snapshot = [];

            foreach ($data['rows'] as $index => $row) {
                $enabled = (bool) $row['enabled'];

                if (
                    $enabled &&
                    (
                        empty($row['start_time']) ||
                        empty($row['end_time'])
                    )
                ) {
                    $this->fail(
                        "rows.{$index}.start_time",
                        "{$row['name']}: jam masuk dan pulang wajib diisi."
                    );
                }

                try {
                    $shift = $this->masterService->save(
                        Request::create('/', 'POST', [
                            'code' => $row['code'],

                            'name' => $row['name'],

                            'is_active' => $enabled,
                        ]),

                        $row['id'] !== null
                            ? (int) $row['id']
                            : null
                    );
                } catch (
                    ValidationException $exception
                ) {
                    $message = $exception
                        ->validator
                        ->errors()
                        ->first();

                    $this->fail(
                        "rows.{$index}.code",
                        "{$row['name']}: {$message}"
                    );
                }

                if (! $enabled) {
                    continue;
                }

                $windows[] = [
                    'shift_id' => $shift->id,

                    'start_time' => $row['start_time'],

                    'end_time' => $row['end_time'],

                    'is_reporting' => (bool) $row['is_reporting'],
                ];

                $start = ShiftClock::toMinutes(
                    $row['start_time']
                );

                $end = ShiftClock::toMinutes(
                    $row['end_time']
                );

                $snapshot[] = [
                    'shift_id' => (int) $shift->id,

                    'shift_code' => $shift->code,

                    'shift_name' => $shift->name,

                    'start_offset_minutes' => ShiftClock::offset(
                        $start,
                        $dayStart
                    ),

                    'duration_minutes' => ShiftClock::duration(
                        $start,
                        $end
                    ),

                    'is_reporting' => (bool) $row['is_reporting'],
                ];
            }

            if (empty($windows)) {
                $this->fail(
                    'windows',
                    'Minimal harus tersedia shift yang digunakan.'
                );
            }

            /*
            |--------------------------------------------------------------------------
            | Prevent Duplicate Schedule Versions
            |--------------------------------------------------------------------------
            */

            if (
                $latest &&
                $this->hasIdenticalSchedule(
                    $latest,
                    $dayStart,
                    $snapshot
                )
            ) {
                $updatedShifts = Shift::query()
                    ->orderBy('id')
                    ->get();

                $masterChanged = ! hash_equals(
                    $data['master_signature'],
                    self::signature($updatedShifts)
                );

                if (! $masterChanged) {
                    $this->fail(
                        'settings',
                        'Tidak ada perubahan pengaturan shift. Jadwal baru tidak perlu dibuat.'
                    );
                }

                /*
                 * Master-only changes do not create
                 * an identical schedule version.
                 */

                return [
                    'version' => $latest->load('windows'),

                    'schedule_changed' => false,
                ];
            }

            /*
            |--------------------------------------------------------------------------
            | Create and Publish New Schedule
            |--------------------------------------------------------------------------
            */

            $version = $this->scheduleService->saveDraft(
                Request::create('/', 'POST', [
                    'name' => 'Jadwal Kitchen - '
                        .$data['effective_from'],

                    'effective_from' => $data['effective_from'],

                    'day_start' => $data['day_start'],

                    'notes' => 'Dibuat melalui Pengaturan Shift.',

                    'windows' => $windows,
                ]),

                $actor
            );

            $published = $this->scheduleService->publish(
                $actor,
                $version->id
            );

            return [
                'version' => $published,

                'schedule_changed' => true,
            ];
        }, 3);
    }

    private function hasIdenticalSchedule(
        ShiftScheduleVersion $version,
        int $dayStart,
        array $snapshot
    ): bool {
        if (
            $version->day_start_minutes !== $dayStart
        ) {
            return false;
        }

        $existing = $version->windows()
            ->get()
            ->map(fn ($window) => [
                'shift_id' => (int) $window->shift_id,

                'shift_code' => $window->shift_code,

                'shift_name' => $window->shift_name,

                'start_offset_minutes' => (int) $window->start_offset_minutes,

                'duration_minutes' => (int) $window->duration_minutes,

                'is_reporting' => (bool) $window->is_reporting,
            ])
            ->all();

        return $this->normalizeSnapshot($existing)
            === $this->normalizeSnapshot($snapshot);
    }

    private function normalizeSnapshot(
        array $snapshot
    ): array {
        return collect($snapshot)
            ->sortBy('shift_id')
            ->values()
            ->all();
    }

    public function deleteShift(
        int $id
    ): void {
        DB::transaction(function () use ($id) {
            $shifts = Shift::query()
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $shift = $shifts->find($id);

            abort_unless($shift, 404);

            if ($shift->scheduleWindows()->exists()) {
                $this->fail(
                    'delete',
                    'Shift sudah digunakan dalam konfigurasi. Nonaktifkan shift atau hapus draft terkait terlebih dahulu.'
                );
            }

            $shift->delete();
        }, 3);
    }

    public function deleteDraft(
        int $id
    ): void {
        DB::transaction(function () use ($id) {
            Shift::query()
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $version = ShiftScheduleVersion::query()
                ->lockForUpdate()
                ->findOrFail($id);

            if ($version->isPublished()) {
                $this->fail(
                    'delete',
                    'Jadwal yang sudah dipublikasikan tidak dapat dihapus.'
                );
            }

            $version->windows()->delete();

            $version->delete();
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
