<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PrintJob;
use App\Models\PrintJobRecovery;
use App\Services\Printing\PrintRecoveryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PrintRecoveryController extends Controller
{
    public function __invoke(
        Request $request,
        PrintJob $printJob,
        PrintRecoveryService $service
    ): JsonResponse {

        /*
        |--------------------------------------------------------------------------
        | Validate Recovery Request
        |--------------------------------------------------------------------------
        */

        $validated = $request->validate([

            'request_key' => [

                'required',

                'uuid',
            ],

            'action' => [

                'required',

                Rule::in([

                    PrintJobRecovery::ACTION_RETRY_FAILED,

                    PrintJobRecovery::ACTION_RETRY_UNCERTAIN,

                    PrintJobRecovery::ACTION_CONFIRM_COMPLETED,
                ]),
            ],

            'expected_status' => [

                'required',

                Rule::in([

                    PrintJob::STATUS_FAILED,

                    PrintJob::STATUS_UNCERTAIN,
                ]),
            ],

            'expected_attempt_number' => [

                'required',

                'integer',

                'min:1',
            ],

            'reason' => [

                'required',

                'string',

                'min:3',

                'max:500',
            ],

            'confirmed' => [

                'required',

                'accepted',
            ],

            /*
             * Protected fields.
             */

            'destination' => ['prohibited'],

            'status' => ['prohibited'],

            'copy_number' => ['prohibited'],

            'payload' => ['prohibited'],

            'attempt_count' => ['prohibited'],

            'performed_by_user_id' => ['prohibited'],

            'claim_token' => ['prohibited'],
        ]);

        /*
        |--------------------------------------------------------------------------
        | Execute Recovery
        |--------------------------------------------------------------------------
        */

        $result = $service->recover(

            source: $printJob,

            actor: $request->user(),

            requestKey: $validated['request_key'],

            action: $validated['action'],

            expectedStatus: $validated['expected_status'],

            expectedAttemptNumber: (int) $validated[
                'expected_attempt_number'
            ],

            reason: $validated['reason'],

            confirmed: true
        );

        $recovery = $result['recovery'];

        /*
        |--------------------------------------------------------------------------
        | Safe JSON Response
        |--------------------------------------------------------------------------
        */

        return response()
            ->json([

                'message' => $result['replayed']

                    ? 'Tindakan recovery sudah tercatat.'

                    : 'Recovery pencetakan berhasil.',

                'replayed' => $result['replayed'],

                'recovery' => [

                    'id' => $recovery->id,

                    'print_job_id' => $recovery->print_job_id,

                    'attempt_number' => $recovery->attempt_number,

                    'action' => $recovery->action,

                    'previous_status' => $recovery->previous_status,

                    'new_status' => $recovery->new_status,

                    'reason' => $recovery->reason,

                    'performed_by_username' => $recovery->performed_by_username,

                    'created_at' => $recovery->created_at
                        ?->toIso8601String(),
                ],

            ], $result['replayed'] ? 200 : 201)
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }
}
