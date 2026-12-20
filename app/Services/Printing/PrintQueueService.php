<?php

namespace App\Services\Printing;

use App\Models\PrintJob;
use App\Models\PrintJobAttempt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

class PrintQueueService
{
    /*
    |--------------------------------------------------------------------------
    | Claim Configuration
    |--------------------------------------------------------------------------
    */

    private const CLAIM_DURATION_SECONDS = 120;

    /*
    |--------------------------------------------------------------------------
    | Claim Next Print Job
    |--------------------------------------------------------------------------
    */

    public function claimNext(
        string $destination,
        string $gatewayId,
        string $driverMode,
        ?string $printerName = null
    ): ?array {
        /*
         * Validate print destination.
         */

        if (! in_array($destination, [
            PrintJob::DESTINATION_RESTO,
            PrintJob::DESTINATION_KITCHEN,
        ], true)) {
            throw new InvalidArgumentException(
                'Invalid print destination.'
            );
        }

        /*
         * Validate gateway identity.
         */

        $gatewayId = trim($gatewayId);

        if (
            $gatewayId === ''
            || mb_strlen($gatewayId) > 100
        ) {
            throw new InvalidArgumentException(
                'Invalid gateway ID.'
            );
        }

        /*
         * Validate driver mode.
         */

        if (! in_array($driverMode, [
            PrintJobAttempt::DRIVER_SIMULATION,
            PrintJobAttempt::DRIVER_WINDOWS,
            PrintJobAttempt::DRIVER_ESCPOS_USB,
            PrintJobAttempt::DRIVER_ESCPOS_LAN,
        ], true)) {
            throw new InvalidArgumentException(
                'Invalid print driver mode.'
            );
        }

        if ($printerName !== null) {
            $printerName = trim($printerName);

            if (
                $printerName === ''
                || mb_strlen($printerName) > 191
            ) {
                throw new InvalidArgumentException(
                    'Invalid printer name.'
                );
            }
        }

        /*
         * Claim print job atomically.
         */

        return DB::transaction(function () use (
            $destination,
            $gatewayId,
            $driverMode,
            $printerName
        ) {
            $now = now();

            /*
             * Select the oldest available print job.
             *
             * lockForUpdate prevents another gateway
             * from claiming the same job concurrently.
             */

            $job = PrintJob::query()
                ->where(
                    'destination',
                    $destination
                )
                ->where(
                    'status',
                    PrintJob::STATUS_QUEUED
                )
                ->where(
                    'available_at',
                    '<=',
                    $now
                )
                ->orderBy('available_at')
                ->orderBy('id')
                ->lockForUpdate()
                ->first();

            /*
             * No available print jobs.
             */

            if (! $job) {
                return null;
            }

            /*
             * Generate new print attempt.
             */

            $attemptNumber =
                $job->attempt_count + 1;

            $claimToken =
                (string) Str::uuid();

            $claimExpiresAt = $now
                ->copy()
                ->addSeconds(
                    self::CLAIM_DURATION_SECONDS
                );

            /*
             * Update print job state.
             */

            $job->update([
                'status' => PrintJob::STATUS_CLAIMED,

                'attempt_count' => $attemptNumber,

                'claim_expires_at' => $claimExpiresAt,

                'finished_at' => null,

                'last_error' => null,
            ]);

            /*
             * Store attempt history.
             */

            $attempt = $job->attempts()->create([
                'attempt_number' => $attemptNumber,

                'gateway_id' => $gatewayId,

                'claim_token' => $claimToken,

                'driver_mode' => $driverMode,

                'printer_name' => $printerName,

                'status' => PrintJobAttempt::STATUS_CLAIMED,

                'started_at' => $now,

                'dispatch_started_at' => null,

                'finished_at' => null,

                'spooler_job_id' => null,

                'error_code' => null,

                'error_message' => null,
            ]);

            /*
             * Return the immutable receipt snapshot
             * to the authenticated gateway.
             */

            return [
                'job_id' => $job->id,

                'captain_order_id' => $job->captain_order_id,

                'destination' => $job->destination,

                'copy_number' => $job->copy_number,

                'status' => $job->status,

                'payload_version' => $job->payload_version,

                'payload' => $job->payload,

                'attempt_id' => $attempt->id,

                'attempt_number' => $attemptNumber,

                'claim_token' => $claimToken,

                'claim_expires_at' => $claimExpiresAt
                    ->toIso8601String(),
            ];
        }, 3);
    }
}
