<?php

namespace App\Services\Shifts;

use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;

class ShiftClock
{
    public const TIMEZONE = 'Asia/Jakarta';

    public const DAY_MINUTES = 1440;

    public static function local(
        DateTimeInterface $dateTime
    ): DateTimeImmutable {
        return DateTimeImmutable::createFromInterface(
            $dateTime
        )->setTimezone(
            new DateTimeZone(self::TIMEZONE)
        );
    }

    public static function toMinutes(
        string $time
    ): int {
        [$hour, $minute] = explode(':', $time);

        return ((int) $hour * 60)
            + (int) $minute;
    }

    public static function toTime(
        int $minutes
    ): string {
        $minutes = (
            ($minutes % self::DAY_MINUTES)
            + self::DAY_MINUTES
        ) % self::DAY_MINUTES;

        return sprintf(
            '%02d:%02d',
            intdiv($minutes, 60),
            $minutes % 60
        );
    }

    public static function offset(
        int $minutes,
        int $dayStart
    ): int {
        return (
            $minutes - $dayStart
            + self::DAY_MINUTES
        ) % self::DAY_MINUTES;
    }

    public static function duration(
        int $start,
        int $end
    ): int {
        return (
            $end - $start
            + self::DAY_MINUTES
        ) % self::DAY_MINUTES;
    }

    public static function minuteOfDay(
        DateTimeInterface $dateTime
    ): int {
        return self::toMinutes(
            self::local($dateTime)->format('H:i')
        );
    }

    public static function operationalDate(
        DateTimeInterface $dateTime,
        int $dayStart
    ): string {
        $local = self::local($dateTime);

        if (self::minuteOfDay($local) < $dayStart) {
            $local = $local->modify('-1 day');
        }

        return $local->format('Y-m-d');
    }
}
