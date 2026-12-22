<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Services\Rosters\KitchenRecordingContextService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RecordingContextController extends Controller
{
    public function __construct(
        private readonly KitchenRecordingContextService $service
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Current Kitchen Recording Context
    |--------------------------------------------------------------------------
    */

    public function __invoke(
        Request $request
    ): JsonResponse {
        /*
         * Reporting shift, operational date,
         * roster, and recording employee are
         * determined by the server.
         */

        $context = $this->service->resolve(
            actor: $request->user()
        );

        return response()
            ->json([
                'context' => $context,
            ])
            ->header(
                'Cache-Control',
                'no-store, private'
            );
    }
}
