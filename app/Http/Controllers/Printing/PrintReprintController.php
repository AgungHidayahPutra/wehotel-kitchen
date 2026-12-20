<?php

namespace App\Http\Controllers\Printing;

use App\Http\Controllers\Controller;
use App\Models\CaptainOrder;
use App\Models\PrintJob;
use App\Services\Printing\PrintReprintService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrintReprintController extends Controller
{
    /*
    |--------------------------------------------------------------------------
    | Legacy Print Job Reprint
    |--------------------------------------------------------------------------
    */

    public function __invoke(
        Request $request,
        PrintJob $printJob,
        PrintReprintService $service
    ): JsonResponse {

        $validated = $request->validate(
            $this->rules()
        );

        $result = $service->enqueue(
            $printJob,
            $request->user(),
            $validated['request_key'],
            $validated['reason']
        );

        return $this->respond($result);
    }

    /*
    |--------------------------------------------------------------------------
    | Captain Order Based Reprint
    |--------------------------------------------------------------------------
    */

    public function forOrder(
        Request $request,
        CaptainOrder $captainOrder,
        string $destination,
        PrintReprintService $service
    ): JsonResponse {

        $validated = $request->validate([

            ...$this->rules(),

            'expected_latest_job_id' => [
                'required',
                'integer',
                'min:1',
            ],
        ]);

        $result = $service->enqueueForOrder(

            $captainOrder->id,

            $destination,

            $request->user(),

            (int) $validated['expected_latest_job_id'],

            $validated['request_key'],

            $validated['reason']
        );

        return $this->respond($result);
    }

    /*
    |--------------------------------------------------------------------------
    | Shared Validation Rules
    |--------------------------------------------------------------------------
    */

    private function rules(): array
    {
        return [

            'request_key' => [
                'required',
                'uuid',
            ],

            'reason' => [
                'required',
                'string',
                'min:3',
                'max:500',
            ],

            'destination' => [
                'prohibited',
            ],

            'copy_number' => [
                'prohibited',
            ],

            'requested_by_user_id' => [
                'prohibited',
            ],

            'payload' => [
                'prohibited',
            ],

            'status' => [
                'prohibited',
            ],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Safe JSON Response
    |--------------------------------------------------------------------------
    */

    private function respond(
        array $result
    ): JsonResponse {

        $job = $result['job'];

        return response()
            ->json([

                'message' => $result['replayed']

                    ? 'Permintaan cetak ulang sudah tercatat.'

                    : 'Cetak ulang berhasil dimasukkan ke antrean.',

                'replayed' => $result['replayed'],

                'job' => [

                    'id' => $job->id,

                    'captain_order_id' => $job->captain_order_id,

                    'co_number' => data_get(
                        $job->payload,
                        'co_number'
                    ),

                    'destination' => $job->destination,

                    'copy_number' => $job->copy_number,

                    'status' => $job->status,

                    'reprint_of_job_id' => $job->reprint_of_job_id,

                    'reprint_reason' => $job->reprint_reason,
                ],

            ], $result['replayed'] ? 200 : 201)
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }
}
