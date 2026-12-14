<?php

namespace App\Services\Orders;

use Carbon\CarbonImmutable;

class HistoryDateRange
{
    private const TIMEZONE = 'Asia/Jakarta';

    /*
    |--------------------------------------------------------------------------
    | Validation Rules
    |--------------------------------------------------------------------------
    */

    public static function rules(): array
    {
        return [
            'period' => [
                'nullable',
                'string',
                'in:all,today,yesterday,last_7_days,this_month,custom',
            ],

            'date_from' => [
                'exclude_unless:period,custom',
                'required',
                'date_format:Y-m-d',
            ],

            'date_to' => [
                'exclude_unless:period,custom',
                'required',
                'date_format:Y-m-d',
                'after_or_equal:date_from',
            ],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Resolve Calendar Date Range
    |--------------------------------------------------------------------------
    */

    public static function resolve(
        array $filters
    ): ?array {
        $period = $filters['period'] ?? 'all';

        $today = now(self::TIMEZONE)
            ->toImmutable()
            ->startOfDay();

        return match ($period) {
            'today' => [
                'from' => $today->toDateString(),
                'to' => $today->toDateString(),
            ],

            'yesterday' => [
                'from' => $today
                    ->subDay()
                    ->toDateString(),

                'to' => $today
                    ->subDay()
                    ->toDateString(),
            ],

            'last_7_days' => [
                'from' => $today
                    ->subDays(6)
                    ->toDateString(),

                'to' => $today->toDateString(),
            ],

            'this_month' => [
                'from' => $today
                    ->startOfMonth()
                    ->toDateString(),

                'to' => $today
                    ->endOfMonth()
                    ->toDateString(),
            ],

            'custom' => [
                'from' => $filters['date_from'],
                'to' => $filters['date_to'],
            ],

            default => null,
        };
    }

    /*
    |--------------------------------------------------------------------------
    | Resolve Session Datetime Boundaries
    |--------------------------------------------------------------------------
    */

    public static function sessionBounds(
        array $range
    ): array {
        $storageTimezone =
            config('app.timezone', 'Asia/Jakarta');

        $start = CarbonImmutable::parse(
            $range['from'],
            self::TIMEZONE
        )->startOfDay();

        $endExclusive = CarbonImmutable::parse(
            $range['to'],
            self::TIMEZONE
        )
            ->startOfDay()
            ->addDay();

        return [
            'start' => $start
                ->setTimezone($storageTimezone)
                ->format('Y-m-d H:i:s'),

            'end_exclusive' => $endExclusive
                ->setTimezone($storageTimezone)
                ->format('Y-m-d H:i:s'),
        ];
    }
}
