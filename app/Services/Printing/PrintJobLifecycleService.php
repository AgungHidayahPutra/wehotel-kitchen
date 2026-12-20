<?php

namespace App\Services\Printing;

use App\Models\PrintJob;
use App\Models\PrintJobAttempt;
use Illuminate\Support\Facades\DB;

class PrintJobLifecycleService
{
    private const DISPATCH_DURATION_SECONDS = 300;

    /*
    |--------------------------------------------------------------------------
    | Start Dispatch
    |--------------------------------------------------------------------------
    */

    public function startDispatch(
        int $jobId,
        array $gateway,
        string $claimToken
    ): array {
        return $this->withClaim(
            $jobId,
            $gateway,
            $claimToken,
            function (PrintJob $job, PrintJobAttempt $attempt) {

                if (
                    $job->status === PrintJob::STATUS_DISPATCHING
                    && $attempt->status === PrintJobAttempt::STATUS_DISPATCHING
                ) {
                    $this->ensureNotExpired($job);

                    return $this->result(
                        $job,
                        $attempt,
                        replayed: true,
                        mayDispatch: false
                    );
                }

                abort_unless(
                    $job->status === PrintJob::STATUS_CLAIMED
                    && $attempt->status === PrintJobAttempt::STATUS_CLAIMED,
                    409,
                    'Print job cannot start dispatch.'
                );

                $this->ensureNotExpired($job);

                $now = now();

                $job->update([
                    'status' => PrintJob::STATUS_DISPATCHING,

                    'claim_expires_at' => $now->copy()
                        ->addSeconds(
                            self::DISPATCH_DURATION_SECONDS
                        ),
                ]);

                $attempt->update([
                    'status' => PrintJobAttempt::STATUS_DISPATCHING,

                    'dispatch_started_at' => $now,
                ]);

                return $this->result(
                    $job,
                    $attempt,
                    replayed: false,
                    mayDispatch: true
                );
            }
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Complete Print Job
    |--------------------------------------------------------------------------
    */

    public function complete(
        int $jobId,
        array $gateway,
        string $claimToken,
        ?string $spoolerJobId = null
    ): array {
        return $this->withClaim(
            $jobId,
            $gateway,
            $claimToken,
            function (
                PrintJob $job,
                PrintJobAttempt $attempt
            ) use ($spoolerJobId) {

                $isSimulation = $attempt->isSimulation();

                $jobStatus = $isSimulation
                    ? PrintJob::STATUS_SIMULATED
                    : PrintJob::STATUS_DISPATCHED;

                $attemptStatus = $isSimulation
                    ? PrintJobAttempt::STATUS_SIMULATED
                    : PrintJobAttempt::STATUS_DISPATCHED;

                /*
                 * Idempotent completion.
                 */

                if (
                    $job->status === $jobStatus
                    && $attempt->status === $attemptStatus
                ) {
                    return $this->result(
                        $job,
                        $attempt,
                        replayed: true
                    );
                }

                abort_unless(
                    $job->status === PrintJob::STATUS_DISPATCHING
                    && $attempt->status === PrintJobAttempt::STATUS_DISPATCHING,
                    409,
                    'Print job is not dispatching.'
                );

                $this->ensureNotExpired($job);

                $now = now();

                $attempt->update([
                    'status' => $attemptStatus,

                    'spooler_job_id' => $isSimulation
                        ? null
                        : $spoolerJobId,

                    'finished_at' => $now,

                    'error_code' => null,

                    'error_message' => null,
                ]);

                $job->update([
                    'status' => $jobStatus,

                    'claim_expires_at' => null,

                    'finished_at' => $now,

                    'last_error' => null,
                ]);

                return $this->result(
                    $job,
                    $attempt
                );
            }
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Report Print Failure
    |--------------------------------------------------------------------------
    */

    public function fail(
        int $jobId,
        array $gateway,
        string $claimToken,
        string $errorCode,
        string $errorMessage
    ): array {
        return $this->withClaim(
            $jobId,
            $gateway,
            $claimToken,
            function (
                PrintJob $job,
                PrintJobAttempt $attempt
            ) use (
                $errorCode,
                $errorMessage
            ) {

                /*
                 * Preserve the first accepted failure report.
                 */

                if (
                    in_array($job->status, [
                        PrintJob::STATUS_FAILED,
                        PrintJob::STATUS_UNCERTAIN,
                    ], true)
                    && $attempt->status === $job->status
                ) {
                    return $this->result(
                        $job,
                        $attempt,
                        replayed: true
                    );
                }

                $beforeDispatch =
                    $job->status === PrintJob::STATUS_CLAIMED
                    && $attempt->status === PrintJobAttempt::STATUS_CLAIMED;

                $duringDispatch =
                    $job->status === PrintJob::STATUS_DISPATCHING
                    && $attempt->status === PrintJobAttempt::STATUS_DISPATCHING;

                abort_unless(
                    $beforeDispatch || $duringDispatch,
                    409,
                    'Print job cannot be marked as failed.'
                );

                $this->ensureNotExpired($job);

                /*
                 * After dispatch begins, printing may
                 * already have occurred.
                 */

                $jobStatus = $beforeDispatch
                    ? PrintJob::STATUS_FAILED
                    : PrintJob::STATUS_UNCERTAIN;

                $attemptStatus = $beforeDispatch
                    ? PrintJobAttempt::STATUS_FAILED
                    : PrintJobAttempt::STATUS_UNCERTAIN;

                $now = now();

                $attempt->update([
                    'status' => $attemptStatus,

                    'error_code' => $errorCode,

                    'error_message' => $errorMessage,

                    'finished_at' => $now,
                ]);

                $job->update([
                    'status' => $jobStatus,

                    'claim_expires_at' => null,

                    'finished_at' => $now,

                    'last_error' => $errorMessage,
                ]);

                return $this->result(
                    $job,
                    $attempt
                );
            }
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Recover Expired Claims
    |--------------------------------------------------------------------------
    */

    public function recoverExpired(
        string $destination
    ): int {
        $jobIds = PrintJob::query()
            ->where('destination', $destination)
            ->whereIn('status', [
                PrintJob::STATUS_CLAIMED,
                PrintJob::STATUS_DISPATCHING,
            ])
            ->whereNotNull('claim_expires_at')
            ->where('claim_expires_at', '<=', now())
            ->orderBy('claim_expires_at')
            ->orderBy('id')
            ->limit(50)
            ->pluck('id');

        $recovered = 0;

        foreach ($jobIds as $jobId) {

            $changed = DB::transaction(
                function () use ($jobId, $destination) {

                    $job = PrintJob::query()
                        ->where('destination', $destination)
                        ->lockForUpdate()
                        ->find($jobId);

                    if (
                        ! $job
                        || ! in_array($job->status, [
                            PrintJob::STATUS_CLAIMED,
                            PrintJob::STATUS_DISPATCHING,
                        ], true)
                        || $job->claim_expires_at === null
                        || $job->claim_expires_at->isFuture()
                    ) {
                        return false;
                    }

                    $attempt = $job->attempts()
                        ->where(
                            'attempt_number',
                            $job->attempt_count
                        )
                        ->lockForUpdate()
                        ->first();

                    /*
                     * Only requeue if dispatch never started.
                     */

                    $safeToRequeue =
                        $job->status === PrintJob::STATUS_CLAIMED
                        && $attempt !== null
                        && $attempt->status === PrintJobAttempt::STATUS_CLAIMED
                        && $attempt->dispatch_started_at === null;

                    $now = now();

                    $message = $safeToRequeue
                        ? 'Claim expired before dispatch.'
                        : 'Print outcome could not be confirmed.';

                    if ($attempt !== null) {

                        $attempt->update([
                            'status' => $safeToRequeue
                                ? PrintJobAttempt::STATUS_EXPIRED
                                : PrintJobAttempt::STATUS_UNCERTAIN,

                            'error_code' => 'CLAIM_EXPIRED',

                            'error_message' => $message,

                            'finished_at' => $now,
                        ]);
                    }

                    $job->update([
                        'status' => $safeToRequeue
                            ? PrintJob::STATUS_QUEUED
                            : PrintJob::STATUS_UNCERTAIN,

                        'claim_expires_at' => null,

                        'available_at' => $now,

                        'finished_at' => $safeToRequeue
                            ? null
                            : $now,

                        'last_error' => $message,
                    ]);

                    return true;
                },
                3
            );

            if ($changed) {
                $recovered++;
            }
        }

        return $recovered;
    }

    /*
    |--------------------------------------------------------------------------
    | Validate and Lock Gateway Claim
    |--------------------------------------------------------------------------
    */

    private function withClaim(
        int $jobId,
        array $gateway,
        string $claimToken,
        callable $callback
    ): array {
        return DB::transaction(
            function () use (
                $jobId,
                $gateway,
                $claimToken,
                $callback
            ) {

                /*
                 * Always lock the job before the attempt.
                 */

                $job = PrintJob::query()
                    ->where(
                        'destination',
                        $gateway['destination']
                    )
                    ->lockForUpdate()
                    ->findOrFail($jobId);

                $attempt = $job->attempts()
                    ->where(
                        'attempt_number',
                        $job->attempt_count
                    )
                    ->lockForUpdate()
                    ->first();

                /*
                 * A gateway may only modify its own claim.
                 */

                abort_unless(
                    $attempt !== null
                    && $attempt->gateway_id === $gateway['gateway_id']
                    && hash_equals(
                        $attempt->claim_token,
                        $claimToken
                    ),
                    404,
                    'Print claim not found.'
                );

                return $callback(
                    $job,
                    $attempt
                );
            },
            3
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Claim Expiration
    |--------------------------------------------------------------------------
    */

    private function ensureNotExpired(
        PrintJob $job
    ): void {
        abort_if(
            $job->claim_expires_at === null
            || ! $job->claim_expires_at->isFuture(),
            409,
            'Print claim has expired.'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Response Payload
    |--------------------------------------------------------------------------
    */

    private function result(
        PrintJob $job,
        PrintJobAttempt $attempt,
        bool $replayed = false,
        bool $mayDispatch = false
    ): array {
        return [
            'job_id' => $job->id,

            'destination' => $job->destination,

            'status' => $job->status,

            'attempt_id' => $attempt->id,

            'attempt_number' => $attempt->attempt_number,

            'attempt_status' => $attempt->status,

            'replayed' => $replayed,

            'may_dispatch' => $mayDispatch,

            'claim_expires_at' => $job->claim_expires_at
                ?->toIso8601String(),

            'finished_at' => $job->finished_at
                ?->toIso8601String(),
        ];
    }
}
