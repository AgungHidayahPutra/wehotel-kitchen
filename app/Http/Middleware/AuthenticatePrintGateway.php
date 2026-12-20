<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticatePrintGateway
{
    public function handle(
        Request $request,
        Closure $next
    ): Response {
        $gatewayId = trim(
            (string) $request->header('X-Gateway-ID', '')
        );

        $token = $request->bearerToken();

        /*
         * Validate credential format.
         */

        if (
            $gatewayId === ''
            || strlen($gatewayId) > 100
            || ! is_string($token)
            || ! preg_match('/\A[a-f0-9]{64}\z/', $token)
        ) {
            return $this->unauthorized();
        }

        /*
         * Load trusted gateway configuration.
         */

        $gateways = config(
            'print_gateway.gateways',
            []
        );

        $gateway = $gateways[$gatewayId] ?? null;

        if (! is_array($gateway)) {
            return $this->unauthorized();
        }

        $expectedHash = $gateway['token_hash'] ?? null;

        /*
         * Reject unconfigured gateways.
         */

        if (
            ! is_string($expectedHash)
            || ! preg_match('/\A[a-f0-9]{64}\z/', $expectedHash)
        ) {
            return $this->unauthorized();
        }

        /*
         * Compare token hashes.
         */

        $actualHash = hash('sha256', $token);

        if (! hash_equals(
            $expectedHash,
            $actualHash
        )) {
            return $this->unauthorized();
        }

        /*
         * Store authenticated gateway identity.
         *
         * Destination is determined by the server,
         * not by the client request.
         */

        $request->attributes->set(
            'print_gateway',
            [
                'gateway_id' => $gatewayId,

                'destination' => $gateway['destination'],

                'driver_mode' => $gateway['driver_mode'],

                'printer_name' => $gateway['printer_name'],

                'columns' => $gateway['columns'],
            ]
        );

        $response = $next($request);

        $response->headers->set(
            'Cache-Control',
            'no-store'
        );

        return $response;
    }

    private function unauthorized(): Response
    {
        return response()->json([
            'message' => 'Invalid print gateway credentials.',
        ], 401, [
            'Cache-Control' => 'no-store',
        ]);
    }
}
