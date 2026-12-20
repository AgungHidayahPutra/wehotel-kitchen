<?php

namespace App\Services\Printing;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class GatewayHeartbeatService
{
    public const ONLINE_TIMEOUT_SECONDS = 120;

    /*
    |--------------------------------------------------------------------------
    | Record Gateway Heartbeat
    |--------------------------------------------------------------------------
    */

    public function record(string $gatewayId): void
    {
        DB::table('print_gateway_heartbeats')
            ->upsert(
                [
                    [
                        'gateway_id' => $gatewayId,

                        'last_seen_at' => now('UTC')->toDateTimeString(),
                    ],
                ],
                ['gateway_id'],
                ['last_seen_at']
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Gateway Monitoring
    |--------------------------------------------------------------------------
    */

    public function overview(): array
    {
        $registeredGateways = config(
            'print_gateway.gateways',
            []
        );

        $heartbeats = DB::table(
            'print_gateway_heartbeats'
        )
            ->whereIn(
                'gateway_id',
                array_keys($registeredGateways)
            )
            ->get()
            ->keyBy('gateway_id');

        $now = now('UTC');

        $claimEnabled = (bool) config(
            'print_gateway.claim_enabled',
            false
        );

        $gateways = [];

        foreach (
            $registeredGateways as $gatewayId => $config
        ) {

            $heartbeat = $heartbeats->get(
                $gatewayId
            );

            $lastSeen = $heartbeat
                ? Carbon::parse(
                    $heartbeat->last_seen_at,
                    'UTC'
                )
                : null;

            $secondsAgo = $lastSeen
                ? max(
                    0,
                    $now->timestamp -
                    $lastSeen->timestamp
                )
                : null;

            if ($lastSeen === null) {

                $status = 'never_connected';

            } elseif (
                $secondsAgo <
                self::ONLINE_TIMEOUT_SECONDS
            ) {

                $status = 'online';

            } else {

                $status = 'offline';
            }

            $driverMode =
                $config['driver_mode'] ?? null;

            $gateways[] = [
                'gateway_id' => $gatewayId,

                'destination' => $config['destination'],

                'status' => $status,

                'driver_mode' => $driverMode,

                'printer_name' => $config['printer_name'] ?? null,

                'claim_enabled' => $claimEnabled,

                'last_seen_at' => $lastSeen?->toIso8601String(),

                'seconds_ago' => $secondsAgo,

                'printer_status' => $driverMode === 'simulation'
                        ? 'not_required'
                        : 'not_verified',
            ];
        }

        return [
            'online_timeout_seconds' => self::ONLINE_TIMEOUT_SECONDS,

            'generated_at' => $now->toIso8601String(),

            'gateways' => $gateways,
        ];
    }
}
