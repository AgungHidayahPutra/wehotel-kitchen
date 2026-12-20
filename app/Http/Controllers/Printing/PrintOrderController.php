<?php

namespace App\Http\Controllers\Printing;

use App\Http\Controllers\Controller;
use App\Models\CaptainOrder;
use App\Models\PrintJob;
use App\Services\Printing\PrintReprintService;
use App\Services\Printing\ReceiptTextRenderer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class PrintOrderController extends Controller
{
    public function show(
        Request $request,
        CaptainOrder $captainOrder,
        string $destination,
        PrintReprintService $reprintService,
        ReceiptTextRenderer $renderer
    ): JsonResponse {

        /*
        |--------------------------------------------------------------------------
        | Destination Authorization & Availability
        |--------------------------------------------------------------------------
        */

        $availability = $reprintService->availabilityForOrder(
            $captainOrder->id,
            $destination,
            $request->user()
        );

        /*
        |--------------------------------------------------------------------------
        | Captain Order Print Jobs
        |--------------------------------------------------------------------------
        */

        $group = PrintJob::query()
            ->where(
                'captain_order_id',
                $captainOrder->id
            )
            ->where(
                'destination',
                $destination
            );

        $original = (clone $group)
            ->where('copy_number', 1)
            ->first();

        /*
        |--------------------------------------------------------------------------
        | Original Receipt Preview
        |--------------------------------------------------------------------------
        */

        $columns = 48;

        foreach (
            config('print_gateway.gateways', []) as $gateway
        ) {

            if (
                ($gateway['destination'] ?? null)
                    === $destination
            ) {

                $configuredColumns = (int) (
                    $gateway['columns'] ?? 48
                );

                if (in_array(
                    $configuredColumns,
                    [32, 48],
                    true
                )) {
                    $columns = $configuredColumns;
                }

                break;
            }
        }

        $receiptText = null;

        $receiptError = null;

        if ($original === null) {

            $receiptError =
                'Belum tersedia struk untuk tujuan cetak ini.';

        } else {

            try {

                $receiptText = $renderer->render(
                    $original->payload,
                    $columns,
                    1
                );

            } catch (Throwable $exception) {

                report($exception);

                $receiptError =
                    'Preview struk tidak dapat ditampilkan.';
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Recent Printing History
        |--------------------------------------------------------------------------
        */

        $history = (clone $group)
            ->with([
                'requestedBy:id,username',
            ])
            ->orderByDesc('id')
            ->limit(15)
            ->get([
                'id',
                'requested_by_user_id',
                'copy_number',
                'status',
                'reprint_reason',
                'created_at',
                'finished_at',
            ])
            ->map(fn (PrintJob $job) => [

                'id' => $job->id,

                'activity' => $job->copy_number === 1
                        ? 'automatic'
                        : 'reprint',

                'status' => $job->status,

                'requested_by_username' => $job->requestedBy?->username,

                'reason' => $job->reprint_reason,

                'created_at' => $job->created_at?->toIso8601String(),

                'finished_at' => $job->finished_at?->toIso8601String(),

            ])
            ->values();

        /*
        |--------------------------------------------------------------------------
        | Safe Response
        |--------------------------------------------------------------------------
        */

        return response()
            ->json([

                'actor_id' => $request->user()->id,

                'captain_order_id' => $captainOrder->id,

                'co_number' => $captainOrder->co_number,

                'destination' => $destination,

                'reprint' => [

                    ...$availability,

                    'claim_enabled' => (bool) config(
                        'print_gateway.claim_enabled',
                        false
                    ),
                ],

                'receipt' => [

                    'columns' => $columns,

                    'text' => $receiptText,

                    'error' => $receiptError,
                ],

                'history' => $history,

                'history_total' => (clone $group)->count(),
            ])
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }
}
