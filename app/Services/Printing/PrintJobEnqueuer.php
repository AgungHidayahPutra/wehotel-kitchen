<?php

namespace App\Services\Printing;

use App\Models\PrintJob;
use Illuminate\Support\Str;
use LogicException;

class PrintJobEnqueuer
{
    public function __construct(
        private readonly ReceiptPayloadBuilder $payloadBuilder
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Enqueue original Captain Order receipts
    |--------------------------------------------------------------------------
    */

    public function enqueueOriginal(
        array $order,
        int $requestedByUserId
    ): void {
        $payloads = $this->payloadBuilder->build(
            $order
        );

        /*
         * Setiap Captain Order baru wajib memiliki
         * receipt untuk Resto.
         */

        if (! isset($payloads['resto'])) {
            throw new LogicException(
                'Receipt Resto tidak berhasil dibuat.'
            );
        }

        foreach (['resto', 'kitchen'] as $destination) {
            /*
             * Jangan membuat print job Kitchen
             * apabila tidak ada item untuk Kitchen.
             */

            if (! isset($payloads[$destination])) {
                continue;
            }

            PrintJob::query()->firstOrCreate(
                [
                    'captain_order_id' => (int) $order['id'],

                    'destination' => $destination,

                    'copy_number' => 1,
                ],
                [
                    'requested_by_user_id' => $requestedByUserId,

                    'request_key' => (string) Str::uuid(),

                    'status' => 'queued',

                    'payload_version' => 1,

                    'payload' => $payloads[$destination],

                    'attempt_count' => 0,

                    'available_at' => now(),

                    'claim_expires_at' => null,

                    'finished_at' => null,

                    'last_error' => null,
                ]
            );
        }
    }
}
