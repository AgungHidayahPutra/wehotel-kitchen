<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PrintJob;
use App\Models\PrintJobRecovery;
use App\Services\Printing\GatewayHeartbeatService;
use App\Services\Printing\PrintRecoveryService;
use App\Services\Printing\PrintReprintService;
use App\Services\Printing\ReceiptTextRenderer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class PrintManagementController extends Controller
{
    private const STATUSES = [
        PrintJob::STATUS_QUEUED,
        PrintJob::STATUS_CLAIMED,
        PrintJob::STATUS_DISPATCHING,
        PrintJob::STATUS_DISPATCHED,
        PrintJob::STATUS_SIMULATED,
        PrintJob::STATUS_FAILED,
        PrintJob::STATUS_UNCERTAIN,
        PrintJob::STATUS_CANCELLED,
    ];

    public function data(
        Request $request,
        GatewayHeartbeatService $heartbeatService
    ): JsonResponse {
        /*
        |--------------------------------------------------------------------------
        | Validate Filters
        |--------------------------------------------------------------------------
        */

        $filters = $request->validate([
            'view' => [
                'nullable',
                Rule::in([
                    'all',
                    'queue',
                    'history',
                ]),
            ],

            'destination' => [
                'nullable',
                Rule::in(['resto', 'kitchen']),
            ],

            'status' => [
                'nullable',
                Rule::in(self::STATUSES),
            ],

            'co_number' => [
                'nullable',
                'string',
                'max:100',
                'regex:/\A[A-Za-z0-9-]+\z/',
            ],

            'co_date' => [
                'nullable',
                'date_format:Y-m-d',
            ],

            'page' => [
                'nullable',
                'integer',
                'min:1',
            ],
        ]);

        /*
        |--------------------------------------------------------------------------
        | Base Print Job Query
        |--------------------------------------------------------------------------
        */

        $baseQuery = DB::table('print_jobs as pj')
            ->join(
                'captain_orders as co',
                'co.id',
                '=',
                'pj.captain_order_id'
            );

        if (! empty($filters['destination'])) {
            $baseQuery->where(
                'pj.destination',
                $filters['destination']
            );
        }

        if (! empty($filters['co_number'])) {
            $baseQuery->where(
                'co.co_number',
                'like',
                $filters['co_number'].'%'
            );
        }

        if (! empty($filters['co_date'])) {
            $baseQuery->whereDate(
                'co.co_date',
                $filters['co_date']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Print Job Summary
        |--------------------------------------------------------------------------
        */

        $statusRows = (clone $baseQuery)
            ->select('pj.status')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('pj.status')
            ->get();

        $counts = array_fill_keys(
            self::STATUSES,
            0
        );

        foreach ($statusRows as $row) {
            if (array_key_exists($row->status, $counts)) {
                $counts[$row->status] = (int) $row->total;
            }
        }

        $summary = [
            'total' => array_sum($counts),

            'active' => $counts[PrintJob::STATUS_QUEUED]
                + $counts[PrintJob::STATUS_CLAIMED]
                + $counts[PrintJob::STATUS_DISPATCHING],

            'dispatched' => $counts[PrintJob::STATUS_DISPATCHED],

            'simulated' => $counts[PrintJob::STATUS_SIMULATED],

            'requires_attention' => $counts[PrintJob::STATUS_FAILED]
                + $counts[PrintJob::STATUS_UNCERTAIN],

            'by_status' => $counts,
        ];

        /*
        |--------------------------------------------------------------------------
        | Latest Print Attempt
        |--------------------------------------------------------------------------
        */

        $jobsQuery = (clone $baseQuery)
            ->leftJoin(
                'print_job_attempts as pa',
                function ($join) {
                    $join->on(
                        'pa.print_job_id',
                        '=',
                        'pj.id'
                    )->on(
                        'pa.attempt_number',
                        '=',
                        'pj.attempt_count'
                    );
                }
            );

        /*
|--------------------------------------------------------------------------
| Queue and History Filter
|--------------------------------------------------------------------------
*/

        $view = $filters['view'] ?? 'all';

        $activeStatuses = [
            PrintJob::STATUS_QUEUED,
            PrintJob::STATUS_CLAIMED,
            PrintJob::STATUS_DISPATCHING,
        ];

        $historyStatuses = [
            PrintJob::STATUS_DISPATCHED,
            PrintJob::STATUS_SIMULATED,
            PrintJob::STATUS_FAILED,
            PrintJob::STATUS_UNCERTAIN,
            PrintJob::STATUS_CANCELLED,
        ];

        if ($view === 'queue') {
            $jobsQuery->whereIn(
                'pj.status',
                $activeStatuses
            );
        }

        if ($view === 'history') {
            $jobsQuery->whereIn(
                'pj.status',
                $historyStatuses
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Status Filter
        |--------------------------------------------------------------------------
        */

        if (! empty($filters['status'])) {
            $jobsQuery->where(
                'pj.status',
                $filters['status']
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Print Job Listing
        |--------------------------------------------------------------------------
        */

        $jobs = $jobsQuery
            ->select([
                'pj.id',
                'pj.captain_order_id',

                'co.co_number',
                'co.co_date',

                'pj.destination',
                'pj.status',
                'pj.copy_number',
                'pj.attempt_count',

                'pj.available_at',
                'pj.claim_expires_at',
                'pj.created_at',
                'pj.finished_at',

                'pa.gateway_id',
                'pa.driver_mode',
                'pa.printer_name',

                'pa.status as attempt_status',
                'pa.error_code',
            ])
            ->when(
                $view === 'queue',
                function ($query) {
                    $query
                        ->orderBy('pj.available_at')
                        ->orderBy('pj.id');
                },
                function ($query) {
                    $query->orderByDesc('pj.id');
                }
            )
            ->paginate(25)
            ->appends($filters);

        /*
        |--------------------------------------------------------------------------
        | JSON Response
        |--------------------------------------------------------------------------
        */

        return response()->json([
            'summary' => $summary,

            'jobs' => $jobs,

            'gateway_monitoring' => $heartbeatService->overview(),

            'filters' => $filters,

            'options' => [
                'destinations' => [
                    'resto',
                    'kitchen',
                ],

                'statuses' => self::STATUSES,
            ],
        ])->header(
            'Cache-Control',
            'no-store'
        );
    }

    /*
|--------------------------------------------------------------------------
| Print Job Detail
|--------------------------------------------------------------------------
*/

    public function show(
        Request $request,
        PrintJob $printJob,
        ReceiptTextRenderer $renderer,
        PrintReprintService $reprintService,
        PrintRecoveryService $recoveryService
    ): Response {

        /*
        |--------------------------------------------------------------------------
        | Load Print Job Relationships
        |--------------------------------------------------------------------------
        */

        $printJob->load([
            'requestedBy:id,username',

            'attempts' => function ($query) {
                $query
                    ->select([
                        'id',
                        'print_job_id',
                        'attempt_number',
                        'gateway_id',
                        'driver_mode',
                        'printer_name',
                        'status',
                        'spooler_job_id',
                        'error_code',
                        'started_at',
                        'dispatch_started_at',
                        'finished_at',
                    ])
                    ->orderBy('attempt_number');
            },
        ]);

        /*
        |--------------------------------------------------------------------------
        | Original Receipt Snapshot
        |--------------------------------------------------------------------------
        */

        $payload = $printJob->payload;

        /*
        |--------------------------------------------------------------------------
        | Receipt Preview
        |--------------------------------------------------------------------------
        */

        $columns = 48;

        $receiptText = null;

        $previewError = null;

        if (
            $printJob->payload_version !== 1
            || ! is_array($payload)
        ) {

            $previewError =
                'Versi payload struk tidak didukung.';

        } else {

            try {

                $receiptText = $renderer->render(
                    $payload,
                    $columns,
                    $printJob->copy_number
                );

            } catch (\Throwable $exception) {

                report($exception);

                $previewError =
                    'Preview struk tidak dapat dibuat.';
            }
        }

        /*
        |--------------------------------------------------------------------------
        | Print Job Information
        |--------------------------------------------------------------------------
        */

        $job = [
            'id' => $printJob->id,

            'captain_order_id' => $printJob->captain_order_id,

            'co_number' => data_get($payload, 'co_number'),

            'co_date' => data_get($payload, 'co_date'),

            'session_number' => data_get($payload, 'session_number'),

            'location_code' => data_get($payload, 'location_code'),

            'location_name' => data_get($payload, 'location_name'),

            'guest_name' => data_get($payload, 'guest_name'),

            'writer_name' => data_get($payload, 'writer_name'),

            'total_quantity' => (int) data_get(
                $payload,
                'total_quantity',
                0
            ),

            'destination' => $printJob->destination,

            'status' => $printJob->status,

            'copy_number' => $printJob->copy_number,

            'reprint_of_job_id' => $printJob->reprint_of_job_id,

            'reprint_reason' => $printJob->reprint_reason,

            'payload_version' => $printJob->payload_version,

            'attempt_count' => $printJob->attempt_count,

            'requested_by_user_id' => $printJob->requested_by_user_id,

            'requested_by_username' => $printJob->requestedBy?->username,

            'created_at' => $printJob->created_at?->toIso8601String(),

            'available_at' => $printJob->available_at?->toIso8601String(),

            'claim_expires_at' => $printJob->claim_expires_at?->toIso8601String(),

            'finished_at' => $printJob->finished_at?->toIso8601String(),
        ];

        /*
        |--------------------------------------------------------------------------
        | Attempt History
        |--------------------------------------------------------------------------
        */

        $attempts = $printJob->attempts
            ->map(function ($attempt) {

                return [
                    'id' => $attempt->id,

                    'attempt_number' => $attempt->attempt_number,

                    'gateway_id' => $attempt->gateway_id,

                    'driver_mode' => $attempt->driver_mode,

                    'printer_name' => $attempt->printer_name,

                    'status' => $attempt->status,

                    'spooler_job_id' => $attempt->spooler_job_id,

                    'error_code' => $attempt->error_code,

                    'started_at' => $attempt->started_at?->toIso8601String(),

                    'dispatch_started_at' => $attempt->dispatch_started_at?->toIso8601String(),

                    'finished_at' => $attempt->finished_at?->toIso8601String(),
                ];

            })
            ->values()
            ->all();

        /*
        |--------------------------------------------------------------------------
        | Inertia Response
        |--------------------------------------------------------------------------
        */

        $response = Inertia::render(
            'Admin/Printing/Detail',
            [
                'job' => $job,

                'attempts' => $attempts,

                'printing_history' => fn () => $this->printingHistory(
                    $printJob->captain_order_id
                ),

                'recovery' => fn () => $recoveryService
                    ->availabilityForOrder(
                        $printJob->captain_order_id,
                        $printJob->destination,
                        $request->user()
                    ),

                'recovery_history' => fn () => $this
                    ->recoveryHistory(
                        $printJob->captain_order_id
                    ),

                'reprint' => [
                    ...$reprintService->availabilityForOrder(
                        $printJob->captain_order_id,
                        $printJob->destination,
                        $request->user()
                    ),

                    'claim_enabled' => (bool) config(
                        'print_gateway.claim_enabled',
                        false
                    ),
                ],

                'receipt' => [
                    'columns' => $columns,

                    'text' => $receiptText,

                    'error' => $previewError,
                ],
            ]
        )->toResponse($request);

        $response->headers->set(
            'Cache-Control',
            'private, no-store'
        );

        return $response;
    }

    /*
|--------------------------------------------------------------------------
| Captain Order Printing History
|--------------------------------------------------------------------------
*/

    private function printingHistory(
        int $captainOrderId
    ): array {

        $history = PrintJob::query()
            ->where(
                'captain_order_id',
                $captainOrderId
            )
            ->with([
                'requestedBy:id,username',
            ])
            ->orderByDesc('id')
            ->paginate(
                15,
                [
                    'id',
                    'captain_order_id',
                    'requested_by_user_id',
                    'destination',
                    'copy_number',
                    'reprint_of_job_id',
                    'reprint_reason',
                    'status',
                    'attempt_count',
                    'created_at',
                    'finished_at',
                ],
                'history_page'
            );

        $items = $history
            ->getCollection()
            ->map(function (PrintJob $job) {

                return [

                    'id' => $job->id,

                    'captain_order_id' => $job->captain_order_id,

                    'destination' => $job->destination,

                    'activity' => $job->copy_number === 1
                            ? 'automatic'
                            : 'reprint',

                    'status' => $job->status,

                    'requested_by_username' => $job->requestedBy?->username,

                    'reason' => $job->reprint_reason,

                    'attempt_count' => $job->attempt_count,

                    'created_at' => $job->created_at?->toIso8601String(),

                    'finished_at' => $job->finished_at?->toIso8601String(),
                ];

            })
            ->values()
            ->all();

        return [

            'items' => $items,

            'total' => $history->total(),

            'current_page' => $history->currentPage(),

            'last_page' => $history->lastPage(),

            'per_page' => $history->perPage(),

            'from' => $history->firstItem(),

            'to' => $history->lastItem(),
        ];
    }

    /*
|--------------------------------------------------------------------------
| Captain Order Recovery History
|--------------------------------------------------------------------------
*/

    private function recoveryHistory(
        int $captainOrderId
    ): array {

        $history = PrintJobRecovery::query()
            ->whereHas(
                'printJob',
                fn ($query) => $query->where(
                    'captain_order_id',
                    $captainOrderId
                )
            )
            ->with([
                'printJob:id,destination,copy_number',
            ])
            ->orderByDesc('id')
            ->paginate(
                15,
                ['*'],
                'recovery_page'
            );

        return [

            'items' => $history
                ->getCollection()
                ->map(fn (PrintJobRecovery $recovery) => [

                    'id' => $recovery->id,

                    'print_job_id' => $recovery->print_job_id,

                    'destination' => $recovery->printJob->destination,

                    'copy_number' => $recovery->printJob->copy_number,

                    'attempt_number' => $recovery->attempt_number,

                    'action' => $recovery->action,

                    'previous_status' => $recovery->previous_status,

                    'new_status' => $recovery->new_status,

                    'reason' => $recovery->reason,

                    'performed_by_username' => $recovery->performed_by_username,

                    'created_at' => $recovery->created_at
                        ?->toIso8601String(),

                ])
                ->values()
                ->all(),

            'total' => $history->total(),

            'current_page' => $history->currentPage(),

            'last_page' => $history->lastPage(),

            'per_page' => $history->perPage(),
        ];
    }
}
