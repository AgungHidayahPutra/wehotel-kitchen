<?php

namespace App\Services\Shifts;

use App\Models\ShiftScheduleVersion;
use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;
use LogicException;

class ReportingShiftResolver
{
    public function resolve(
        DateTimeInterface $dateTime
    ): ?array {
        $firstPublished = ShiftScheduleVersion::query()
            ->whereNotNull('published_at')
            ->orderBy('effective_from')
            ->first();

        if (! $firstPublished) {
            return null;
        }

        $local = ShiftClock::local($dateTime);

        $dayStart =
            $firstPublished->day_start_minutes;

        $operationalDate =
            ShiftClock::operationalDate(
                $local,
                $dayStart
            );

        $version = ShiftScheduleVersion::query()
            ->whereNotNull('published_at')
            ->whereDate(
                'effective_from',
                '<=',
                $operationalDate
            )
            ->orderByDesc('effective_from')
            ->first();

        if (! $version) {
            return null;
        }

        if ($version->day_start_minutes !== $dayStart) {
            throw new LogicException(
                'Inconsistent operational day configuration.'
            );
        }

        $minute = ShiftClock::minuteOfDay(
            $local
        );

        $offset = ShiftClock::offset(
            $minute,
            $dayStart
        );

        $matches = $version->windows()
            ->where('is_reporting', true)
            ->get()
            ->filter(
                fn ($window) => $offset >=
                        $window->start_offset_minutes &&
                    $offset <
                        $window->endOffsetMinutes()
            )
            ->values();

        if ($matches->count() !== 1) {
            throw new LogicException(
                'Invalid published reporting shift configuration.'
            );
        }

        $window = $matches->first();

        $operationalStart = new DateTimeImmutable(
            $operationalDate.' 00:00:00',
            new DateTimeZone(
                ShiftClock::TIMEZONE
            )
        );

        $operationalStart =
            $operationalStart->modify(
                "+{$dayStart} minutes"
            );

        $startOffset =
            $window->start_offset_minutes;

        $endOffset =
            $window->endOffsetMinutes();

        $shiftStartsAt =
            $operationalStart->modify(
                "+{$startOffset} minutes"
            );

        $shiftEndsAt =
            $operationalStart->modify(
                "+{$endOffset} minutes"
            );

        return [
            'shift_id' => $window->shift_id,

            'schedule_version_id' => $version->id,

            'schedule_window_id' => $window->id,

            'shift_code' => $window->shift_code,

            'shift_name' => $window->shift_name,

            'operational_date' => $operationalDate,

            'starts_at' => $shiftStartsAt->format(DATE_ATOM),

            'ends_at' => $shiftEndsAt->format(DATE_ATOM),

            'recorded_at' => $local->format(DATE_ATOM),

            'timezone' => ShiftClock::TIMEZONE,
        ];
    }
}
