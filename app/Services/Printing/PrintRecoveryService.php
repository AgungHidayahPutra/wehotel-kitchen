<?php

namespace App\Services\Printing;

use App\Models\PrintJob;
use App\Models\PrintJobAttempt;
use App\Models\PrintJobRecovery;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class PrintRecoveryService
{
    /*
    |--------------------------------------------------------------------------
    | Recovery Availability
    |--------------------------------------------------------------------------
    */

    public function availabilityForOrder(
        int $captainOrderId,
        string $destination,
        User $actor
    ): array {

        abort_unless(
            $actor->role === 'admin',
            403
        );

        $group = PrintJob::query()
            ->where(
                'captain_order_id',
                $captainOrderId
            )
            ->where(
                'destination',
                $destination
            );

        $job = (clone $group)
            ->orderByDesc('copy_number')
            ->first();

        $result = [

            'actor_id' => $actor->id,

            'visible' => false,

            'allowed' => false,

            'reason' => null,

            'actions' => [],

            'job_id' => $job?->id,

            'copy_number' => $job?->copy_number,

            'status' => $job?->status,

            'attempt_number' => $job?->attempt_count,

            'driver_mode' => null,

            'gateway_id' => null,

            'printer_name' => null,

            'claim_enabled' => (bool) config(
                'print_gateway.claim_enabled',
                false
            ),
        ];

        if (
            $job === null
            || ! in_array(
                $job->status,
                [
                    PrintJob::STATUS_FAILED,

                    PrintJob::STATUS_UNCERTAIN,
                ],
                true
            )
        ) {
            return $result;
        }

        $result['visible'] = true;

        $attempt = $job->attempts()
            ->where(
                'attempt_number',
                $job->attempt_count
            )
            ->first();

        $result['driver_mode'] = $attempt?->driver_mode;

        $result['gateway_id'] = $attempt?->gateway_id;

        $result['printer_name'] = $attempt?->printer_name;

        if (
            $job->claim_expires_at !== null
            || $job->finished_at === null
            || $attempt === null
            || $attempt->finished_at === null
        ) {

            $result['reason'] =
                'Percobaan pencetakan belum selesai atau tidak tersedia.';

            return $result;
        }

        $hasActiveJobs = (clone $group)
            ->where(
                'id',
                '!=',
                $job->id
            )
            ->whereIn(
                'status',
                [
                    PrintJob::STATUS_QUEUED,

                    PrintJob::STATUS_CLAIMED,

                    PrintJob::STATUS_DISPATCHING,

                    PrintJob::STATUS_UNCERTAIN,
                ]
            )
            ->exists();

        if ($hasActiveJobs) {

            $result['reason'] =
                'Masih terdapat print job terkait yang belum selesai.';

            return $result;
        }

        if (
            PrintJobRecovery::query()
                ->where(
                    'print_job_attempt_id',
                    $attempt->id
                )
                ->exists()
        ) {

            $result['reason'] =
                'Percobaan ini sudah memiliki tindakan recovery.';

            return $result;
        }

        $actions = $job->status === PrintJob::STATUS_FAILED

            ? [
                PrintJobRecovery::ACTION_RETRY_FAILED,
            ]

            : [
                PrintJobRecovery::ACTION_RETRY_UNCERTAIN,

                PrintJobRecovery::ACTION_CONFIRM_COMPLETED,
            ];

        /*
         * Reuse the existing recovery status rules.
         * This method does not change database state.
         */

        foreach ($actions as $action) {

            try {

                $this->determineStatus(
                    $job,
                    $attempt,
                    $action
                );

                $result['actions'][] = $action;

            } catch (HttpExceptionInterface $exception) {

                $result['reason'] =
                    $exception->getMessage();
            }
        }

        $result['allowed'] =
            $result['actions'] !== [];

        if ($result['allowed']) {
            $result['reason'] = null;
        }

        return $result;
    }
    /*
    |--------------------------------------------------------------------------
    | Manual Print Recovery
    |--------------------------------------------------------------------------
    */

    public function recover(
        PrintJob $source,
        User $actor,
        string $requestKey,
        string $action,
        string $expectedStatus,
        int $expectedAttemptNumber,
        string $reason,
        bool $confirmed
    ): array {

        abort_unless(
            $actor->role === 'admin',
            403,
            'Recovery pencetakan hanya dapat dilakukan Admin.'
        );

        abort_unless(
            $confirmed,
            422,
            'Konfirmasi tindakan recovery diperlukan.'
        );

        $requestKey = strtolower(
            $requestKey
        );

        $reason = trim($reason);

        abort_if(
            mb_strlen($reason) < 3
            || mb_strlen($reason) > 500,
            422,
            'Alasan recovery tidak valid.'
        );

        try {

            return DB::transaction(function () use (
                $source,
                $actor,
                $requestKey,
                $action,
                $expectedStatus,
                $expectedAttemptNumber,
                $reason
            ) {

                /*
                |--------------------------------------------------------------------------
                | Lock Original Print Job
                |--------------------------------------------------------------------------
                */

                $group = PrintJob::query()
                    ->where(
                        'captain_order_id',
                        $source->captain_order_id
                    )
                    ->where(
                        'destination',
                        $source->destination
                    );

                (clone $group)
                    ->where('copy_number', 1)
                    ->lockForUpdate()
                    ->firstOrFail();

                /*
                |--------------------------------------------------------------------------
                | Idempotency Check
                |--------------------------------------------------------------------------
                */

                $existing = PrintJobRecovery::query()
                    ->where(
                        'request_key',
                        $requestKey
                    )
                    ->first();

                if ($existing !== null) {

                    $sameRequest =
                        (int) $existing->print_job_id
                            === (int) $source->id

                        && (int) $existing->performed_by_user_id
                            === (int) $actor->id

                        && $existing->action
                            === $action

                        && $existing->previous_status
                            === $expectedStatus

                        && $existing->attempt_number
                            === $expectedAttemptNumber

                        && $existing->reason
                            === $reason;

                    abort_unless(
                        $sameRequest,
                        409,
                        'Request key recovery sudah digunakan.'
                    );

                    return [

                        'recovery' => $existing,

                        'replayed' => true,
                    ];
                }

                /*
                |--------------------------------------------------------------------------
                | Lock Latest Print Job
                |--------------------------------------------------------------------------
                */

                $job = (clone $group)
                    ->orderByDesc('copy_number')
                    ->lockForUpdate()
                    ->firstOrFail();

                abort_unless(
                    (int) $job->id === (int) $source->id,
                    409,
                    'Recovery hanya dapat dilakukan pada print job terakhir.'
                );

                /*
                 * Prevent recovery from an outdated page.
                 */

                abort_unless(
                    $job->status === $expectedStatus
                    && $job->attempt_count === $expectedAttemptNumber,
                    409,
                    'Status print job sudah berubah. Muat ulang halaman.'
                );

                abort_unless(
                    in_array(
                        $job->status,
                        [
                            PrintJob::STATUS_FAILED,

                            PrintJob::STATUS_UNCERTAIN,
                        ],
                        true
                    ),
                    409,
                    'Status print job tidak mengizinkan recovery.'
                );

                /*
                 * The existing claim must be finished.
                 */

                abort_if(
                    $job->claim_expires_at !== null
                    || $job->finished_at === null,
                    409,
                    'Percobaan pencetakan belum selesai.'
                );

                /*
                |--------------------------------------------------------------------------
                | Prevent Conflicting Print Jobs
                |--------------------------------------------------------------------------
                */

                $hasActiveJobs = (clone $group)
                    ->where(
                        'id',
                        '!=',
                        $job->id
                    )
                    ->whereIn(
                        'status',
                        [
                            PrintJob::STATUS_QUEUED,

                            PrintJob::STATUS_CLAIMED,

                            PrintJob::STATUS_DISPATCHING,

                            PrintJob::STATUS_UNCERTAIN,
                        ]
                    )
                    ->exists();

                abort_if(
                    $hasActiveJobs,
                    409,
                    'Masih terdapat print job terkait yang belum selesai.'
                );

                /*
                |--------------------------------------------------------------------------
                | Lock Latest Print Attempt
                |--------------------------------------------------------------------------
                */

                $attempt = $job->attempts()
                    ->where(
                        'attempt_number',
                        $job->attempt_count
                    )
                    ->lockForUpdate()
                    ->first();

                abort_if(
                    $attempt === null
                    || $attempt->finished_at === null,
                    409,
                    'Riwayat percobaan pencetakan tidak tersedia atau belum selesai.'
                );

                /*
                |--------------------------------------------------------------------------
                | Determine Recovery Outcome
                |--------------------------------------------------------------------------
                */

                $newStatus = $this->determineStatus(
                    $job,
                    $attempt,
                    $action
                );

                $previousStatus = $job->status;

                $now = now();

                /*
                |--------------------------------------------------------------------------
                | Save Recovery Audit
                |--------------------------------------------------------------------------
                */

                $recovery = $job->recoveries()->create([

                    'print_job_attempt_id' => $attempt->id,

                    'performed_by_user_id' => $actor->id,

                    'performed_by_username' => $actor->username,

                    'request_key' => $requestKey,

                    'attempt_number' => $attempt->attempt_number,

                    'action' => $action,

                    'previous_status' => $previousStatus,

                    'new_status' => $newStatus,

                    'reason' => $reason,
                ]);

                /*
                |--------------------------------------------------------------------------
                | Update Print Job State
                |--------------------------------------------------------------------------
                */

                $job->update([

                    'status' => $newStatus,

                    'available_at' => $newStatus === PrintJob::STATUS_QUEUED
                            ? $now
                            : $job->available_at,

                    'claim_expires_at' => null,

                    'finished_at' => $newStatus === PrintJob::STATUS_QUEUED
                            ? null
                            : $now,

                    'last_error' => null,
                ]);

                /*
                 * Do not modify the original receipt,
                 * copy number, attempt count, or attempt history.
                 */

                return [

                    'recovery' => $recovery,

                    'replayed' => false,
                ];

            }, 3);

        } catch (
            UniqueConstraintViolationException $exception
        ) {

            if (
                PrintJobRecovery::query()
                    ->where(
                        'request_key',
                        $requestKey
                    )
                    ->exists()
            ) {

                abort(
                    409,
                    'Request key recovery sudah digunakan.'
                );
            }

            throw $exception;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Determine Recovery Status
    |--------------------------------------------------------------------------
    */

    private function determineStatus(
        PrintJob $job,
        PrintJobAttempt $attempt,
        string $action
    ): string {

        /*
         * Safe retry: dispatch never started.
         */

        if (
            $action
                === PrintJobRecovery::ACTION_RETRY_FAILED
        ) {

            abort_unless(
                $job->status === PrintJob::STATUS_FAILED

                && $attempt->status
                    === PrintJobAttempt::STATUS_FAILED

                && $attempt->dispatch_started_at === null

                && $attempt->spooler_job_id === null,

                409,
                'Print job tidak memenuhi syarat retry aman.'
            );

            return PrintJob::STATUS_QUEUED;
        }

        /*
         * Manual resolution is only available
         * for uncertain print attempts.
         */

        abort_unless(
            $job->status === PrintJob::STATUS_UNCERTAIN

            && $attempt->status
                === PrintJobAttempt::STATUS_UNCERTAIN,

            409,
            'Print job tidak berstatus uncertain.'
        );

        /*
         * Temporarily disable new claims before
         * resolving an uncertain outcome.
         */

        abort_if(
            config(
                'print_gateway.claim_enabled',
                false
            ),
            409,
            'Nonaktifkan claim gateway sebelum menyelesaikan status uncertain.'
        );

        return match ($action) {

            PrintJobRecovery::ACTION_RETRY_UNCERTAIN => PrintJob::STATUS_QUEUED,

            PrintJobRecovery::ACTION_CONFIRM_COMPLETED => $attempt->isSimulation()
                    ? PrintJob::STATUS_SIMULATED
                    : PrintJob::STATUS_DISPATCHED,

            default => abort(
                422,
                'Tindakan recovery tidak valid.'
            ),
        };
    }
}
