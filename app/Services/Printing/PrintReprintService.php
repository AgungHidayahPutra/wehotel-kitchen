<?php

namespace App\Services\Printing;

use App\Models\PrintJob;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PrintReprintService
{
    /*
    |--------------------------------------------------------------------------
    | Reprint Status Configuration
    |--------------------------------------------------------------------------
    */

    private const ALLOWED_STATUSES = [
        PrintJob::STATUS_DISPATCHED,
        PrintJob::STATUS_SIMULATED,
    ];

    private const BLOCKING_STATUSES = [
        PrintJob::STATUS_QUEUED,
        PrintJob::STATUS_CLAIMED,
        PrintJob::STATUS_DISPATCHING,
        PrintJob::STATUS_UNCERTAIN,
    ];

    /*
    |--------------------------------------------------------------------------
    | Reprint Availability (Read Only)
    |--------------------------------------------------------------------------
    */

    public function availability(
        PrintJob $source,
        User $actor
    ): array {

        $this->authorizeDestination(
            $actor,
            $source->destination
        );

        $group = PrintJob::query()
            ->where(
                'captain_order_id',
                $source->captain_order_id
            )
            ->where(
                'destination',
                $source->destination
            );

        $original = (clone $group)
            ->where('copy_number', 1)
            ->first();

        $copies = (clone $group)
            ->orderBy('copy_number')
            ->get([
                'id',
                'copy_number',
                'status',
            ]);

        return $this->evaluate(
            $source,
            $original,
            $copies
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Shared Reprint Eligibility Rules
    |--------------------------------------------------------------------------
    */

    public function availabilityForOrder(
        int $captainOrderId,
        string $destination,
        User $actor
    ): array {

        $this->authorizeDestination(
            $actor,
            $destination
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

        $original = (clone $group)
            ->where('copy_number', 1)
            ->first();

        $copies = (clone $group)
            ->orderBy('copy_number')
            ->get([
                'id',
                'copy_number',
                'status',
            ]);

        $latest = $copies->last();

        if ($latest === null) {

            return [
                'allowed' => false,

                'reason' => 'Tidak tersedia struk untuk tujuan cetak ini.',

                'latest_job_id' => null,

                'latest_copy_number' => null,

                'next_copy_number' => null,

                'latest_status' => null,
            ];
        }

        return [
            ...$this->evaluate(
                $latest,
                $original,
                $copies
            ),

            'latest_status' => $latest->status,
        ];
    }

    public function enqueueForOrder(
        int $captainOrderId,
        string $destination,
        User $actor,
        int $expectedLatestJobId,
        string $requestKey,
        string $reason
    ): array {

        /*
         * Authorize the requested destination.
         */

        $this->authorizeDestination(
            $actor,
            $destination
        );

        /*
         * The source must belong to the requested
         * Captain Order and destination.
         */

        $source = PrintJob::query()
            ->where(
                'captain_order_id',
                $captainOrderId
            )
            ->where(
                'destination',
                $destination
            )
            ->whereKey($expectedLatestJobId)
            ->firstOrFail();

        /*
         * Existing enqueue logic handles transaction,
         * locking, idempotency and latest-copy validation.
         */

        return $this->enqueue(
            $source,
            $actor,
            $requestKey,
            $reason
        );
    }

    private function evaluate(
        PrintJob $source,
        ?PrintJob $original,
        Collection $copies
    ): array {

        $latest = $copies->last();

        $reason = null;

        if ($original === null || $latest === null) {

            $reason =
                'Print job asli tidak ditemukan.';

        } elseif (
            (int) $latest->id !== (int) $source->id
        ) {

            $reason =
                'Gunakan print job salinan terakhir untuk melakukan cetak ulang.';

        } elseif (
            ! in_array(
                $latest->status,
                self::ALLOWED_STATUSES,
                true
            )
        ) {

            $reason = match ($latest->status) {

                PrintJob::STATUS_QUEUED => 'Print job masih menunggu dalam antrean.',

                PrintJob::STATUS_CLAIMED,
                PrintJob::STATUS_DISPATCHING => 'Print job masih dalam proses pencetakan.',

                PrintJob::STATUS_FAILED => 'Print job gagal dan memerlukan penanganan Admin.',

                PrintJob::STATUS_UNCERTAIN => 'Hasil pencetakan belum dapat dikonfirmasi.',

                PrintJob::STATUS_CANCELLED => 'Print job telah dibatalkan.',

                default => 'Status print job belum mengizinkan cetak ulang.',
            };

        } elseif (
            $copies->contains(
                fn (PrintJob $job) => in_array(
                    $job->status,
                    self::BLOCKING_STATUSES,
                    true
                )
            )
        ) {

            $reason =
                'Masih terdapat antrean aktif atau hasil cetak yang belum terkonfirmasi.';

        } elseif (
            $original->payload_version !== 1
            || ! is_array($original->payload)
        ) {

            $reason =
                'Snapshot struk tidak tersedia atau tidak didukung.';
        }

        return [
            'allowed' => $reason === null,

            'reason' => $reason,

            'latest_job_id' => $latest?->id,

            'latest_copy_number' => $latest?->copy_number,

            'next_copy_number' => $reason === null
                    ? $latest->copy_number + 1
                    : null,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Create Manual Reprint
    |--------------------------------------------------------------------------
    */

    public function enqueue(
        PrintJob $source,
        User $actor,
        string $requestKey,
        string $reason
    ): array {

        $requestKey = strtolower($requestKey);

        $reason = trim($reason);

        $this->authorizeDestination(
            $actor,
            $source->destination
        );

        try {

            return DB::transaction(function () use (
                $source,
                $actor,
                $requestKey,
                $reason
            ) {

                /*
                |--------------------------------------------------------------------------
                | Original Print Job Lock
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

                $original = (clone $group)
                    ->where('copy_number', 1)
                    ->lockForUpdate()
                    ->firstOrFail();

                /*
                |--------------------------------------------------------------------------
                | Idempotency Check
                |--------------------------------------------------------------------------
                */

                $existing = PrintJob::query()
                    ->where(
                        'request_key',
                        $requestKey
                    )
                    ->first();

                if ($existing !== null) {

                    return $this->replayExisting(
                        $existing,
                        $source,
                        $actor,
                        $reason
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | Lock Related Print Jobs
                |--------------------------------------------------------------------------
                */

                $copies = (clone $group)
                    ->orderBy('copy_number')
                    ->lockForUpdate()
                    ->get([
                        'id',
                        'copy_number',
                        'status',
                    ]);

                /*
                |--------------------------------------------------------------------------
                | Revalidate Eligibility
                |--------------------------------------------------------------------------
                */

                $availability = $this->evaluate(
                    $source,
                    $original,
                    $copies
                );

                abort_unless(
                    $availability['allowed'],
                    409,
                    $availability['reason']
                );

                /*
                |--------------------------------------------------------------------------
                | Create New Print Job
                |--------------------------------------------------------------------------
                */

                $job = PrintJob::query()->create([

                    'captain_order_id' => $original->captain_order_id,

                    'requested_by_user_id' => $actor->id,

                    'destination' => $original->destination,

                    'copy_number' => $availability['next_copy_number'],

                    'request_key' => $requestKey,

                    'reprint_of_job_id' => $availability['latest_job_id'],

                    'reprint_reason' => $reason,

                    'status' => PrintJob::STATUS_QUEUED,

                    'payload_version' => $original->payload_version,

                    'payload' => $original->payload,

                    'attempt_count' => 0,

                    'available_at' => now(),

                    'claim_expires_at' => null,

                    'finished_at' => null,

                    'last_error' => null,
                ]);

                return [
                    'job' => $job,

                    'replayed' => false,
                ];

            }, 3);

        } catch (UniqueConstraintViolationException $exception) {

            $existing = PrintJob::query()
                ->where(
                    'request_key',
                    $requestKey
                )
                ->first();

            if ($existing !== null) {

                return $this->replayExisting(
                    $existing,
                    $source,
                    $actor,
                    $reason
                );
            }

            throw $exception;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Replay Existing Request
    |--------------------------------------------------------------------------
    */

    private function replayExisting(
        PrintJob $existing,
        PrintJob $source,
        User $actor,
        string $reason
    ): array {

        $sameRequest =
            (int) $existing->reprint_of_job_id
                === (int) $source->id

            && (int) $existing->requested_by_user_id
                === (int) $actor->id

            && $existing->reprint_reason
                === $reason;

        abort_unless(
            $sameRequest,
            409,
            'Request key sudah digunakan untuk permintaan lain.'
        );

        return [
            'job' => $existing,

            'replayed' => true,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Destination Authorization
    |--------------------------------------------------------------------------
    */

    private function authorizeDestination(
        User $actor,
        string $destination
    ): void {

        $allowed = match ($actor->role) {

            'admin' => in_array(
                $destination,
                [
                    PrintJob::DESTINATION_RESTO,
                    PrintJob::DESTINATION_KITCHEN,
                ],
                true
            ),

            'resto_staff' => $destination === PrintJob::DESTINATION_RESTO,

            'kitchen_staff' => $destination === PrintJob::DESTINATION_KITCHEN,

            default => false,
        };

        abort_unless(
            $allowed,
            403,
            'Anda tidak memiliki izin mencetak ulang struk tujuan ini.'
        );
    }
}
