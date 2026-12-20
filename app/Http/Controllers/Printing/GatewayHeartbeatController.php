<?php

namespace App\Http\Controllers\Printing;

use App\Http\Controllers\Controller;
use App\Services\Printing\GatewayHeartbeatService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GatewayHeartbeatController extends Controller
{
    public function __invoke(
        Request $request,
        GatewayHeartbeatService $heartbeatService
    ): JsonResponse {

        /*
        |--------------------------------------------------------------------------
        | Authenticated Gateway Identity
        |--------------------------------------------------------------------------
        */

        $gateway = $request->attributes->get(
            'print_gateway'
        );

        abort_unless(
            is_array($gateway)
            && isset($gateway['gateway_id']),
            403
        );

        /*
        |--------------------------------------------------------------------------
        | Reject Client Identity Overrides
        |--------------------------------------------------------------------------
        */

        $request->validate([
            'gateway_id' => ['prohibited'],
            'destination' => ['prohibited'],
            'driver_mode' => ['prohibited'],
            'printer_name' => ['prohibited'],
            'last_seen_at' => ['prohibited'],
        ]);

        /*
        |--------------------------------------------------------------------------
        | Record Heartbeat
        |--------------------------------------------------------------------------
        */

        $heartbeatService->record(
            $gateway['gateway_id']
        );

        return response()
            ->json([
                'status' => 'accepted',

                'gateway_id' => $gateway['gateway_id'],

                'server_time' => now('UTC')->toIso8601String(),
            ])
            ->header(
                'Cache-Control',
                'no-store'
            );
    }
}
