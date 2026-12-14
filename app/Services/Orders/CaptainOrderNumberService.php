<?php

namespace App\Services\Orders;

use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CaptainOrderNumberService
{
    public function next(
        CarbonInterface $orderedAt
    ): array {
        /*
         * Pemanggilan wajib berada di dalam
         * transaction Captain Order.
         */

        $local = $orderedAt->copy()
            ->setTimezone('Asia/Jakarta');

        $date = $local->toDateString();

        $timestamp = $local->toDateTimeString();

        /*
         * Buat counter apabila belum tersedia.
         *
         * Jika tanggal sudah tersedia,
         * last_number tidak boleh di-reset.
         */

        DB::table('captain_order_counters')
            ->upsert(
                [
                    [
                        'co_date' => $date,

                        'last_number' => 0,

                        'created_at' => $timestamp,

                        'updated_at' => $timestamp,
                    ],
                ],
                ['co_date'],
                ['updated_at']
            );

        $counter = DB::table(
            'captain_order_counters'
        )
            ->where('co_date', $date)
            ->lockForUpdate()
            ->first();

        if (
            ! $counter
            || (int) $counter->last_number
                >= 4294967295
        ) {
            throw ValidationException::withMessages([
                'co_number' => 'Nomor Captain Order tidak dapat dibuat.',
            ]);
        }

        $sequence =
            (int) $counter->last_number + 1;

        DB::table('captain_order_counters')
            ->where('co_date', $date)
            ->update([
                'last_number' => $sequence,

                'updated_at' => $timestamp,
            ]);

        return [
            'co_date' => $date,

            'sequence' => $sequence,

            'co_number' => sprintf(
                'CO-%s-%04d',
                $local->format('Ymd'),
                $sequence
            ),
        ];
    }
}
