<?php

namespace App\Services\Shifts;

use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ShiftScheduleService
{
    public function saveDraft(
        Request $request,
        User $actor,
        ?int $id = null
    ): ShiftScheduleVersion {
        try {
            return DB::transaction(function () use (
                $request,
                $actor,
                $id
            ) {
                $shifts = $this->lockShifts();

                $version = $id !== null
                    ? ShiftScheduleVersion::query()
                        ->lockForUpdate()
                        ->findOrFail($id)
                    : new ShiftScheduleVersion;

                $this->ensureDraft($version);

                $data = $this->validateDraft(
                    $request,
                    $version
                );

                $dayStart = ShiftClock::toMinutes(
                    $data['day_start']
                );

                $windows = $this->buildWindows(
                    $data['windows'],
                    $shifts,
                    $dayStart
                );

                $version->fill([
                    'name' => trim($data['name']),

                    'effective_from' => $data['effective_from'],

                    'day_start_minutes' => $dayStart,

                    'notes' => $data['notes'] ?? null,
                ]);

                if (! $version->exists) {
                    $version->created_by = $actor->id;
                }

                $version->save();

                $version->windows()->delete();

                $version->windows()->createMany(
                    $windows
                );

                return $version->load('windows');
            }, 3);
        } catch (
            UniqueConstraintViolationException $exception
        ) {
            $this->fail(
                'effective_from',
                'Tanggal berlaku sudah digunakan.'
            );
        }
    }

    public function publish(
        User $actor,
        int $id
    ): ShiftScheduleVersion {
        return DB::transaction(function () use (
            $actor,
            $id
        ) {
            $shifts = $this->lockShifts();

            $version = ShiftScheduleVersion::query()
                ->lockForUpdate()
                ->findOrFail($id);

            $this->ensureDraft($version);

            $latestPublished = ShiftScheduleVersion::query()
                ->whereNotNull('published_at')
                ->orderByDesc('effective_from')
                ->lockForUpdate()
                ->first();

            $this->validatePublicationDate(
                $version,
                $latestPublished
            );

            $windows = $version->windows()
                ->lockForUpdate()
                ->get();

            $this->validateCoverage($windows);

            foreach ($windows as $window) {
                $shift = $shifts->find(
                    $window->shift_id
                );

                if (! $shift || ! $shift->is_active) {
                    $this->fail(
                        'windows',
                        'Konfigurasi mengandung shift nonaktif.'
                    );
                }

                // Capture the current master identity
                // before freezing the published schedule.
                $window->update([
                    'shift_code' => $shift->code,
                    'shift_name' => $shift->name,
                ]);
            }

            $version->forceFill([
                'published_by' => $actor->id,

                'published_at' => now(),
            ])->save();

            return $version->load('windows');
        }, 3);
    }

    private function lockShifts(): Collection
    {
        $shifts = Shift::query()
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        if ($shifts->isEmpty()) {
            $this->fail(
                'windows',
                'Master shift belum tersedia.'
            );
        }

        return $shifts;
    }

    private function ensureDraft(
        ShiftScheduleVersion $version
    ): void {
        if ($version->isPublished()) {
            $this->fail(
                'schedule',
                'Konfigurasi yang sudah dipublikasikan tidak dapat diubah.'
            );
        }
    }

    private function validateDraft(
        Request $request,
        ShiftScheduleVersion $version
    ): array {
        $uniqueDate = Rule::unique(
            'shift_schedule_versions',
            'effective_from'
        );

        if ($version->exists) {
            $uniqueDate->ignore($version);
        }

        return $request->validate([
            'name' => [
                'required',
                'string',
                'max:150',
            ],

            'effective_from' => [
                'required',
                'date_format:Y-m-d',
                $uniqueDate,
            ],

            'day_start' => [
                'required',
                'date_format:H:i',
            ],

            'notes' => [
                'nullable',
                'string',
                'max:500',
            ],

            'windows' => [
                'present',
                'array',
                'list',
                'max:50',
            ],

            'windows.*' => [
                'required',
                'array:shift_id,start_time,end_time,is_reporting',
            ],

            'windows.*.shift_id' => [
                'required',
                'integer',
                'distinct',
                'exists:shifts,id',
            ],

            'windows.*.start_time' => [
                'required',
                'date_format:H:i',
            ],

            'windows.*.end_time' => [
                'required',
                'date_format:H:i',
            ],

            'windows.*.is_reporting' => [
                'required',
                'boolean',
            ],
        ], [
            'effective_from.unique' => 'Tanggal berlaku sudah digunakan.',

            'windows.*.shift_id.distinct' => 'Satu shift hanya boleh muncul sekali dalam konfigurasi.',
        ]);
    }

    private function buildWindows(
        array $rows,
        Collection $shifts,
        int $dayStart
    ): array {
        $windows = [];

        foreach ($rows as $index => $row) {
            $shift = $shifts->find(
                (int) $row['shift_id']
            );

            if (! $shift || ! $shift->is_active) {
                $this->fail(
                    "windows.{$index}.shift_id",
                    'Pilih shift yang masih aktif.'
                );
            }

            $start = ShiftClock::toMinutes(
                $row['start_time']
            );

            $end = ShiftClock::toMinutes(
                $row['end_time']
            );

            $duration = ShiftClock::duration(
                $start,
                $end
            );

            $offset = ShiftClock::offset(
                $start,
                $dayStart
            );

            if ($duration === 0) {
                $this->fail(
                    "windows.{$index}.end_time",
                    'Jam mulai dan selesai tidak boleh sama.'
                );
            }

            if (
                $offset + $duration >
                ShiftClock::DAY_MINUTES
            ) {
                $this->fail(
                    "windows.{$index}.end_time",
                    'Shift tidak boleh melewati akhir hari operasional.'
                );
            }

            $windows[] = [
                'shift_id' => $shift->id,

                'shift_code' => $shift->code,

                'shift_name' => $shift->name,

                'start_offset_minutes' => $offset,

                'duration_minutes' => $duration,

                'is_reporting' => (bool) $row['is_reporting'],
            ];
        }

        return $windows;
    }

    private function validatePublicationDate(
        ShiftScheduleVersion $version,
        ?ShiftScheduleVersion $latest
    ): void {
        $effectiveDate =
            $version->effective_from->toDateString();

        $today = ShiftClock::operationalDate(
            now(),
            $version->day_start_minutes
        );

        if ($latest === null) {
            if ($effectiveDate < $today) {
                $this->fail(
                    'effective_from',
                    'Jadwal pertama tidak boleh berlaku sebelum tanggal operasional saat ini.'
                );
            }

            return;
        }

        if (
            $version->day_start_minutes !==
            $latest->day_start_minutes
        ) {
            $this->fail(
                'day_start',
                'Awal hari operasional harus sama dengan konfigurasi sebelumnya.'
            );
        }

        if (
            $effectiveDate <= $today ||
            $effectiveDate <=
                $latest->effective_from->toDateString()
        ) {
            $this->fail(
                'effective_from',
                'Versi baru harus berlaku setelah tanggal operasional saat ini dan versi terakhir.'
            );
        }
    }

    private function validateCoverage(
        Collection $windows
    ): void {
        foreach ($windows as $window) {
            if (
                $window->start_offset_minutes < 0 ||
                $window->start_offset_minutes >=
                    ShiftClock::DAY_MINUTES ||
                $window->duration_minutes <= 0 ||
                $window->endOffsetMinutes() >
                    ShiftClock::DAY_MINUTES
            ) {
                $this->fail(
                    'windows',
                    'Rentang waktu shift tidak valid.'
                );
            }
        }

        $reporting = $windows
            ->where('is_reporting', true)
            ->sortBy('start_offset_minutes')
            ->values();

        if ($reporting->isEmpty()) {
            $this->fail(
                'windows',
                'Minimal harus tersedia shift pelaporan.'
            );
        }

        $cursor = 0;

        foreach ($reporting as $window) {
            $start = $window->start_offset_minutes;

            if ($start < $cursor) {
                $this->fail(
                    'windows',
                    'Terdapat shift pelaporan yang bertumpang tindih.'
                );
            }

            if ($start > $cursor) {
                $this->fail(
                    'windows',
                    'Terdapat jam yang belum memiliki shift pelaporan.'
                );
            }

            $cursor = $window->endOffsetMinutes();
        }

        if ($cursor !== ShiftClock::DAY_MINUTES) {
            $this->fail(
                'windows',
                'Shift pelaporan harus mencakup seluruh 24 jam.'
            );
        }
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
