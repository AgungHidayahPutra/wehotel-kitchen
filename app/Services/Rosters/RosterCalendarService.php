<?php

namespace App\Services\Rosters;

use App\Models\ShiftScheduleVersion;
use App\Services\Shifts\ShiftClock;

class RosterCalendarService
{
    public function currentDate(): string
    {
        $local = ShiftClock::local(now());

        $firstPublished = ShiftScheduleVersion::query()
            ->whereNotNull('published_at')
            ->orderBy('effective_from')
            ->first();

        if (! $firstPublished) {
            return $local->format('Y-m-d');
        }

        return ShiftClock::operationalDate(
            $local,
            $firstPublished->day_start_minutes
        );
    }

    public function scheduleFor(
        string $date
    ): ?ShiftScheduleVersion {
        return ShiftScheduleVersion::query()
            ->with('windows')
            ->whereNotNull('published_at')
            ->whereDate('effective_from', '<=', $date)
            ->orderByDesc('effective_from')
            ->first();
    }

    public function schedulePayload(
        ?ShiftScheduleVersion $version
    ): ?array {
        if (! $version) {
            return null;
        }

        return array_replace(
            $version->toArray(),
            [
                'effective_from' => $version->effective_from->toDateString(),
            ]
        );
    }
}
