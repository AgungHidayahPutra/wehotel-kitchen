<?php

namespace App\Http\Controllers\Printing;

use App\Http\Controllers\Controller;
use App\Services\Printing\PrintJobLifecycleService;
use App\Services\Printing\PrintQueueService;
use App\Services\Printing\ReceiptTextRenderer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PrintGatewayController extends Controller
{
    public function __construct(
        private readonly PrintQueueService $queue,
        private readonly ReceiptTextRenderer $renderer,
        private readonly PrintJobLifecycleService $lifecycle
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Gateway Health Check
    |--------------------------------------------------------------------------
    */

    public function ping(
        Request $request
    ): JsonResponse {
        $gateway = $request->attributes->get(
            'print_gateway'
        );

        return response()->json([
            'status' => 'online',

            'gateway_id' => $gateway['gateway_id'],

            'destination' => $gateway['destination'],

            'driver_mode' => $gateway['driver_mode'],

            'columns' => $gateway['columns'],

            'claim_enabled' => (bool) config(
                'print_gateway.claim_enabled',
                false
            ),

            'server_time' => now('Asia/Jakarta')
                ->toIso8601String(),
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Claim Next Print Job
    |--------------------------------------------------------------------------
    */

    public function claim(
        Request $request
    ): JsonResponse {
        if (! config(
            'print_gateway.claim_enabled',
            false
        )) {
            return response()->json([
                'message' => 'Print gateway claims are disabled.',
            ], 503);
        }

        $request->validate([
            'destination' => ['prohibited'],

            'gateway_id' => ['prohibited'],

            'driver_mode' => ['prohibited'],

            'printer_name' => ['prohibited'],

            'columns' => ['prohibited'],
        ]);

        $gateway = $request->attributes->get(
            'print_gateway'
        );

        /*
         * Recover expired claims for this destination
         * before taking a new print job.
         */

        $this->lifecycle->recoverExpired(
            $gateway['destination']
        );

        $job = DB::transaction(function () use ($gateway) {

            $claim = $this->queue->claimNext(
                destination: $gateway['destination'],

                gatewayId: $gateway['gateway_id'],

                driverMode: $gateway['driver_mode'],

                printerName: $gateway['printer_name']
            );

            if ($claim === null) {
                return null;
            }

            $receiptText = $this->renderer->render(
                payload: $claim['payload'],

                columns: $gateway['columns'],

                copyNumber: $claim['copy_number']
            );

            unset($claim['payload']);

            return [
                ...$claim,

                'driver_mode' => $gateway['driver_mode'],

                'printer_name' => $gateway['printer_name'],

                'columns' => $gateway['columns'],

                'receipt_text' => $receiptText,
            ];

        }, 3);

        return response()->json([
            'job' => $job,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Start Dispatch
    |--------------------------------------------------------------------------
    */

    public function startDispatch(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'claim_token' => [
                'required',
                'uuid',
            ],
        ]);

        $result = $this->lifecycle->startDispatch(
            jobId: $id,

            gateway: $request->attributes->get(
                'print_gateway'
            ),

            claimToken: $validated['claim_token']
        );

        return response()->json([
            'job' => $result,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Complete Print Job
    |--------------------------------------------------------------------------
    */

    public function complete(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'claim_token' => [
                'required',
                'uuid',
            ],

            'spooler_job_id' => [
                'nullable',
                'string',
                'max:100',
            ],
        ]);

        $result = $this->lifecycle->complete(
            jobId: $id,

            gateway: $request->attributes->get(
                'print_gateway'
            ),

            claimToken: $validated['claim_token'],

            spoolerJobId: $validated['spooler_job_id']
                ?? null
        );

        return response()->json([
            'job' => $result,
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | Report Print Failure
    |--------------------------------------------------------------------------
    */

    public function fail(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'claim_token' => [
                'required',
                'uuid',
            ],

            'error_code' => [
                'required',
                'string',
                'max:100',
            ],

            'error_message' => [
                'required',
                'string',
                'max:1000',
            ],
        ]);

        $result = $this->lifecycle->fail(
            jobId: $id,

            gateway: $request->attributes->get(
                'print_gateway'
            ),

            claimToken: $validated['claim_token'],

            errorCode: $validated['error_code'],

            errorMessage: $validated['error_message']
        );

        return response()->json([
            'job' => $result,
        ]);
    }
}
