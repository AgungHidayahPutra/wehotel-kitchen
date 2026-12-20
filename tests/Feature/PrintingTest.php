<?php

namespace Tests\Feature;

use App\Models\CaptainOrder;
use App\Models\OrderSession;
use App\Models\PrintJob;
use App\Models\PrintJobAttempt;
use App\Models\PrintJobRecovery;
use App\Models\User;
use App\Services\Printing\GatewayHeartbeatService;
use App\Services\Printing\PrintJobLifecycleService;
use App\Services\Printing\PrintQueueService;
use App\Services\Printing\ReceiptTextRenderer;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use Tests\Support\CaptainOrderTestCase;

class PrintingTest extends CaptainOrderTestCase
{
    /*
    |--------------------------------------------------------------------------
    | Printing Test Helpers
    |--------------------------------------------------------------------------
    */

    private function printingSession(): array
    {
        return $this->openSession();
    }

    private function printingPayload(
        array $session,
        array $items
    ): array {
        return [
            'request_key' => (string) Str::uuid(),

            'expected_event_id' => $session['latest_event_id'],

            'notes' => null,

            'items' => $items,
        ];
    }

    private function printingFood(): array
    {
        return [
            'menu_item_id' => $this->food->id,
            'quantity' => 2,
            'notes' => null,
        ];
    }

    private function printingDrink(): array
    {
        return [
            'menu_item_id' => $this->drink->id,
            'quantity' => 1,
            'notes' => null,
        ];
    }

    private function configurePrintGatewayTesting(): void
    {
        config([
            'print_gateway.claim_enabled' => true,

            'print_gateway.gateways.RESTO-PC-01.token_hash' => hash('sha256', str_repeat('a', 64)),

            'print_gateway.gateways.KITCHEN-PC-01.token_hash' => hash('sha256', str_repeat('b', 64)),

            'print_gateway.gateways.RESTO-PC-01.driver_mode' => 'simulation',

            'print_gateway.gateways.KITCHEN-PC-01.driver_mode' => 'simulation',

            'print_gateway.gateways.RESTO-PC-01.printer_name' => null,

            'print_gateway.gateways.KITCHEN-PC-01.printer_name' => null,

            'print_gateway.gateways.RESTO-PC-01.columns' => 48,

            'print_gateway.gateways.KITCHEN-PC-01.columns' => 48,
        ]);
    }

    private function gatewayHeaders(
        string $gatewayId = 'RESTO-PC-01',
        string $token = ''
    ): array {
        if ($token === '') {
            $token = $gatewayId === 'KITCHEN-PC-01'
                ? str_repeat('b', 64)
                : str_repeat('a', 64);
        }

        return [
            'X-Gateway-ID' => $gatewayId,

            'Authorization' => 'Bearer '.$token,

            'Accept' => 'application/json',
        ];
    }

    private function claimLifecycleJob(
        string $gatewayId = 'RESTO-PC-01'
    ): array {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        return $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders($gatewayId)
        )
            ->assertOk()
            ->assertJsonPath('job.status', 'claimed')
            ->json('job');
    }

    private function lifecycleRequest(
        array $job,
        string $action,
        array $overrides = [],
        string $gatewayId = 'RESTO-PC-01'
    ): TestResponse {
        return $this->postJson(
            "/api/printing/gateway/jobs/{$job['job_id']}/{$action}",

            array_replace([
                'claim_token' => $job['claim_token'],
            ], $overrides),

            $this->gatewayHeaders($gatewayId)
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Print Job Creation
    |--------------------------------------------------------------------------
    */

    public function test_mixed_order_creates_resto_and_kitchen_print_jobs(): void
    {
        $session = $this->printingSession();

        $payload = $this->printingPayload($session, [
            $this->printingFood(),
            $this->printingDrink(),
        ]);

        $orderId = $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",
            $payload
        )
            ->assertCreated()
            ->json('order.id');

        $this->assertDatabaseCount('print_jobs', 2);

        foreach (['resto', 'kitchen'] as $destination) {
            $this->assertDatabaseHas('print_jobs', [
                'captain_order_id' => $orderId,
                'destination' => $destination,
                'copy_number' => 1,
                'status' => 'queued',
                'attempt_count' => 0,
            ]);
        }
    }

    public function test_drink_only_order_creates_resto_print_job_only(): void
    {
        $session = $this->printingSession();

        $payload = $this->printingPayload($session, [
            $this->printingDrink(),
        ]);

        $orderId = $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",
            $payload
        )
            ->assertCreated()
            ->json('order.id');

        $this->assertDatabaseCount('print_jobs', 1);

        $this->assertDatabaseHas('print_jobs', [
            'captain_order_id' => $orderId,
            'destination' => 'resto',
            'status' => 'queued',
        ]);

        $this->assertDatabaseMissing('print_jobs', [
            'captain_order_id' => $orderId,
            'destination' => 'kitchen',
        ]);
    }

    public function test_food_only_order_creates_both_print_jobs(): void
    {
        $session = $this->printingSession();

        $payload = $this->printingPayload($session, [
            $this->printingFood(),
        ]);

        $orderId = $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",
            $payload
        )
            ->assertCreated()
            ->json('order.id');

        $this->assertDatabaseCount('print_jobs', 2);

        foreach (['resto', 'kitchen'] as $destination) {
            $this->assertDatabaseHas('print_jobs', [
                'captain_order_id' => $orderId,
                'destination' => $destination,
                'copy_number' => 1,
                'status' => 'queued',
            ]);
        }
    }

    public function test_replayed_order_does_not_duplicate_print_jobs(): void
    {
        $session = $this->printingSession();

        $payload = $this->printingPayload($session, [
            $this->printingFood(),
            $this->printingDrink(),
        ]);

        $url = "/resto/order-sessions/{$session['id']}/orders";

        $first = $this->postJson($url, $payload)
            ->assertCreated()
            ->json('order.id');

        $this->postJson($url, $payload)
            ->assertOk()
            ->assertJsonPath('replayed', true)
            ->assertJsonPath('order.id', $first);

        $this->assertDatabaseCount('captain_orders', 1);

        $this->assertDatabaseCount('print_jobs', 2);
    }

    public function test_conflicting_request_key_does_not_create_print_jobs(): void
    {
        $session = $this->printingSession();

        $payload = $this->printingPayload($session, [
            $this->printingFood(),
        ]);

        $url = "/resto/order-sessions/{$session['id']}/orders";

        $this->postJson($url, $payload)
            ->assertCreated();

        $payload['items'][0]['quantity'] = 5;

        $this->postJson($url, $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('request_key');

        $this->assertDatabaseCount('captain_orders', 1);

        $this->assertDatabaseCount('print_jobs', 2);
    }

    public function test_additional_order_creates_new_print_jobs(): void
    {
        $session = $this->printingSession();

        $url = "/resto/order-sessions/{$session['id']}/orders";

        $first = $this->postJson(
            $url,
            $this->printingPayload($session, [
                $this->printingFood(),
            ])
        )
            ->assertCreated()
            ->json('order.id');

        $second = $this->postJson(
            $url,
            $this->printingPayload($session, [
                $this->printingDrink(),
            ])
        )
            ->assertCreated()
            ->json('order.id');

        $this->assertNotEquals($first, $second);

        $this->assertDatabaseCount('captain_orders', 2);

        $this->assertDatabaseCount('print_jobs', 3);

        $this->assertDatabaseHas('print_jobs', [
            'captain_order_id' => $second,
            'destination' => 'resto',
        ]);

        $this->assertDatabaseMissing('print_jobs', [
            'captain_order_id' => $second,
            'destination' => 'kitchen',
        ]);
    }

    public function test_print_job_failure_rolls_back_captain_order(): void
    {
        $session = $this->printingSession();

        $payload = $this->printingPayload($session, [
            $this->printingFood(),
            $this->printingDrink(),
        ]);

        PrintJob::creating(function (PrintJob $job) {
            if ($job->destination === 'kitchen') {
                throw new \RuntimeException(
                    'Simulated print job failure.'
                );
            }
        });

        $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",
            $payload
        )
            ->assertStatus(500);

        $this->assertDatabaseCount('captain_orders', 0);

        $this->assertDatabaseCount('captain_order_items', 0);

        $this->assertDatabaseCount('print_jobs', 0);

        $this->assertDatabaseCount('captain_order_counters', 0);
    }

    /*
    |--------------------------------------------------------------------------
    | Print Queue
    |--------------------------------------------------------------------------
    */

    public function test_print_gateway_claims_only_its_destination(): void
    {
        $session = $this->openSession();

        $orderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $service = app(PrintQueueService::class);

        $claim = $service->claimNext(
            destination: 'kitchen',
            gatewayId: 'KITCHEN-PC-01',
            driverMode: 'simulation'
        );

        $this->assertNotNull($claim);

        $this->assertEquals(
            $orderId,
            $claim['captain_order_id']
        );

        $this->assertSame(
            'kitchen',
            $claim['destination']
        );

        $this->assertSame(
            'claimed',
            $claim['status']
        );

        $this->assertSame(
            1,
            $claim['attempt_number']
        );

        $this->assertNotEmpty(
            $claim['claim_token']
        );

        $this->assertDatabaseHas('print_jobs', [
            'captain_order_id' => $orderId,
            'destination' => 'kitchen',
            'status' => 'claimed',
            'attempt_count' => 1,
        ]);

        $this->assertDatabaseHas('print_jobs', [
            'captain_order_id' => $orderId,
            'destination' => 'resto',
            'status' => 'queued',
            'attempt_count' => 0,
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'print_job_id' => $claim['job_id'],
            'gateway_id' => 'KITCHEN-PC-01',
            'driver_mode' => 'simulation',
            'claim_token' => $claim['claim_token'],
            'attempt_number' => 1,
            'status' => 'claimed',
        ]);

        $this->assertDatabaseCount(
            'print_job_attempts',
            1
        );
    }

    public function test_claimed_print_job_cannot_be_claimed_again(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $service = app(PrintQueueService::class);

        $first = $service->claimNext(
            destination: 'resto',
            gatewayId: 'RESTO-PC-01',
            driverMode: 'simulation'
        );

        $second = $service->claimNext(
            destination: 'resto',
            gatewayId: 'RESTO-PC-02',
            driverMode: 'simulation'
        );

        $this->assertNotNull($first);

        $this->assertNull($second);

        $this->assertDatabaseCount(
            'print_job_attempts',
            1
        );

        $this->assertDatabaseHas('print_jobs', [
            'id' => $first['job_id'],
            'status' => 'claimed',
            'attempt_count' => 1,
        ]);
    }

    public function test_print_gateway_skips_unavailable_jobs(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        PrintJob::query()
            ->where('destination', 'resto')
            ->update([
                'available_at' => now()->addMinutes(5),
            ]);

        $service = app(PrintQueueService::class);

        $claim = $service->claimNext(
            destination: 'resto',
            gatewayId: 'RESTO-PC-01',
            driverMode: 'simulation'
        );

        $this->assertNull($claim);

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );

        $this->assertDatabaseHas('print_jobs', [
            'destination' => 'resto',
            'status' => 'queued',
            'attempt_count' => 0,
        ]);

        $this->travel(6)->minutes();

        try {
            $claim = $service->claimNext(
                destination: 'resto',
                gatewayId: 'RESTO-PC-01',
                driverMode: 'simulation'
            );

            $this->assertNotNull($claim);

            $this->assertSame(
                'claimed',
                $claim['status']
            );

            $this->assertDatabaseCount(
                'print_job_attempts',
                1
            );
        } finally {
            $this->travelBack();
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Print Gateway API
    |--------------------------------------------------------------------------
    */

    public function test_print_gateway_requires_credentials(): void
    {
        $this->configurePrintGatewayTesting();

        $this->getJson(
            '/api/printing/gateway/ping'
        )->assertUnauthorized();

        $this->postJson(
            '/api/printing/gateway/claim'
        )->assertUnauthorized();

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );
    }

    public function test_print_gateway_rejects_invalid_credentials(): void
    {
        $this->configurePrintGatewayTesting();

        $url = '/api/printing/gateway/ping';

        $this->getJson(
            $url,
            $this->gatewayHeaders(
                'RESTO-PC-01',
                str_repeat('c', 64)
            )
        )->assertUnauthorized();

        $this->getJson(
            $url,
            $this->gatewayHeaders(
                'RESTO-PC-01',
                str_repeat('b', 64)
            )
        )->assertUnauthorized();

        $this->getJson(
            $url,
            $this->gatewayHeaders(
                'UNKNOWN-PC-01'
            )
        )->assertUnauthorized();

        config([
            'print_gateway.gateways.RESTO-PC-01.token_hash' => null,
        ]);

        $this->getJson(
            $url,
            $this->gatewayHeaders('RESTO-PC-01')
        )->assertUnauthorized();
    }

    public function test_authenticated_print_gateway_can_ping(): void
    {
        $this->configurePrintGatewayTesting();

        $this->getJson(
            '/api/printing/gateway/ping',
            $this->gatewayHeaders('RESTO-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('status', 'online')
            ->assertJsonPath('gateway_id', 'RESTO-PC-01')
            ->assertJsonPath('destination', 'resto')
            ->assertJsonPath('driver_mode', 'simulation')
            ->assertJsonPath('columns', 48)
            ->assertJsonMissingPath('token_hash');

        $this->getJson(
            '/api/printing/gateway/ping',
            $this->gatewayHeaders('KITCHEN-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('destination', 'kitchen');
    }

    public function test_print_gateway_cannot_claim_when_disabled(): void
    {
        $this->configurePrintGatewayTesting();

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders()
        )->assertStatus(503);

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );
    }

    public function test_print_gateway_cannot_override_destination(): void
    {
        $this->configurePrintGatewayTesting();

        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $this->postJson(
            '/api/printing/gateway/claim',
            [
                'destination' => 'kitchen',
            ],
            $this->gatewayHeaders('RESTO-PC-01')
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('destination');

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );
    }

    public function test_print_gateway_receives_rendered_receipt(): void
    {
        $this->configurePrintGatewayTesting();

        $session = $this->openSession();

        $orderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $url = '/api/printing/gateway/claim';

        /*
         * Kitchen receipt.
         */

        $kitchen = $this->postJson(
            $url,
            [],
            $this->gatewayHeaders('KITCHEN-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.destination', 'kitchen')
            ->assertJsonPath('job.status', 'claimed')
            ->assertJsonPath('job.captain_order_id', $orderId)
            ->assertJsonMissingPath('job.payload')
            ->json('job');

        $this->assertNotEmpty(
            $kitchen['claim_token']
        );

        $this->assertStringContainsString(
            'Nasi Goreng',
            $kitchen['receipt_text']
        );

        $this->assertStringNotContainsString(
            'Es Teh',
            $kitchen['receipt_text']
        );

        /*
         * Resto receipt.
         */

        $resto = $this->postJson(
            $url,
            [],
            $this->gatewayHeaders('RESTO-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.destination', 'resto')
            ->assertJsonPath('job.status', 'claimed')
            ->json('job');

        $this->assertStringContainsString(
            'Nasi Goreng',
            $resto['receipt_text']
        );

        $this->assertStringContainsString(
            'Es Teh',
            $resto['receipt_text']
        );

        $this->assertNotEquals(
            $kitchen['claim_token'],
            $resto['claim_token']
        );

        /*
         * Both queues are now empty.
         */

        $this->postJson(
            $url,
            [],
            $this->gatewayHeaders('RESTO-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job', null);

        $this->assertDatabaseCount(
            'print_job_attempts',
            2
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Print Job Lifecycle
    |--------------------------------------------------------------------------
    */

    public function test_print_simulation_lifecycle_is_idempotent(): void
    {
        $this->configurePrintGatewayTesting();

        $job = $this->claimLifecycleJob();

        $this->lifecycleRequest(
            $job,
            'start-dispatch'
        )
            ->assertOk()
            ->assertJsonPath('job.status', 'dispatching')
            ->assertJsonPath('job.may_dispatch', true)
            ->assertJsonPath('job.replayed', false);

        /*
         * Repeated start must not authorize
         * another physical dispatch.
         */

        $this->lifecycleRequest(
            $job,
            'start-dispatch'
        )
            ->assertOk()
            ->assertJsonPath('job.may_dispatch', false)
            ->assertJsonPath('job.replayed', true);

        $this->lifecycleRequest(
            $job,
            'complete'
        )
            ->assertOk()
            ->assertJsonPath('job.status', 'simulated')
            ->assertJsonPath('job.replayed', false);

        /*
         * Repeated completion.
         */

        $this->lifecycleRequest(
            $job,
            'complete'
        )
            ->assertOk()
            ->assertJsonPath('job.status', 'simulated')
            ->assertJsonPath('job.replayed', true);

        $this->assertDatabaseHas('print_jobs', [
            'id' => $job['job_id'],
            'status' => 'simulated',
            'attempt_count' => 1,
            'claim_expires_at' => null,
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'print_job_id' => $job['job_id'],
            'status' => 'simulated',
            'attempt_number' => 1,
        ]);

        $this->assertDatabaseCount(
            'print_job_attempts',
            1
        );

        $this->assertNotNull(
            PrintJob::findOrFail(
                $job['job_id']
            )->finished_at
        );
    }

    public function test_windows_dispatch_records_spooler_reference(): void
    {
        $this->configurePrintGatewayTesting();

        config([
            'print_gateway.gateways.RESTO-PC-01.driver_mode' => 'windows',

            'print_gateway.gateways.RESTO-PC-01.printer_name' => 'EPSON L3110 Series',
        ]);

        $job = $this->claimLifecycleJob();

        $this->lifecycleRequest(
            $job,
            'start-dispatch'
        )->assertOk();

        $this->lifecycleRequest(
            $job,
            'complete',
            [
                'spooler_job_id' => 'TEST-SPOOLER-001',
            ]
        )
            ->assertOk()
            ->assertJsonPath('job.status', 'dispatched');

        $this->assertDatabaseHas('print_jobs', [
            'id' => $job['job_id'],
            'status' => 'dispatched',
            'claim_expires_at' => null,
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'print_job_id' => $job['job_id'],
            'driver_mode' => 'windows',
            'printer_name' => 'EPSON L3110 Series',
            'spooler_job_id' => 'TEST-SPOOLER-001',
            'status' => 'dispatched',
        ]);
    }

    public function test_print_job_cannot_complete_before_dispatch(): void
    {
        $this->configurePrintGatewayTesting();

        $job = $this->claimLifecycleJob();

        $this->lifecycleRequest(
            $job,
            'complete'
        )->assertStatus(409);

        $this->assertDatabaseHas('print_jobs', [
            'id' => $job['job_id'],
            'status' => 'claimed',
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'print_job_id' => $job['job_id'],
            'status' => 'claimed',
        ]);
    }

    public function test_print_lifecycle_rejects_wrong_gateway_and_token(): void
    {
        $this->configurePrintGatewayTesting();

        $job = $this->claimLifecycleJob();

        /*
         * Kitchen cannot control Resto jobs.
         */

        $this->lifecycleRequest(
            $job,
            'start-dispatch',
            [],
            'KITCHEN-PC-01'
        )->assertNotFound();

        /*
         * Invalid claim token.
         */

        $this->lifecycleRequest(
            $job,
            'start-dispatch',
            [
                'claim_token' => (string) Str::uuid(),
            ]
        )->assertNotFound();

        $this->assertDatabaseHas('print_jobs', [
            'id' => $job['job_id'],
            'status' => 'claimed',
            'attempt_count' => 1,
        ]);
    }

    public function test_print_failure_before_dispatch_is_failed(): void
    {
        $this->configurePrintGatewayTesting();

        $job = $this->claimLifecycleJob();

        $error = [
            'error_code' => 'PRINTER_NOT_FOUND',

            'error_message' => 'Printer is unavailable.',
        ];

        $this->lifecycleRequest(
            $job,
            'fail',
            $error
        )
            ->assertOk()
            ->assertJsonPath('job.status', 'failed');

        $this->lifecycleRequest(
            $job,
            'fail',
            $error
        )
            ->assertOk()
            ->assertJsonPath('job.replayed', true);

        $this->assertDatabaseHas('print_jobs', [
            'id' => $job['job_id'],
            'status' => 'failed',
            'claim_expires_at' => null,
            'last_error' => 'Printer is unavailable.',
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'print_job_id' => $job['job_id'],
            'status' => 'failed',
            'error_code' => 'PRINTER_NOT_FOUND',
        ]);

        $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders()
        )
            ->assertOk()
            ->assertJsonPath('job', null);
    }

    public function test_print_failure_after_dispatch_is_uncertain(): void
    {
        $this->configurePrintGatewayTesting();

        $job = $this->claimLifecycleJob();

        $this->lifecycleRequest(
            $job,
            'start-dispatch'
        )->assertOk();

        $this->lifecycleRequest(
            $job,
            'fail',
            [
                'error_code' => 'SPOOLER_ERROR',

                'error_message' => 'Print outcome is unknown.',
            ]
        )
            ->assertOk()
            ->assertJsonPath('job.status', 'uncertain');

        $this->assertDatabaseHas('print_jobs', [
            'id' => $job['job_id'],
            'status' => 'uncertain',
            'claim_expires_at' => null,
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'print_job_id' => $job['job_id'],
            'status' => 'uncertain',
            'error_code' => 'SPOOLER_ERROR',
        ]);

        /*
         * Uncertain jobs must never be retried
         * automatically.
         */

        $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders()
        )
            ->assertOk()
            ->assertJsonPath('job', null);
    }

    public function test_expired_claim_is_safely_requeued(): void
    {
        $this->configurePrintGatewayTesting();

        $first = $this->claimLifecycleJob();

        $this->travel(121)->seconds();

        try {

            /*
             * Old claim is no longer authorized.
             */

            $this->lifecycleRequest(
                $first,
                'start-dispatch'
            )->assertStatus(409);

            /*
             * New polling recovers and claims the job.
             */

            $second = $this->postJson(
                '/api/printing/gateway/claim',
                [],
                $this->gatewayHeaders()
            )
                ->assertOk()
                ->assertJsonPath(
                    'job.job_id',
                    $first['job_id']
                )
                ->assertJsonPath(
                    'job.attempt_number',
                    2
                )
                ->json('job');

            $this->assertNotEquals(
                $first['claim_token'],
                $second['claim_token']
            );

            $this->assertDatabaseHas('print_job_attempts', [
                'print_job_id' => $first['job_id'],
                'attempt_number' => 1,
                'status' => 'expired',
            ]);

            $this->assertDatabaseHas('print_job_attempts', [
                'print_job_id' => $first['job_id'],
                'attempt_number' => 2,
                'status' => 'claimed',
            ]);

            $this->assertDatabaseHas('print_jobs', [
                'id' => $first['job_id'],
                'status' => 'claimed',
                'attempt_count' => 2,
            ]);

            /*
             * Old token cannot modify the new claim.
             */

            $this->lifecycleRequest(
                $first,
                'start-dispatch'
            )->assertNotFound();

        } finally {
            $this->travelBack();
        }
    }

    public function test_expired_dispatch_becomes_uncertain_without_retry(): void
    {
        $this->configurePrintGatewayTesting();

        $job = $this->claimLifecycleJob();

        $this->lifecycleRequest(
            $job,
            'start-dispatch'
        )->assertOk();

        $this->travel(301)->seconds();

        try {

            $this->lifecycleRequest(
                $job,
                'complete'
            )->assertStatus(409);

            $this->postJson(
                '/api/printing/gateway/claim',
                [],
                $this->gatewayHeaders()
            )
                ->assertOk()
                ->assertJsonPath('job', null);

            $this->assertDatabaseHas('print_jobs', [
                'id' => $job['job_id'],
                'status' => 'uncertain',
                'attempt_count' => 1,
                'claim_expires_at' => null,
            ]);

            $this->assertDatabaseHas('print_job_attempts', [
                'print_job_id' => $job['job_id'],
                'attempt_number' => 1,
                'status' => 'uncertain',
                'error_code' => 'CLAIM_EXPIRED',
            ]);

            $this->lifecycleRequest(
                $job,
                'complete'
            )->assertStatus(409);

            $this->assertDatabaseCount(
                'print_job_attempts',
                1
            );

        } finally {
            $this->travelBack();
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Print Management
    |--------------------------------------------------------------------------
    */

    public function test_admin_can_view_print_management_data(): void
    {
        $session = $this->openSession();

        $order = $this->submit($session)
            ->assertCreated()
            ->json('order');

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->getJson('/admin/printing/data')
            ->assertOk()

            ->assertJsonPath('summary.total', 2)

            ->assertJsonPath('summary.active', 2)

            ->assertJsonPath(
                'summary.by_status.queued',
                2
            )

            ->assertJsonPath('jobs.total', 2)

            ->assertJsonCount(2, 'jobs.data')

            ->assertJsonPath(
                'jobs.data.0.co_number',
                $order['co_number']
            )

            ->assertJsonMissingPath(
                'jobs.data.0.claim_token'
            )

            ->assertJsonMissingPath(
                'jobs.data.0.request_key'
            )

            ->assertJsonMissingPath(
                'jobs.data.0.payload'
            );

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );
    }

    public function test_admin_can_filter_print_management_data(): void
    {
        $session = $this->openSession();

        $order = $this->submit($session)
            ->assertCreated()
            ->json('order');

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->getJson(
            '/admin/printing/data?destination=kitchen'
        )
            ->assertOk()

            ->assertJsonPath('summary.total', 1)

            ->assertJsonPath('jobs.total', 1)

            ->assertJsonPath(
                'jobs.data.0.destination',
                'kitchen'
            );

        $this->getJson(
            '/admin/printing/data?status=dispatched'
        )
            ->assertOk()

            ->assertJsonPath('jobs.total', 0);

        $this->getJson(
            '/admin/printing/data?co_number='
            .$order['co_number']
        )
            ->assertOk()

            ->assertJsonPath('jobs.total', 2);

        $this->getJson(
            '/admin/printing/data?destination=invalid'
        )
            ->assertUnprocessable()

            ->assertJsonValidationErrors(
                'destination'
            );
    }

    public function test_only_admin_can_access_print_management(): void
    {
        $this->getJson('/admin/printing/data')
            ->assertUnauthorized();

        $this->authenticate($this->resto);

        $this->getJson('/admin/printing/data')
            ->assertForbidden();

        $kitchen = $this->createStaff(
            'KITCHEN-PRINT-MGMT',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/admin/printing/data')
            ->assertForbidden();
    }

    public function test_admin_can_open_print_management_page(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->get('/admin/printing')

            ->assertOk()

            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page->component(
                    'Admin/Printing/Index'
                )
            );
    }

    public function test_staff_cannot_open_print_management_page(): void
    {
        $this->get('/admin/printing')
            ->assertRedirect(route('login'));

        $this->authenticate(
            $this->resto
        );

        $this->get('/admin/printing')
            ->assertForbidden();

        $kitchen = $this->createStaff(
            'KITCHEN-PRINT-PAGE',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->get('/admin/printing')
            ->assertForbidden();
    }

    public function test_admin_can_view_print_management_queue_and_history(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        /*
         * Both print jobs are initially queued.
         */

        $this->getJson(
            '/admin/printing/data?view=queue'
        )
            ->assertOk()
            ->assertJsonPath('summary.active', 2)
            ->assertJsonPath('jobs.total', 2);

        $this->getJson(
            '/admin/printing/data?view=history'
        )
            ->assertOk()
            ->assertJsonPath('jobs.total', 0);

        /*
         * Prepare a simulated history record.
         */

        PrintJob::query()
            ->where('destination', 'kitchen')
            ->update([
                'status' => PrintJob::STATUS_SIMULATED,
                'finished_at' => now(),
            ]);

        /*
         * Queue should contain Resto only.
         */

        $this->getJson(
            '/admin/printing/data?view=queue'
        )
            ->assertOk()
            ->assertJsonPath('summary.total', 2)
            ->assertJsonPath('summary.active', 1)
            ->assertJsonPath('jobs.total', 1)
            ->assertJsonPath(
                'jobs.data.0.destination',
                'resto'
            )
            ->assertJsonPath(
                'jobs.data.0.status',
                'queued'
            );

        /*
         * History should contain Kitchen only.
         */

        $this->getJson(
            '/admin/printing/data?view=history'
        )
            ->assertOk()
            ->assertJsonPath('summary.total', 2)
            ->assertJsonPath('summary.simulated', 1)
            ->assertJsonPath('jobs.total', 1)
            ->assertJsonPath(
                'jobs.data.0.destination',
                'kitchen'
            )
            ->assertJsonPath(
                'jobs.data.0.status',
                'simulated'
            );

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );
    }

    public function test_admin_can_combine_print_management_filters(): void
    {
        $session = $this->openSession();

        $order = $this->submit($session)
            ->assertCreated()
            ->json('order');

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $query = http_build_query([
            'view' => 'queue',
            'destination' => 'resto',
            'status' => 'queued',
            'co_number' => $order['co_number'],
            'co_date' => $order['co_date'],
        ]);

        $this->getJson(
            '/admin/printing/data?'.$query
        )
            ->assertOk()
            ->assertJsonPath('jobs.total', 1)
            ->assertJsonPath(
                'jobs.data.0.destination',
                'resto'
            )
            ->assertJsonPath(
                'jobs.data.0.co_number',
                $order['co_number']
            );

        /*
         * A completed status must not appear
         * inside the active queue.
         */

        $this->getJson(
            '/admin/printing/data?view=queue&status=simulated'
        )
            ->assertOk()
            ->assertJsonPath('jobs.total', 0);

        /*
         * Invalid view must be rejected.
         */

        $this->getJson(
            '/admin/printing/data?view=invalid'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('view');
    }

    public function test_admin_can_paginate_print_management_jobs(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        /*
         * Prepare 26 Resto print job records
         * for pagination testing.
         */

        for ($copy = 2; $copy <= 26; $copy++) {

            $job = $original->replicate([
                'request_key',
            ]);

            $job->copy_number = $copy;

            $job->request_key = (string) Str::uuid();

            $job->save();
        }

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        /*
         * First page.
         */

        $this->getJson(
            '/admin/printing/data?view=all&destination=resto&page=1'
        )
            ->assertOk()
            ->assertJsonPath('jobs.current_page', 1)
            ->assertJsonPath('jobs.per_page', 25)
            ->assertJsonPath('jobs.total', 26)
            ->assertJsonPath('jobs.last_page', 2)
            ->assertJsonCount(25, 'jobs.data');

        /*
         * Second page.
         */

        $this->getJson(
            '/admin/printing/data?view=all&destination=resto&page=2'
        )
            ->assertOk()
            ->assertJsonPath('jobs.current_page', 2)
            ->assertJsonPath('jobs.total', 26)
            ->assertJsonCount(1, 'jobs.data')
            ->assertJsonPath(
                'jobs.data.0.id',
                $original->id
            );
    }

    public function test_admin_can_view_print_management_detail(): void
    {
        $session = $this->openSession();

        $order = $this->submit($session)
            ->assertCreated()
            ->json('order');

        $restoJob = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $kitchenJob = PrintJob::query()
            ->where('destination', 'kitchen')
            ->firstOrFail();

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        /*
         * Resto receipt includes food and drinks.
         */

        $this->get(
            "/admin/printing/{$restoJob->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->component('Admin/Printing/Detail')
                    ->where('job.id', $restoJob->id)
                    ->where('job.co_number', $order['co_number'])
                    ->where('job.destination', 'resto')
                    ->where('job.status', 'queued')
                    ->where('job.total_quantity', 5)
                    ->where('receipt.columns', 48)
                    ->where(
                        'receipt.text',
                        fn ($text) => str_contains($text, 'Nasi Goreng')
                            && str_contains($text, 'Es Teh')
                    )
                    ->has('attempts', 0)
                    ->missing('job.request_key')
                    ->missing('job.payload')
                    ->missing('job.claim_token')
            );

        /*
         * Kitchen receipt contains food only.
         */

        $this->get(
            "/admin/printing/{$kitchenJob->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->component('Admin/Printing/Detail')
                    ->where('job.destination', 'kitchen')
                    ->where('job.total_quantity', 2)
                    ->where(
                        'receipt.text',
                        fn ($text) => str_contains($text, 'Nasi Goreng')
                            && ! str_contains($text, 'Es Teh')
                    )
            );

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );

        $this->assertSame(
            'queued',
            $restoJob->fresh()->status
        );
    }

    public function test_print_management_detail_preserves_original_receipt(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $renderer = app(
            ReceiptTextRenderer::class
        );

        $originalReceipt = $renderer->render(
            $job->payload,
            48,
            $job->copy_number
        );

        /*
         * Change current master data.
         */

        $this->food->update([
            'name' => 'Menu Sudah Diubah',
        ]);

        $this->room->update([
            'name' => 'Lokasi Sudah Diubah',
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        /*
         * Historical receipt must remain unchanged.
         */

        $this->get(
            "/admin/printing/{$job->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->component('Admin/Printing/Detail')
                    ->where(
                        'receipt.text',
                        $originalReceipt
                    )
                    ->where(
                        'job.location_name',
                        $job->payload['location_name']
                    )
            );

        $this->assertSame(
            $job->payload,
            $job->fresh()->payload
        );
    }

    public function test_admin_can_view_print_management_attempt_history(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        /*
         * Prepare first expired attempt.
         */

        $job->attempts()->create([
            'attempt_number' => 1,
            'gateway_id' => 'RESTO-PC-01',

            'claim_token' => (string) Str::uuid(),

            'driver_mode' => 'simulation',
            'status' => 'expired',

            'error_code' => 'CLAIM_EXPIRED',

            'started_at' => now()->subMinutes(5),
            'finished_at' => now()->subMinutes(3),
        ]);

        /*
         * Prepare second successful attempt.
         */

        $job->attempts()->create([
            'attempt_number' => 2,
            'gateway_id' => 'RESTO-PC-01',

            'claim_token' => (string) Str::uuid(),

            'driver_mode' => 'simulation',
            'status' => 'simulated',

            'started_at' => now()->subMinutes(2),

            'dispatch_started_at' => now()->subMinute(),

            'finished_at' => now(),
        ]);

        $job->update([
            'attempt_count' => 2,
            'status' => 'simulated',
            'finished_at' => now(),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->get(
            "/admin/printing/{$job->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->component('Admin/Printing/Detail')
                    ->where('job.status', 'simulated')
                    ->where('job.attempt_count', 2)
                    ->has('attempts', 2)
                    ->where('attempts.0.attempt_number', 1)
                    ->where('attempts.0.status', 'expired')
                    ->where('attempts.0.error_code', 'CLAIM_EXPIRED')
                    ->where('attempts.1.attempt_number', 2)
                    ->where('attempts.1.status', 'simulated')
                    ->where('attempts.1.gateway_id', 'RESTO-PC-01')
                    ->missing('attempts.0.claim_token')
                    ->missing('attempts.1.claim_token')
                    ->missing('attempts.0.error_message')
            );

        $this->assertDatabaseCount(
            'print_job_attempts',
            2
        );
    }

    public function test_print_management_detail_restricts_access(): void
    {
        /*
         * Guest must authenticate.
         */

        $this->get('/admin/printing/1')
            ->assertRedirect(route('login'));

        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->firstOrFail();

        $url = "/admin/printing/{$job->id}";

        /*
         * Staff Resto cannot access Admin detail.
         */

        $this->authenticate($this->resto);

        $this->get($url)
            ->assertForbidden();

        /*
         * Staff Kitchen cannot access Admin detail.
         */

        $kitchen = $this->createStaff(
            'KITCHEN-PRINT-DETAIL',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->get($url)
            ->assertForbidden();

        /*
         * Admin can access existing job.
         */

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->get($url)
            ->assertOk();

        /*
         * Unknown print job returns 404.
         */

        $this->get(
            '/admin/printing/999999999'
        )->assertNotFound();
    }

    public function test_admin_can_view_print_management_gateway_heartbeat(): void
    {
        config([
            'print_gateway.claim_enabled' => false,

            'print_gateway.gateways.RESTO-PC-01.driver_mode' => 'simulation',
        ]);

        $service = app(
            GatewayHeartbeatService::class
        );

        $service->record('RESTO-PC-01');

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $response = $this->getJson(
            '/admin/printing/data'
        )
            ->assertOk()
            ->assertJsonPath(
                'gateway_monitoring.online_timeout_seconds',
                120
            )
            ->assertJsonCount(
                2,
                'gateway_monitoring.gateways'
            );

        $gateways = collect(
            $response->json(
                'gateway_monitoring.gateways'
            )
        )->keyBy('gateway_id');

        $resto = $gateways->get(
            'RESTO-PC-01'
        );

        $kitchen = $gateways->get(
            'KITCHEN-PC-01'
        );

        $this->assertSame(
            'online',
            $resto['status']
        );

        $this->assertSame(
            'never_connected',
            $kitchen['status']
        );

        $this->assertSame(
            'not_required',
            $resto['printer_status']
        );

        $this->assertFalse(
            $resto['claim_enabled']
        );

        foreach ($gateways as $gateway) {

            $this->assertArrayNotHasKey(
                'token_hash',
                $gateway
            );

            $this->assertArrayNotHasKey(
                'token',
                $gateway
            );

            $this->assertArrayNotHasKey(
                'claim_token',
                $gateway
            );
        }

        /*
         * Staff cannot access Admin monitoring.
         */

        $this->authenticate($this->resto);

        $this->getJson('/admin/printing/data')
            ->assertForbidden();

        $kitchenStaff = $this->createStaff(
            'KITCHEN-HEARTBEAT',
            'kitchen_staff'
        );

        $this->authenticate($kitchenStaff);

        $this->getJson('/admin/printing/data')
            ->assertForbidden();
    }

    /*
    |--------------------------------------------------------------------------
    | Print Gateway Heartbeat
    |--------------------------------------------------------------------------
    */

    public function test_print_gateway_heartbeat_works_without_claim(): void
    {
        config([
            'print_gateway.claim_enabled' => false,

            'print_gateway.gateways.RESTO-PC-01.token_hash' => hash('sha256', str_repeat('a', 64)),
        ]);

        $this->postJson(
            '/api/printing/gateway/heartbeat',
            [],
            [
                'X-Gateway-ID' => 'RESTO-PC-01',

                'Authorization' => 'Bearer '.str_repeat('a', 64),
            ]
        )
            ->assertOk()
            ->assertJsonPath('status', 'accepted')
            ->assertJsonPath(
                'gateway_id',
                'RESTO-PC-01'
            );

        $this->assertDatabaseHas(
            'print_gateway_heartbeats',
            [
                'gateway_id' => 'RESTO-PC-01',
            ]
        );

        $this->assertDatabaseCount(
            'print_gateway_heartbeats',
            1
        );

        $this->assertDatabaseCount(
            'print_jobs',
            0
        );

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );
    }

    public function test_print_gateway_heartbeat_rejects_unauthorized_requests(): void
    {
        config([
            'print_gateway.gateways.RESTO-PC-01.token_hash' => hash('sha256', str_repeat('a', 64)),

            'print_gateway.gateways.KITCHEN-PC-01.token_hash' => hash('sha256', str_repeat('b', 64)),
        ]);

        $url = '/api/printing/gateway/heartbeat';

        /*
         * Missing authentication.
         */

        $this->postJson($url)
            ->assertUnauthorized();

        /*
         * Invalid token for Resto.
         */

        $this->postJson(
            $url,
            [],
            [
                'X-Gateway-ID' => 'RESTO-PC-01',

                'Authorization' => 'Bearer '.str_repeat('b', 64),
            ]
        )->assertUnauthorized();

        /*
         * Authenticated Resto cannot override identity.
         */

        $this->postJson(
            $url,
            [
                'gateway_id' => 'KITCHEN-PC-01',
            ],
            [
                'X-Gateway-ID' => 'RESTO-PC-01',

                'Authorization' => 'Bearer '.str_repeat('a', 64),
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('gateway_id');

        $this->assertDatabaseCount(
            'print_gateway_heartbeats',
            0
        );
    }

    public function test_print_gateway_heartbeat_tracks_connection_status(): void
    {
        config([
            'print_gateway.claim_enabled' => false,

            'print_gateway.gateways.RESTO-PC-01.token_hash' => hash('sha256', str_repeat('a', 64)),

            'print_gateway.gateways.KITCHEN-PC-01.token_hash' => hash('sha256', str_repeat('b', 64)),
        ]);

        $this->travelTo(
            now()->startOfSecond()
        );

        $service = app(
            GatewayHeartbeatService::class
        );

        /*
         * Neither gateway has reported activity.
         */

        $initial = collect(
            $service->overview()['gateways']
        )->keyBy('gateway_id');

        $this->assertSame(
            'never_connected',
            $initial['RESTO-PC-01']['status']
        );

        $this->assertSame(
            'never_connected',
            $initial['KITCHEN-PC-01']['status']
        );

        $headers = [
            'X-Gateway-ID' => 'RESTO-PC-01',

            'Authorization' => 'Bearer '.str_repeat('a', 64),
        ];

        $url = '/api/printing/gateway/heartbeat';

        /*
         * Resto becomes online.
         */

        $this->postJson(
            $url,
            [],
            $headers
        )->assertOk();

        $online = collect(
            $service->overview()['gateways']
        )->keyBy('gateway_id');

        $this->assertSame(
            'online',
            $online['RESTO-PC-01']['status']
        );

        $this->assertSame(
            'never_connected',
            $online['KITCHEN-PC-01']['status']
        );

        /*
         * At 119 seconds Resto is still online.
         */

        $this->travel(119)->seconds();

        $beforeTimeout = collect(
            $service->overview()['gateways']
        )->keyBy('gateway_id');

        $this->assertSame(
            'online',
            $beforeTimeout['RESTO-PC-01']['status']
        );

        /*
         * At 120 seconds Resto becomes offline.
         */

        $this->travel(1)->seconds();

        $offline = collect(
            $service->overview()['gateways']
        )->keyBy('gateway_id');

        $this->assertSame(
            'offline',
            $offline['RESTO-PC-01']['status']
        );

        /*
         * Reconnection updates the existing record.
         */

        $this->postJson(
            $url,
            [],
            $headers
        )->assertOk();

        $reconnected = collect(
            $service->overview()['gateways']
        )->keyBy('gateway_id');

        $this->assertSame(
            'online',
            $reconnected['RESTO-PC-01']['status']
        );

        $this->assertSame(
            0,
            $reconnected['RESTO-PC-01']['seconds_ago']
        );

        $this->assertDatabaseCount(
            'print_gateway_heartbeats',
            1
        );

        $this->travelBack();
    }

    /*
    |--------------------------------------------------------------------------
    | Manual Reprint
    |--------------------------------------------------------------------------
    */

    public function test_admin_can_create_manual_reprint(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_DISPATCHED,
            'finished_at' => now(),
        ]);

        $originalPayload = $original->payload;

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $response = $this->postJson(
            "/admin/printing/{$original->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Struk asli rusak',
            ]
        )
            ->assertCreated()
            ->assertJsonPath('replayed', false)
            ->assertJsonPath('job.destination', 'resto')
            ->assertJsonPath('job.copy_number', 2)
            ->assertJsonPath('job.status', 'queued')
            ->assertJsonPath(
                'job.reprint_of_job_id',
                $original->id
            );

        $newJob = PrintJob::query()->findOrFail(
            $response->json('job.id')
        );

        $this->assertEquals(
            $admin->id,
            $newJob->requested_by_user_id
        );

        $this->assertSame(
            'Struk asli rusak',
            $newJob->reprint_reason
        );

        $this->assertSame(
            $originalPayload,
            $newJob->payload
        );

        $this->assertSame(
            $originalPayload,
            $original->fresh()->payload
        );

        $this->assertSame(
            'dispatched',
            $original->fresh()->status
        );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );

        $this->assertDatabaseCount(
            'captain_order_items',
            2
        );

        $this->assertDatabaseCount(
            'print_jobs',
            3
        );

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );
    }

    public function test_manual_reprint_is_idempotent(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $job->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $this->authenticate($this->resto);

        $url = "/resto/printing/{$job->id}/reprint";

        $payload = [
            'request_key' => (string) Str::uuid(),

            'reason' => 'Struk hilang',
        ];

        $first = $this->postJson(
            $url,
            $payload
        )
            ->assertCreated()
            ->assertJsonPath('replayed', false)
            ->json('job.id');

        $second = $this->postJson(
            $url,
            $payload
        )
            ->assertOk()
            ->assertJsonPath('replayed', true)
            ->json('job.id');

        $this->assertSame(
            $first,
            $second
        );

        /*
         * Same key with a different reason
         * must be rejected.
         */

        $this->postJson(
            $url,
            [
                ...$payload,

                'reason' => 'Alasan berbeda',
            ]
        )->assertStatus(409);

        $this->assertDatabaseCount(
            'print_jobs',
            3
        );
    }

    public function test_manual_reprint_increments_copy_number(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $this->authenticate($this->resto);

        /*
         * Create Copy 2.
         */

        $copyTwoId = $this->postJson(
            "/resto/printing/{$original->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Cetak ulang kedua',
            ]
        )
            ->assertCreated()
            ->assertJsonPath('job.copy_number', 2)
            ->json('job.id');

        /*
         * Original is no longer the latest copy.
         */

        $this->postJson(
            "/resto/printing/{$original->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Permintaan tambahan',
            ]
        )->assertStatus(409);

        /*
         * Copy 2 is still queued.
         */

        $this->postJson(
            "/resto/printing/{$copyTwoId}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Belum selesai',
            ]
        )->assertStatus(409);

        /*
         * Prepare Copy 2 as completed.
         */

        PrintJob::query()
            ->findOrFail($copyTwoId)
            ->update([
                'status' => PrintJob::STATUS_SIMULATED,

                'finished_at' => now(),
            ]);

        /*
         * Create Copy 3.
         */

        $this->postJson(
            "/resto/printing/{$copyTwoId}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Cetak ulang ketiga',
            ]
        )
            ->assertCreated()
            ->assertJsonPath('job.copy_number', 3)
            ->assertJsonPath(
                'job.reprint_of_job_id',
                $copyTwoId
            );

        $this->assertDatabaseCount(
            'print_jobs',
            4
        );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );
    }

    public function test_manual_reprint_enforces_destination_permissions(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $restoJob = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $kitchenJob = PrintJob::query()
            ->where('destination', 'kitchen')
            ->firstOrFail();

        PrintJob::query()->update([
            'status' => PrintJob::STATUS_SIMULATED,

            'finished_at' => now(),
        ]);

        /*
         * Staff Resto cannot reprint Kitchen.
         */

        $this->authenticate($this->resto);

        $this->postJson(
            "/resto/printing/{$kitchenJob->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Percobaan akses Kitchen',
            ]
        )->assertForbidden();

        /*
         * Staff Resto cannot use Admin endpoint.
         */

        $this->postJson(
            "/admin/printing/{$restoJob->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Percobaan akses Admin',
            ]
        )->assertForbidden();

        /*
         * Staff Resto can reprint Resto.
         */

        $this->postJson(
            "/resto/printing/{$restoJob->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Struk Resto rusak',
            ]
        )
            ->assertCreated()
            ->assertJsonPath(
                'job.destination',
                'resto'
            );

        /*
         * Staff Kitchen cannot reprint Resto.
         */

        $kitchen = $this->createStaff(
            'KITCHEN-REPRINT',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->postJson(
            "/kitchen/printing/{$restoJob->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Percobaan akses Resto',
            ]
        )->assertForbidden();

        /*
         * Staff Kitchen can reprint Kitchen.
         */

        $this->postJson(
            "/kitchen/printing/{$kitchenJob->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Struk Kitchen rusak',
            ]
        )
            ->assertCreated()
            ->assertJsonPath(
                'job.destination',
                'kitchen'
            );

        $this->assertDatabaseCount(
            'print_jobs',
            4
        );
    }

    public function test_manual_reprint_rejects_unsafe_statuses(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $statuses = [
            PrintJob::STATUS_QUEUED,

            PrintJob::STATUS_CLAIMED,

            PrintJob::STATUS_DISPATCHING,

            PrintJob::STATUS_FAILED,

            PrintJob::STATUS_UNCERTAIN,

            PrintJob::STATUS_CANCELLED,
        ];

        foreach ($statuses as $status) {

            $job->update([
                'status' => $status,
            ]);

            $this->postJson(
                "/admin/printing/{$job->id}/reprint",
                [
                    'request_key' => (string) Str::uuid(),

                    'reason' => 'Testing status reprint',
                ]
            )->assertStatus(409);
        }

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );
    }

    public function test_manual_reprint_validates_request(): void
    {
        /*
         * Guest must authenticate.
         */

        $this->postJson(
            '/admin/printing/1/reprint'
        )->assertUnauthorized();

        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $job->update([
            'status' => PrintJob::STATUS_SIMULATED,

            'finished_at' => now(),
        ]);

        $this->authenticate($this->resto);

        $url = "/resto/printing/{$job->id}/reprint";

        /*
         * Missing reason and request key.
         */

        $this->postJson(
            $url,
            []
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'reason',
                'request_key',
            ]);

        /*
         * Invalid UUID.
         */

        $this->postJson(
            $url,
            [
                'request_key' => 'invalid-key',

                'reason' => 'Struk rusak',
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('request_key');

        /*
         * Client cannot override protected fields.
         */

        $this->postJson(
            $url,
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Struk rusak',

                'destination' => 'kitchen',

                'copy_number' => 99,

                'requested_by_user_id' => 999,
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'destination',

                'copy_number',

                'requested_by_user_id',
            ]);

        /*
         * Unknown print job.
         */

        $this->postJson(
            '/resto/printing/999999999/reprint',
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Struk rusak',
            ]
        )->assertNotFound();

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );
    }

    public function test_print_reprint_availability_follows_job_status(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        $url = "/admin/printing/{$job->id}";

        /*
         * Queued job cannot be reprinted.
         */

        $this->get($url)
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->component('Admin/Printing/Detail')
                    ->where('reprint.allowed', false)
                    ->where(
                        'reprint.latest_job_id',
                        $job->id
                    )
                    ->where('reprint.latest_copy_number', 1)
                    ->where('reprint.next_copy_number', null)
                    ->where('reprint.claim_enabled', false)
            );

        /*
         * Completed job can be reprinted.
         */

        $job->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $this->get($url)
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('reprint.allowed', true)
                    ->where('reprint.reason', null)
                    ->where('reprint.next_copy_number', 2)
            );

        /*
         * Opening the detail page must not create
         * any additional print jobs.
         */

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );
    }

    public function test_print_reprint_detail_exposes_latest_copy_and_audit(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        /*
         * Create Copy 2.
         */

        $copyId = $this->postJson(
            "/admin/printing/{$original->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Struk asli rusak',
            ]
        )
            ->assertCreated()
            ->assertJsonPath('job.copy_number', 2)
            ->json('job.id');

        /*
         * Original is no longer the latest copy.
         */

        $this->get(
            "/admin/printing/{$original->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('reprint.allowed', false)
                    ->where(
                        'reprint.latest_job_id',
                        $copyId
                    )
                    ->where(
                        'reprint.latest_copy_number',
                        2
                    )
                    ->where(
                        'reprint.next_copy_number',
                        null
                    )
            );

        /*
         * Copy 2 exposes audit information.
         */

        $this->get(
            "/admin/printing/{$copyId}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('job.copy_number', 2)
                    ->where(
                        'job.reprint_of_job_id',
                        $original->id
                    )
                    ->where(
                        'job.reprint_reason',
                        'Struk asli rusak'
                    )
                    ->where(
                        'job.requested_by_username',
                        $admin->username
                    )
                    ->where('reprint.allowed', false)
                    ->where(
                        'receipt.text',
                        fn ($text) => str_contains(
                            $text,
                            'REPRINT'
                        )
                    )
                    ->missing('job.request_key')
            );

        /*
         * Complete Copy 2 in the test database.
         */

        PrintJob::query()
            ->findOrFail($copyId)
            ->update([
                'status' => PrintJob::STATUS_SIMULATED,
                'finished_at' => now(),
            ]);

        /*
         * Copy 3 becomes available.
         */

        $this->get(
            "/admin/printing/{$copyId}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('reprint.allowed', true)
                    ->where('reprint.next_copy_number', 3)
            );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );

        $this->assertDatabaseCount(
            'print_jobs',
            3
        );
    }

    public function test_print_reprint_availability_blocks_unresolved_related_jobs(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $copyId = $this->postJson(
            "/admin/printing/{$original->id}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Testing cetak ulang',
            ]
        )
            ->assertCreated()
            ->json('job.id');

        $copy = PrintJob::query()
            ->findOrFail($copyId);

        $copy->update([
            'status' => PrintJob::STATUS_SIMULATED,

            'finished_at' => now(),
        ]);

        /*
         * Defensive test:
         * an older related job has an uncertain outcome.
         */

        $original->update([
            'status' => PrintJob::STATUS_UNCERTAIN,
        ]);

        $this->get(
            "/admin/printing/{$copyId}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('reprint.allowed', false)
                    ->where(
                        'reprint.next_copy_number',
                        null
                    )
            );

        /*
         * Backend must also reject the request.
         */

        $this->postJson(
            "/admin/printing/{$copyId}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Percobaan cetak ulang',
            ]
        )->assertStatus(409);

        /*
         * Original receipt version is unsupported.
         */

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,

            'payload_version' => 2,
        ]);

        $this->get(
            "/admin/printing/{$copyId}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('reprint.allowed', false)
                    ->where(
                        'reprint.reason',
                        'Snapshot struk tidak tersedia atau tidak didukung.'
                    )
            );

        $this->postJson(
            "/admin/printing/{$copyId}/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'reason' => 'Percobaan snapshot',
            ]
        )->assertStatus(409);

        $this->assertDatabaseCount(
            'print_jobs',
            3
        );
    }

    public function test_co_based_reprint_remains_available_from_original_detail(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $url = "/admin/printing/orders/{$original->captain_order_id}/resto/reprint";

        $copyId = $this->postJson($url, [
            'request_key' => (string) Str::uuid(),
            'expected_latest_job_id' => $original->id,
            'reason' => 'Cetak ulang pertama',
        ])
            ->assertCreated()
            ->assertJsonPath('job.copy_number', 2)
            ->json('job.id');

        /*
         * Reprint is temporarily blocked while
         * the latest job is queued.
         */

        $this->get(
            "/admin/printing/{$original->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('reprint.allowed', false)
                    ->where('reprint.latest_job_id', $copyId)
                    ->where('reprint.latest_status', 'queued')
            );

        PrintJob::findOrFail($copyId)->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        /*
         * Original detail becomes eligible again
         * once the latest reprint has completed.
         */

        $this->get(
            "/admin/printing/{$original->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('job.id', $original->id)
                    ->where('job.copy_number', 1)
                    ->where('reprint.allowed', true)
                    ->where('reprint.latest_job_id', $copyId)
                    ->where('reprint.latest_status', 'simulated')
                    ->where('reprint.next_copy_number', 3)
            );

        $this->postJson($url, [
            'request_key' => (string) Str::uuid(),
            'expected_latest_job_id' => $copyId,
            'reason' => 'Cetak ulang kedua',
        ])
            ->assertCreated()
            ->assertJsonPath('job.copy_number', 3)
            ->assertJsonPath('job.reprint_of_job_id', $copyId);

        $this->assertDatabaseCount('captain_orders', 1);

        $this->assertDatabaseCount('captain_order_items', 2);

        $this->assertDatabaseCount('print_jobs', 4);

        $this->assertSame(
            'simulated',
            $original->fresh()->status
        );
    }

    public function test_co_based_reprint_replays_and_rejects_stale_source(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',
            'employee_id' => null,
            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $url = "/admin/printing/orders/{$original->captain_order_id}/resto/reprint";

        $payload = [
            'request_key' => (string) Str::uuid(),

            'expected_latest_job_id' => $original->id,

            'reason' => 'Struk asli rusak',
        ];

        $copyId = $this->postJson(
            $url,
            $payload
        )
            ->assertCreated()
            ->json('job.id');

        /*
         * Queued print job cannot be reprinted.
         */

        $this->postJson($url, [
            'request_key' => (string) Str::uuid(),
            'expected_latest_job_id' => $copyId,
            'reason' => 'Percobaan saat antrean aktif',
        ])->assertStatus(409);

        PrintJob::findOrFail($copyId)->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        /*
         * Retrying the same request must return
         * the previously created job.
         */

        $this->postJson($url, $payload)
            ->assertOk()
            ->assertJsonPath('replayed', true)
            ->assertJsonPath('job.id', $copyId);

        /*
         * A new request with outdated source
         * information must be rejected.
         */

        $this->postJson($url, [
            'request_key' => (string) Str::uuid(),
            'expected_latest_job_id' => $original->id,
            'reason' => 'Permintaan dengan data lama',
        ])->assertStatus(409);

        $this->assertDatabaseCount('print_jobs', 3);
    }

    public function test_co_based_reprint_is_allowed_after_session_is_closed(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        /*
         * Prepare a closed session in the test database.
         */

        $orderSession = OrderSession::findOrFail(
            $session['id']
        );

        $orderSession->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_by_user_id' => $this->resto->id,

            'closed_at' => now(),
        ]);

        $this->authenticate($this->resto);

        $this->postJson(
            "/resto/printing/orders/{$original->captain_order_id}/resto/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $original->id,

                'reason' => 'Tamu meminta cetak ulang',
            ]
        )
            ->assertCreated()
            ->assertJsonPath('job.destination', 'resto')
            ->assertJsonPath('job.copy_number', 2);

        $this->assertSame(
            OrderSession::STATUS_CLOSED,
            $orderSession->fresh()->status
        );

        $this->assertDatabaseCount('order_sessions', 1);

        $this->assertDatabaseCount('captain_orders', 1);

        $this->assertDatabaseCount('captain_order_items', 2);

        $this->assertDatabaseCount('print_jobs', 3);
    }

    public function test_co_based_reprint_enforces_destination_and_order_scope(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $restoJob = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $kitchenJob = PrintJob::query()
            ->where('destination', 'kitchen')
            ->firstOrFail();

        PrintJob::query()->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $orderId = $restoJob->captain_order_id;

        $this->authenticate($this->resto);

        /*
         * Staff Resto cannot reprint Kitchen.
         */

        $this->postJson(
            "/resto/printing/orders/{$orderId}/kitchen/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $kitchenJob->id,

                'reason' => 'Percobaan akses Kitchen',
            ]
        )->assertForbidden();

        /*
         * Staff Resto cannot use a Kitchen job
         * as the source for Resto.
         */

        $this->postJson(
            "/resto/printing/orders/{$orderId}/resto/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $kitchenJob->id,

                'reason' => 'Sumber tidak sesuai',
            ]
        )->assertNotFound();

        $secondOrderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        /*
         * A source from another CO must be rejected.
         */

        $this->postJson(
            "/resto/printing/orders/{$secondOrderId}/resto/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $restoJob->id,

                'reason' => 'CO tidak sesuai',
            ]
        )->assertNotFound();

        $kitchen = $this->createStaff(
            'KITCHEN-CO-REPRINT',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * Staff Kitchen cannot reprint Resto.
         */

        $this->postJson(
            "/kitchen/printing/orders/{$orderId}/resto/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $restoJob->id,

                'reason' => 'Percobaan akses Resto',
            ]
        )->assertForbidden();

        /*
         * Staff Kitchen can reprint Kitchen.
         */

        $this->postJson(
            "/kitchen/printing/orders/{$orderId}/kitchen/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $kitchenJob->id,

                'reason' => 'Struk Kitchen rusak',
            ]
        )
            ->assertCreated()
            ->assertJsonPath('job.destination', 'kitchen')
            ->assertJsonPath('job.copy_number', 2);

        $this->assertDatabaseCount('captain_orders', 2);

        $this->assertDatabaseCount('print_jobs', 5);
    }

    public function test_admin_can_view_co_printing_history(): void
    {
        $session = $this->openSession();

        /*
         * Create two different Captain Orders.
         */

        $firstOrderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $secondOrderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $original = PrintJob::query()
            ->where('captain_order_id', $firstOrderId)
            ->where('destination', 'resto')
            ->firstOrFail();

        $kitchenJob = PrintJob::query()
            ->where('captain_order_id', $firstOrderId)
            ->where('destination', 'kitchen')
            ->firstOrFail();

        $original->update([
            'status' => PrintJob::STATUS_SIMULATED,

            'finished_at' => now(),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        /*
         * Create a manual reprint.
         */

        $copyId = $this->postJson(
            "/admin/printing/orders/{$firstOrderId}/resto/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $original->id,

                'reason' => 'Struk asli rusak',
            ]
        )
            ->assertCreated()
            ->json('job.id');

        /*
         * The original detail contains all
         * printing activities from the same CO.
         */

        $this->get(
            "/admin/printing/{$original->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page

                    ->component('Admin/Printing/Detail')

                    ->where('printing_history.total', 3)

                    ->has('printing_history.items', 3)

                    ->where(
                        'printing_history.items.0.id',
                        $copyId
                    )

                    ->where(
                        'printing_history.items.0.activity',
                        'reprint'
                    )

                    ->where(
                        'printing_history.items.0.destination',
                        'resto'
                    )

                    ->where(
                        'printing_history.items.0.reason',
                        'Struk asli rusak'
                    )

                    ->where(
                        'printing_history.items.0.requested_by_username',
                        $admin->username
                    )

                    ->where(
                        'printing_history.items.0.status',
                        'queued'
                    )

                    ->where(
                        'printing_history.items',
                        function ($items) use (
                            $firstOrderId,
                            $original,
                            $kitchenJob
                        ) {

                            $items = collect($items);

                            return $items->every(
                                fn ($item) => (int) $item['captain_order_id']
                                        === (int) $firstOrderId
                            )

                            && $items->contains(
                                'id',
                                $original->id
                            )

                            && $items->contains(
                                'id',
                                $kitchenJob->id
                            )

                            && $items
                                ->where('activity', 'automatic')
                                ->count() === 2;
                        }
                    )

                    ->missing(
                        'printing_history.items.0.request_key'
                    )

                    ->missing(
                        'printing_history.items.0.payload'
                    )

                    ->missing(
                        'printing_history.items.0.claim_token'
                    )
            );

        /*
         * Opening Kitchen detail must display
         * the same Captain Order history.
         */

        $this->get(
            "/admin/printing/{$kitchenJob->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page

                    ->where('printing_history.total', 3)

                    ->where(
                        'printing_history.items.0.id',
                        $copyId
                    )
            );

        /*
         * Another Captain Order has its own history.
         */

        $secondJob = PrintJob::query()
            ->where('captain_order_id', $secondOrderId)
            ->firstOrFail();

        $this->get(
            "/admin/printing/{$secondJob->id}"
        )
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page
                    ->where('printing_history.total', 2)
            );

        $this->assertDatabaseCount(
            'captain_orders',
            2
        );

        $this->assertDatabaseCount(
            'print_jobs',
            5
        );
    }

    public function test_admin_can_paginate_co_printing_history(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $original = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        /*
         * Prepare 15 additional activities
         * for pagination testing.
         */

        $previousId = $original->id;

        for ($copy = 2; $copy <= 16; $copy++) {

            $job = $original->replicate([
                'request_key',
            ]);

            $job->copy_number = $copy;

            $job->request_key =
                (string) Str::uuid();

            $job->reprint_of_job_id =
                $previousId;

            $job->reprint_reason =
                'Testing pagination';

            $job->save();

            $previousId = $job->id;
        }

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $url = "/admin/printing/{$original->id}";

        /*
         * Page one.
         */

        $this->get($url.'?history_page=1')
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page

                    ->where(
                        'printing_history.total',
                        17
                    )

                    ->where(
                        'printing_history.per_page',
                        15
                    )

                    ->where(
                        'printing_history.current_page',
                        1
                    )

                    ->where(
                        'printing_history.last_page',
                        2
                    )

                    ->has(
                        'printing_history.items',
                        15
                    )

                    ->where(
                        'printing_history.items.0.id',
                        $previousId
                    )
            );

        /*
         * Page two.
         */

        $this->get($url.'?history_page=2')
            ->assertOk()
            ->assertInertia(
                fn (
                    AssertableInertia $page
                ) => $page

                    ->where(
                        'printing_history.current_page',
                        2
                    )

                    ->where(
                        'printing_history.from',
                        16
                    )

                    ->where(
                        'printing_history.to',
                        17
                    )

                    ->has(
                        'printing_history.items',
                        2
                    )
            );

        $this->assertDatabaseCount(
            'print_jobs',
            17
        );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );
    }

    public function test_admin_printing_history_is_read_only_and_restricted(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $job = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $url = "/admin/printing/{$job->id}";

        $originalPayload = $job->payload;

        /*
         * Staff Resto cannot access
         * the Admin printing history.
         */

        $this->authenticate($this->resto);

        $this->get($url)
            ->assertForbidden();

        /*
         * Staff Kitchen cannot access
         * the Admin printing history.
         */

        $kitchen = $this->createStaff(
            'KITCHEN-PRINT-HISTORY',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->get($url)
            ->assertForbidden();

        /*
         * Admin can view the history.
         */

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        for ($i = 0; $i < 3; $i++) {

            $this->get($url)
                ->assertOk()
                ->assertInertia(
                    fn (
                        AssertableInertia $page
                    ) => $page

                        ->where(
                            'printing_history.total',
                            2
                        )
                );
        }

        /*
         * Viewing history must not create
         * or modify any print jobs.
         */

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );

        $this->assertDatabaseCount(
            'captain_order_items',
            2
        );

        $this->assertSame(
            PrintJob::STATUS_QUEUED,
            $job->fresh()->status
        );

        $this->assertSame(
            $originalPayload,
            $job->fresh()->payload
        );
    }

    public function test_order_printing_info_resto_supports_reprint(): void
    {
        $session = $this->openSession();

        $orderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $restoJob = PrintJob::query()
            ->where('captain_order_id', $orderId)
            ->where('destination', 'resto')
            ->firstOrFail();

        $this->authenticate($this->resto);

        $url = "/resto/printing/orders/{$orderId}/resto";

        /*
         * Original is still queued.
         */

        $response = $this->getJson($url)
            ->assertOk()
            ->assertJsonPath('actor_id', $this->resto->id)
            ->assertJsonPath('captain_order_id', $orderId)
            ->assertJsonPath('destination', 'resto')
            ->assertJsonPath('reprint.allowed', false)
            ->assertJsonPath('reprint.latest_status', 'queued')
            ->assertJsonPath('history_total', 1)
            ->assertJsonCount(1, 'history')
            ->assertJsonPath('history.0.id', $restoJob->id)
            ->assertJsonPath('history.0.activity', 'automatic')
            ->assertJsonMissingPath('history.0.request_key')
            ->assertJsonMissingPath('history.0.claim_token')
            ->assertJsonMissingPath('history.0.payload');

        $receipt = $response->json('receipt.text');

        $this->assertStringContainsString(
            'Nasi Goreng',
            $receipt
        );

        $this->assertStringContainsString(
            'Es Teh',
            $receipt
        );

        /*
         * Complete the original job.
         */

        $restoJob->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $this->getJson($url)
            ->assertOk()
            ->assertJsonPath('reprint.allowed', true)
            ->assertJsonPath('reprint.latest_job_id', $restoJob->id);

        /*
         * Staff Resto requests a reprint.
         */

        $copyId = $this->postJson($url.'/reprint', [
            'request_key' => (string) Str::uuid(),

            'expected_latest_job_id' => $restoJob->id,

            'reason' => 'Struk asli rusak',
        ])
            ->assertCreated()
            ->assertJsonPath('job.copy_number', 2)
            ->json('job.id');

        /*
         * Refresh printing information.
         */

        $this->getJson($url)
            ->assertOk()
            ->assertJsonPath('reprint.allowed', false)
            ->assertJsonPath('reprint.latest_status', 'queued')
            ->assertJsonPath('reprint.latest_job_id', $copyId)
            ->assertJsonPath('history_total', 2)
            ->assertJsonPath('history.0.activity', 'reprint')
            ->assertJsonPath('history.0.id', $copyId)
            ->assertJsonPath('history.0.reason', 'Struk asli rusak')
            ->assertJsonPath(
                'history.0.requested_by_username',
                $this->resto->username
            )
            ->assertJsonPath('receipt.text', $receipt);

        $this->assertDatabaseCount('captain_orders', 1);

        $this->assertDatabaseCount('captain_order_items', 2);

        $this->assertDatabaseCount('print_jobs', 3);
    }

    public function test_order_printing_info_supports_closed_sessions(): void
    {
        $session = $this->openSession();

        $orderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $job = PrintJob::query()
            ->where('captain_order_id', $orderId)
            ->where('destination', 'resto')
            ->firstOrFail();

        $job->update([
            'status' => PrintJob::STATUS_SIMULATED,
            'finished_at' => now(),
        ]);

        $orderSession = OrderSession::findOrFail(
            $session['id']
        );

        $orderSession->update([
            'status' => OrderSession::STATUS_CLOSED,

            'closed_by_user_id' => $this->resto->id,

            'closed_at' => now(),
        ]);

        $this->authenticate($this->resto);

        $url = "/resto/printing/orders/{$orderId}/resto";

        $this->getJson($url)
            ->assertOk()
            ->assertJsonPath('reprint.allowed', true)
            ->assertJsonPath('history_total', 1);

        $this->postJson($url.'/reprint', [
            'request_key' => (string) Str::uuid(),

            'expected_latest_job_id' => $job->id,

            'reason' => 'Tamu meminta cetak ulang',
        ])
            ->assertCreated()
            ->assertJsonPath('job.destination', 'resto');

        $this->getJson($url)
            ->assertOk()
            ->assertJsonPath('history_total', 2);

        $this->assertSame(
            OrderSession::STATUS_CLOSED,
            $orderSession->fresh()->status
        );

        $this->assertDatabaseCount('captain_orders', 1);

        $this->assertDatabaseCount('captain_order_items', 2);

        $this->assertDatabaseCount('print_jobs', 3);
    }

    public function test_order_printing_info_enforces_destination_permissions(): void
    {
        /*
         * Unauthenticated requests are rejected.
         */

        $this->getJson('/resto/printing/orders/1/resto')
            ->assertUnauthorized();

        $session = $this->openSession();

        $orderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $this->authenticate($this->resto);

        $this->getJson(
            "/resto/printing/orders/{$orderId}/resto"
        )->assertOk();

        $this->getJson(
            "/resto/printing/orders/{$orderId}/kitchen"
        )->assertForbidden();

        $this->getJson(
            "/kitchen/printing/orders/{$orderId}/kitchen"
        )->assertForbidden();

        $this->getJson(
            '/resto/printing/orders/999999999/resto'
        )->assertNotFound();

        /*
         * Kitchen authorization.
         */

        $kitchen = $this->createStaff(
            'KITCHEN-PRINT-INFO',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson(
            "/kitchen/printing/orders/{$orderId}/resto"
        )->assertForbidden();

        $response = $this->getJson(
            "/kitchen/printing/orders/{$orderId}/kitchen"
        )
            ->assertOk()
            ->assertJsonPath('destination', 'kitchen')
            ->assertJsonPath('history_total', 1);

        $receipt = $response->json('receipt.text');

        $this->assertStringContainsString(
            'Nasi Goreng',
            $receipt
        );

        $this->assertStringNotContainsString(
            'Es Teh',
            $receipt
        );

        /*
         * Admin can access both destinations.
         */

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        $this->getJson(
            "/admin/printing/orders/{$orderId}/resto"
        )->assertOk();

        $this->getJson(
            "/admin/printing/orders/{$orderId}/kitchen"
        )->assertOk();

        $this->assertDatabaseCount('print_jobs', 2);

        $this->assertDatabaseCount('print_job_attempts', 0);
    }

    public function test_order_printing_info_handles_missing_kitchen_receipt(): void
    {
        $session = $this->openSession();

        $orderId = $this->postJson(
            "/resto/order-sessions/{$session['id']}/orders",
            $this->printingPayload($session, [
                $this->printingDrink(),
            ])
        )
            ->assertCreated()
            ->json('order.id');

        $this->authenticate($this->resto);

        $this->getJson(
            "/resto/printing/orders/{$orderId}/resto"
        )
            ->assertOk()
            ->assertJsonPath('history_total', 1);

        $kitchen = $this->createStaff(
            'KITCHEN-NO-RECEIPT',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson(
            "/kitchen/printing/orders/{$orderId}/kitchen"
        )
            ->assertOk()
            ->assertJsonPath('reprint.allowed', false)
            ->assertJsonPath('reprint.latest_job_id', null)
            ->assertJsonPath('reprint.latest_status', null)
            ->assertJsonPath('receipt.text', null)
            ->assertJsonPath('history_total', 0)
            ->assertJsonCount(0, 'history');

        $this->assertDatabaseCount('print_jobs', 1);

        $this->assertDatabaseCount('captain_orders', 1);
    }

    /*
|--------------------------------------------------------------------------
| Print Recovery Test Helpers
|--------------------------------------------------------------------------
*/

    private function prepareRecoveryJob(
        bool $uncertain = false,
        string $driver = PrintJobAttempt::DRIVER_SIMULATION
    ): PrintJob {

        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        /*
         * Claim directly through the queue service.
         * No physical printer is involved.
         */

        $claim = app(PrintQueueService::class)
            ->claimNext(
                PrintJob::DESTINATION_RESTO,
                'RESTO-PC-01',
                $driver,
                $driver === PrintJobAttempt::DRIVER_WINDOWS
                    ? 'Test Printer'
                    : null
            );

        $this->assertNotNull($claim);

        $this->assertSame(
            $orderId,
            (int) $claim['captain_order_id']
        );

        $gateway = [

            'gateway_id' => 'RESTO-PC-01',

            'destination' => PrintJob::DESTINATION_RESTO,
        ];

        $lifecycle = app(
            PrintJobLifecycleService::class
        );

        /*
         * Starting dispatch creates an uncertain
         * outcome if the attempt subsequently fails.
         */

        if ($uncertain) {

            $lifecycle->startDispatch(
                $claim['job_id'],
                $gateway,
                $claim['claim_token']
            );
        }

        $lifecycle->fail(
            $claim['job_id'],
            $gateway,
            $claim['claim_token'],
            'TEST_FAILURE',
            'Simulated recovery test failure.'
        );

        return PrintJob::query()
            ->findOrFail(
                $claim['job_id']
            );
    }

    private function authenticateRecoveryAdmin(): User
    {
        $admin = User::factory()->create([

            'username' => 'admin-recovery-test',

            'role' => 'admin',

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        return $admin;
    }

    private function manualRecoveryRequest(
        PrintJob $job,
        string $action,
        array $overrides = []
    ): array {

        return array_replace([

            'request_key' => (string) Str::uuid(),

            'action' => $action,

            'expected_status' => $job->status,

            'expected_attempt_number' => $job->attempt_count,

            'reason' => 'Recovery printing test.',

            'confirmed' => true,

        ], $overrides);
    }

    /*
    |--------------------------------------------------------------------------
    | Manual Print Recovery
    |--------------------------------------------------------------------------
    */

    public function test_admin_can_retry_failed_print_job_without_new_copy(): void
    {
        $job = $this->prepareRecoveryJob();

        $admin = $this->authenticateRecoveryAdmin();

        $originalPayload = $job->payload;

        $originalRequestKey = $job->request_key;

        $jobCount = PrintJob::query()->count();

        $originalAttempt = $job->attempts()
            ->firstOrFail();

        config([
            'print_gateway.claim_enabled' => true,
        ]);

        $payload = $this->manualRecoveryRequest(
            $job,
            PrintJobRecovery::ACTION_RETRY_FAILED
        );

        $this->postJson(
            "/admin/printing/{$job->id}/recovery",
            $payload
        )
            ->assertCreated()
            ->assertJsonPath('replayed', false)
            ->assertJsonPath(
                'recovery.previous_status',
                PrintJob::STATUS_FAILED
            )
            ->assertJsonPath(
                'recovery.new_status',
                PrintJob::STATUS_QUEUED
            )
            ->assertJsonPath(
                'recovery.attempt_number',
                1
            );

        $fresh = $job->fresh();

        $this->assertSame(
            PrintJob::STATUS_QUEUED,
            $fresh->status
        );

        $this->assertSame(
            1,
            $fresh->copy_number
        );

        $this->assertSame(
            1,
            $fresh->attempt_count
        );

        $this->assertSame(
            $originalPayload,
            $fresh->payload
        );

        $this->assertSame(
            $originalRequestKey,
            $fresh->request_key
        );

        $this->assertSame(
            $jobCount,
            PrintJob::query()->count()
        );

        $this->assertNull(
            $fresh->finished_at
        );

        $this->assertDatabaseHas(
            'print_job_recoveries',
            [
                'print_job_id' => $job->id,

                'print_job_attempt_id' => $originalAttempt->id,

                'performed_by_user_id' => $admin->id,

                'action' => PrintJobRecovery::ACTION_RETRY_FAILED,

                'previous_status' => PrintJob::STATUS_FAILED,

                'new_status' => PrintJob::STATUS_QUEUED,
            ]
        );

        /*
         * The previous failed attempt is preserved.
         */

        $this->assertSame(
            PrintJobAttempt::STATUS_FAILED,
            $originalAttempt->fresh()->status
        );

        $this->assertSame(
            'TEST_FAILURE',
            $originalAttempt->fresh()->error_code
        );

        /*
         * Subsequent gateway claim creates
         * a new attempt, not a new copy.
         */

        $claim = app(PrintQueueService::class)
            ->claimNext(
                PrintJob::DESTINATION_RESTO,
                'RESTO-PC-01',
                PrintJobAttempt::DRIVER_SIMULATION
            );

        $this->assertNotNull($claim);

        $this->assertSame(
            $job->id,
            $claim['job_id']
        );

        $this->assertSame(
            1,
            $claim['copy_number']
        );

        $this->assertSame(
            2,
            $claim['attempt_number']
        );

        $this->assertNotSame(
            $originalAttempt->claim_token,
            $claim['claim_token']
        );

        $this->assertSame(
            2,
            $job->attempts()->count()
        );
    }

    public function test_manual_print_recovery_is_idempotent(): void
    {
        $job = $this->prepareRecoveryJob();

        $this->authenticateRecoveryAdmin();

        $payload = $this->manualRecoveryRequest(
            $job,
            PrintJobRecovery::ACTION_RETRY_FAILED
        );

        $url = "/admin/printing/{$job->id}/recovery";

        $recoveryId = $this->postJson(
            $url,
            $payload
        )
            ->assertCreated()
            ->json('recovery.id');

        /*
         * Replay the same request.
         */

        $this->postJson(
            $url,
            $payload
        )
            ->assertOk()
            ->assertJsonPath('replayed', true)
            ->assertJsonPath(
                'recovery.id',
                $recoveryId
            );

        /*
         * Reusing the request key with different
         * information is not allowed.
         */

        $this->postJson(
            $url,
            array_replace($payload, [
                'reason' => 'Different recovery reason.',
            ])
        )->assertConflict();

        /*
         * A different request key cannot recover
         * the same outdated print attempt again.
         */

        $this->postJson(
            $url,
            array_replace($payload, [
                'request_key' => (string) Str::uuid(),
            ])
        )->assertConflict();

        $this->assertDatabaseCount(
            'print_job_recoveries',
            1
        );

        $this->assertSame(
            PrintJob::STATUS_QUEUED,
            $job->fresh()->status
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Uncertain Print Recovery
    |--------------------------------------------------------------------------
    */

    public function test_uncertain_recovery_requires_claim_to_be_disabled(): void
    {
        $job = $this->prepareRecoveryJob(
            uncertain: true,
            driver: PrintJobAttempt::DRIVER_WINDOWS
        );

        $this->authenticateRecoveryAdmin();

        config([
            'print_gateway.claim_enabled' => true,
        ]);

        foreach ([
            PrintJobRecovery::ACTION_RETRY_UNCERTAIN,

            PrintJobRecovery::ACTION_CONFIRM_COMPLETED,

        ] as $action) {

            $this->postJson(
                "/admin/printing/{$job->id}/recovery",

                $this->manualRecoveryRequest(
                    $job,
                    $action
                )
            )->assertConflict();
        }

        $this->assertSame(
            PrintJob::STATUS_UNCERTAIN,
            $job->fresh()->status
        );

        $this->assertDatabaseCount(
            'print_job_recoveries',
            0
        );
    }

    public function test_admin_can_retry_uncertain_job_after_manual_confirmation(): void
    {
        $job = $this->prepareRecoveryJob(
            uncertain: true,
            driver: PrintJobAttempt::DRIVER_WINDOWS
        );

        $this->authenticateRecoveryAdmin();

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        $attempt = $job->attempts()
            ->firstOrFail();

        $this->postJson(
            "/admin/printing/{$job->id}/recovery",

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_RETRY_UNCERTAIN,
                [
                    'reason' => 'Gateway dihentikan dan antrean printer diperiksa. Struk belum tercetak.',
                ]
            )
        )
            ->assertCreated()
            ->assertJsonPath(
                'recovery.previous_status',
                PrintJob::STATUS_UNCERTAIN
            )
            ->assertJsonPath(
                'recovery.new_status',
                PrintJob::STATUS_QUEUED
            );

        $fresh = $job->fresh();

        $this->assertSame(
            PrintJob::STATUS_QUEUED,
            $fresh->status
        );

        $this->assertSame(
            1,
            $fresh->copy_number
        );

        $this->assertSame(
            1,
            $fresh->attempt_count
        );

        $this->assertSame(
            PrintJobAttempt::STATUS_UNCERTAIN,
            $attempt->fresh()->status
        );

        $this->assertDatabaseHas(
            'print_job_recoveries',
            [
                'print_job_id' => $job->id,

                'action' => PrintJobRecovery::ACTION_RETRY_UNCERTAIN,

                'new_status' => PrintJob::STATUS_QUEUED,
            ]
        );
    }

    public function test_admin_can_confirm_uncertain_windows_print_job(): void
    {
        $job = $this->prepareRecoveryJob(
            uncertain: true,
            driver: PrintJobAttempt::DRIVER_WINDOWS
        );

        $this->authenticateRecoveryAdmin();

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        $attempt = $job->attempts()
            ->firstOrFail();

        $jobCount = PrintJob::query()->count();

        $this->postJson(
            "/admin/printing/{$job->id}/recovery",

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_CONFIRM_COMPLETED,

                [
                    'reason' => 'Struk fisik sudah diperiksa dan tercetak lengkap.',
                ]
            )
        )
            ->assertCreated()
            ->assertJsonPath(
                'recovery.new_status',
                PrintJob::STATUS_DISPATCHED
            );

        $this->assertSame(
            PrintJob::STATUS_DISPATCHED,
            $job->fresh()->status
        );

        $this->assertNotNull(
            $job->fresh()->finished_at
        );

        /*
         * Keep the original uncertain attempt.
         * Never fabricate a spooler job reference.
         */

        $this->assertSame(
            PrintJobAttempt::STATUS_UNCERTAIN,
            $attempt->fresh()->status
        );

        $this->assertNull(
            $attempt->fresh()->spooler_job_id
        );

        $this->assertSame(
            1,
            $job->attempts()->count()
        );

        $this->assertSame(
            $jobCount,
            PrintJob::query()->count()
        );
    }

    public function test_admin_can_confirm_uncertain_simulation(): void
    {
        $job = $this->prepareRecoveryJob(
            uncertain: true,
            driver: PrintJobAttempt::DRIVER_SIMULATION
        );

        $this->authenticateRecoveryAdmin();

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        $this->postJson(
            "/admin/printing/{$job->id}/recovery",

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_CONFIRM_COMPLETED,

                [
                    'reason' => 'Hasil simulasi sudah diperiksa.',
                ]
            )
        )
            ->assertCreated()
            ->assertJsonPath(
                'recovery.new_status',
                PrintJob::STATUS_SIMULATED
            );

        $this->assertSame(
            PrintJob::STATUS_SIMULATED,
            $job->fresh()->status
        );

        $this->assertSame(
            PrintJobAttempt::STATUS_UNCERTAIN,

            $job->attempts()
                ->firstOrFail()
                ->status
        );

        $this->assertDatabaseCount(
            'print_job_recoveries',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Recovery Safety and Authorization
    |--------------------------------------------------------------------------
    */

    public function test_print_recovery_rejects_stale_and_unsafe_requests(): void
    {
        $job = $this->prepareRecoveryJob();

        $this->authenticateRecoveryAdmin();

        $url = "/admin/printing/{$job->id}/recovery";

        /*
         * Outdated attempt number.
         */

        $this->postJson(
            $url,

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_RETRY_FAILED,
                [
                    'expected_attempt_number' => 2,
                ]
            )
        )->assertConflict();

        /*
         * Incorrect expected status.
         */

        $this->postJson(
            $url,

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_RETRY_FAILED,
                [
                    'expected_status' => PrintJob::STATUS_UNCERTAIN,
                ]
            )
        )->assertConflict();

        /*
         * Invalid recovery action for a failed job.
         */

        $this->postJson(
            $url,

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_CONFIRM_COMPLETED
            )
        )->assertConflict();

        /*
         * Even a failed status must not allow a safe
         * retry if dispatch had already started.
         */

        $job->attempts()
            ->firstOrFail()
            ->update([
                'dispatch_started_at' => now(),
            ]);

        $this->postJson(
            $url,

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_RETRY_FAILED
            )
        )->assertConflict();

        $this->assertSame(
            PrintJob::STATUS_FAILED,
            $job->fresh()->status
        );

        $this->assertDatabaseCount(
            'print_job_recoveries',
            0
        );
    }

    public function test_print_recovery_requires_admin_and_valid_confirmation(): void
    {
        $job = $this->prepareRecoveryJob();

        $url = "/admin/printing/{$job->id}/recovery";

        $payload = $this->manualRecoveryRequest(
            $job,
            PrintJobRecovery::ACTION_RETRY_FAILED
        );

        /*
         * Resto staff cannot perform manual recovery.
         */

        $this->authenticate($this->resto);

        $this->postJson(
            $url,
            $payload
        )->assertForbidden();

        /*
         * Kitchen staff cannot perform manual recovery.
         */

        $kitchen = $this->createStaff(
            'KITCHEN-RECOVERY-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->postJson(
            $url,
            $payload
        )->assertForbidden();

        /*
         * Administrator must provide confirmation.
         */

        $this->authenticateRecoveryAdmin();

        $this->postJson(
            $url,

            array_replace($payload, [
                'confirmed' => false,
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'confirmed',
            ]);

        /*
         * Protected print fields cannot be overridden.
         */

        $this->postJson(
            $url,

            array_replace($payload, [
                'payload' => [
                    'unsafe' => true,
                ],

                'copy_number' => 99,
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'payload',

                'copy_number',
            ]);

        /*
         * Recovery reason is mandatory.
         */

        $this->postJson(
            $url,

            array_replace($payload, [
                'reason' => '',
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'reason',
            ]);

        $this->assertDatabaseCount(
            'print_job_recoveries',
            0
        );

        $this->assertSame(
            PrintJob::STATUS_FAILED,
            $job->fresh()->status
        );
    }

    public function test_admin_can_view_recovery_availability_and_history(): void
    {
        $job = $this->prepareRecoveryJob();

        $admin = $this->authenticateRecoveryAdmin();

        $url = "/admin/printing/{$job->id}";

        $this->get($url)
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Admin/Printing/Detail')
                ->where('recovery.visible', true)
                ->where('recovery.allowed', true)
                ->where('recovery.job_id', $job->id)
                ->where('recovery.attempt_number', 1)
                ->where(
                    'recovery.actions.0',
                    PrintJobRecovery::ACTION_RETRY_FAILED
                )
                ->where('recovery_history.total', 0)
            );

        $this->assertDatabaseCount(
            'print_job_recoveries',
            0
        );

        $this->postJson(
            "{$url}/recovery",

            $this->manualRecoveryRequest(
                $job,
                PrintJobRecovery::ACTION_RETRY_FAILED
            )
        )->assertCreated();

        $this->get($url)
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('recovery.visible', false)
                ->where('recovery.allowed', false)
                ->where('recovery_history.total', 1)
                ->where(
                    'recovery_history.items.0.print_job_id',
                    $job->id
                )
                ->where(
                    'recovery_history.items.0.performed_by_username',
                    $admin->username
                )
                ->where(
                    'recovery_history.items.0.new_status',
                    PrintJob::STATUS_QUEUED
                )
                ->missing(
                    'recovery_history.items.0.request_key'
                )
            );
    }

    public function test_admin_recovery_availability_respects_claim_configuration(): void
    {
        $job = $this->prepareRecoveryJob(
            uncertain: true,
            driver: PrintJobAttempt::DRIVER_WINDOWS
        );

        $this->authenticateRecoveryAdmin();

        $url = "/admin/printing/{$job->id}";

        config([
            'print_gateway.claim_enabled' => true,
        ]);

        $this->get($url)
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('recovery.visible', true)
                ->where('recovery.allowed', false)
                ->where('recovery.claim_enabled', true)
                ->has('recovery.actions', 0)
            );

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        $this->get($url)
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('recovery.visible', true)
                ->where('recovery.allowed', true)
                ->where('recovery.claim_enabled', false)
                ->has('recovery.actions', 2)
            );

        $this->assertDatabaseCount(
            'print_job_recoveries',
            0
        );

        $this->assertSame(
            PrintJob::STATUS_UNCERTAIN,
            $job->fresh()->status
        );
    }

    /*
|--------------------------------------------------------------------------
| Printing Access Control
|--------------------------------------------------------------------------
*/

    public function test_gateway_credentials_cannot_authorize_web_printing_actions(): void
    {
        $this->configurePrintGatewayTesting();

        $job = $this->prepareRecoveryJob();

        $payload = $this->manualRecoveryRequest(
            $job,
            PrintJobRecovery::ACTION_RETRY_FAILED
        );

        /*
         * End the authenticated Resto session.
         */

        $this->post('/logout');

        $this->assertGuest('web');

        $headers = $this->gatewayHeaders(
            'RESTO-PC-01'
        );

        /*
         * Gateway credentials cannot authenticate
         * a human user or administrator.
         */

        $this->getJson(
            '/admin/printing/data',
            $headers
        )->assertUnauthorized();

        $this->getJson(
            "/resto/printing/orders/{$job->captain_order_id}/resto",
            $headers
        )->assertUnauthorized();

        $this->getJson(
            "/kitchen/printing/orders/{$job->captain_order_id}/kitchen",
            $headers
        )->assertUnauthorized();

        $this->postJson(
            "/admin/printing/{$job->id}/recovery",
            $payload,
            $headers
        )->assertUnauthorized();

        /*
         * Unauthorized access must not change
         * the existing print job.
         */

        $this->assertDatabaseCount(
            'print_job_recoveries',
            0
        );

        $this->assertSame(
            PrintJob::STATUS_FAILED,
            $job->fresh()->status
        );
    }

    public function test_web_session_cannot_authorize_gateway_claim(): void
    {
        $this->configurePrintGatewayTesting();

        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        $kitchen = $this->createStaff(
            'KITCHEN-PRINT-ISOLATION',
            'kitchen_staff'
        );

        /*
         * Human accounts must not be treated
         * as authenticated print gateways.
         */

        foreach ([
            $this->resto,
            $kitchen,
            $admin,
        ] as $actor) {

            $this->authenticate($actor);

            $this->getJson(
                '/api/printing/gateway/ping'
            )->assertUnauthorized();

            $this->postJson(
                '/api/printing/gateway/claim'
            )->assertUnauthorized();
        }

        /*
         * No print job may be claimed.
         */

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );

        $this->assertSame(
            2,
            PrintJob::query()
                ->where(
                    'status',
                    PrintJob::STATUS_QUEUED
                )
                ->count()
        );
    }

    public function test_inactive_printing_users_cannot_reprint_and_are_logged_out(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $restoJob = PrintJob::query()
            ->where('destination', 'resto')
            ->firstOrFail();

        $kitchenJob = PrintJob::query()
            ->where('destination', 'kitchen')
            ->firstOrFail();

        /*
         * Prepare completed jobs that would normally
         * allow manual reprinting.
         */

        PrintJob::query()->update([
            'status' => PrintJob::STATUS_SIMULATED,

            'finished_at' => now(),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',

            'employee_id' => null,

            'is_active' => true,
        ]);

        $kitchen = $this->createStaff(
            'KITCHEN-PRINT-INACTIVE',
            'kitchen_staff'
        );

        $cases = [
            [
                'actor' => $admin,

                'url' => "/admin/printing/{$restoJob->id}/reprint",
            ],
            [
                'actor' => $this->resto,

                'url' => "/resto/printing/{$restoJob->id}/reprint",
            ],
            [
                'actor' => $kitchen,

                'url' => "/kitchen/printing/{$kitchenJob->id}/reprint",
            ],
        ];

        foreach ($cases as $case) {

            $actor = $case['actor'];

            /*
             * User has already authenticated
             * before the account is deactivated.
             */

            $this->authenticate($actor);

            $actor->update([
                'is_active' => false,
            ]);

            $this->postJson(
                $case['url'],
                [
                    'request_key' => (string) Str::uuid(),

                    'reason' => 'Pengujian akun nonaktif',
                ]
            )
                ->assertRedirect(route('login'))
                ->assertSessionHasErrors('username');

            $this->assertGuest('web');
        }

        /*
         * Deactivated accounts must not create
         * any new print jobs.
         */

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );

        $this->assertDatabaseCount(
            'print_job_attempts',
            0
        );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );
    }

    /*
|--------------------------------------------------------------------------
| Integrated Printing Lifecycle
|--------------------------------------------------------------------------
*/

    public function test_integrated_printing_lifecycle_preserves_captain_order(): void
    {
        $this->configurePrintGatewayTesting();

        /*
         * Submit a mixed Captain Order.
         */

        $session = $this->openSession();

        $orderId = $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $order = CaptainOrder::query()
            ->findOrFail($orderId);

        $originalItems = $order->items()
            ->orderBy('id')
            ->get([
                'id',
                'quantity',
                'status',
            ])
            ->toArray();

        $originalOrderStatus = $order->status;

        /*
         * Both gateways claim their own destination.
         */

        $restoClaim = $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders('RESTO-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.destination', 'resto')
            ->json('job');

        $kitchenClaim = $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders('KITCHEN-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.destination', 'kitchen')
            ->json('job');

        $restoJob = PrintJob::query()
            ->findOrFail($restoClaim['job_id']);

        $kitchenJob = PrintJob::query()
            ->findOrFail($kitchenClaim['job_id']);

        /*
         * Resto simulation succeeds.
         */

        $this->lifecycleRequest(
            $restoClaim,
            'start-dispatch',
            [],
            'RESTO-PC-01'
        )->assertOk();

        $this->lifecycleRequest(
            $restoClaim,
            'complete',
            [],
            'RESTO-PC-01'
        )->assertOk();

        /*
         * Kitchen encounters an uncertain outcome.
         */

        $this->lifecycleRequest(
            $kitchenClaim,
            'start-dispatch',
            [],
            'KITCHEN-PC-01'
        )->assertOk();

        $this->lifecycleRequest(
            $kitchenClaim,
            'fail',
            [
                'error_code' => 'TEST_INTEGRATION_FAILURE',

                'error_message' => 'Simulasi gangguan pencetakan Kitchen.',
            ],
            'KITCHEN-PC-01'
        )->assertOk();

        $this->assertSame(
            PrintJob::STATUS_SIMULATED,
            $restoJob->fresh()->status
        );

        $this->assertSame(
            PrintJob::STATUS_UNCERTAIN,
            $kitchenJob->fresh()->status
        );

        /*
         * Administrator recovers the Kitchen job.
         */

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        $this->authenticateRecoveryAdmin();

        $this->postJson(
            "/admin/printing/{$kitchenJob->id}/recovery",

            $this->manualRecoveryRequest(
                $kitchenJob->fresh(),
                PrintJobRecovery::ACTION_RETRY_UNCERTAIN
            )
        )->assertCreated();

        $this->assertSame(
            PrintJob::STATUS_QUEUED,
            $kitchenJob->fresh()->status
        );

        /*
         * Resume gateway processing.
         */

        config([
            'print_gateway.claim_enabled' => true,
        ]);

        $retryClaim = $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders('KITCHEN-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.job_id', $kitchenJob->id)
            ->assertJsonPath('job.attempt_number', 2)
            ->assertJsonPath('job.copy_number', 1)
            ->json('job');

        $this->lifecycleRequest(
            $retryClaim,
            'start-dispatch',
            [],
            'KITCHEN-PC-01'
        )->assertOk();

        $this->lifecycleRequest(
            $retryClaim,
            'complete',
            [],
            'KITCHEN-PC-01'
        )->assertOk();

        /*
         * Resto staff requests a manual reprint.
         */

        $this->authenticate($this->resto);

        $copyId = $this->postJson(
            "/resto/printing/orders/{$orderId}/resto/reprint",
            [
                'request_key' => (string) Str::uuid(),

                'expected_latest_job_id' => $restoJob->id,

                'reason' => 'Pengujian integrasi cetak ulang.',
            ]
        )
            ->assertCreated()
            ->assertJsonPath('job.copy_number', 2)
            ->json('job.id');

        /*
         * Process the Resto reprint.
         */

        $reprintClaim = $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders('RESTO-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.job_id', $copyId)
            ->assertJsonPath('job.copy_number', 2)
            ->json('job');

        $this->lifecycleRequest(
            $reprintClaim,
            'start-dispatch',
            [],
            'RESTO-PC-01'
        )->assertOk();

        $this->lifecycleRequest(
            $reprintClaim,
            'complete',
            [],
            'RESTO-PC-01'
        )->assertOk();

        /*
         * Verify all printing results.
         */

        $this->assertDatabaseCount('print_jobs', 3);

        $this->assertDatabaseCount('print_job_attempts', 4);

        $this->assertDatabaseCount('print_job_recoveries', 1);

        $this->assertSame(
            3,
            PrintJob::query()
                ->where(
                    'status',
                    PrintJob::STATUS_SIMULATED
                )
                ->count()
        );

        /*
         * Verify Captain Order integrity.
         */

        $this->assertDatabaseCount('captain_orders', 1);

        $this->assertDatabaseCount('captain_order_items', 2);

        $this->assertSame(
            $originalOrderStatus,
            $order->fresh()->status
        );

        $this->assertSame(
            $originalItems,
            $order->items()
                ->orderBy('id')
                ->get([
                    'id',
                    'quantity',
                    'status',
                ])
                ->toArray()
        );
    }

    public function test_expired_print_jobs_are_recovered_without_gateway_connection(): void
    {
        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        $queue = app(PrintQueueService::class);

        /*
         * Resto claim is acquired but dispatch
         * has not started.
         */

        $resto = $queue->claimNext(
            'resto',
            'RESTO-PC-01',
            'simulation'
        );

        /*
         * Kitchen starts dispatch.
         */

        $kitchen = $queue->claimNext(
            'kitchen',
            'KITCHEN-PC-01',
            'simulation'
        );

        $this->assertNotNull($resto);

        $this->assertNotNull($kitchen);

        app(PrintJobLifecycleService::class)
            ->startDispatch(
                $kitchen['job_id'],
                [
                    'gateway_id' => 'KITCHEN-PC-01',
                    'destination' => 'kitchen',
                ],
                $kitchen['claim_token']
            );

        /*
         * Prepare expired claims while gateways
         * are disconnected and claim is disabled.
         */

        PrintJob::query()
            ->whereIn('id', [
                $resto['job_id'],
                $kitchen['job_id'],
            ])
            ->update([
                'claim_expires_at' => now()->subSecond(),
            ]);

        config([
            'print_gateway.claim_enabled' => false,
        ]);

        /*
         * Server recovery must not depend on
         * incoming gateway requests.
         */

        $this->artisan('printing:recover-expired')
            ->assertExitCode(0);

        $this->assertDatabaseHas('print_jobs', [
            'id' => $resto['job_id'],
            'status' => PrintJob::STATUS_QUEUED,
            'copy_number' => 1,
        ]);

        $this->assertDatabaseHas('print_jobs', [
            'id' => $kitchen['job_id'],
            'status' => PrintJob::STATUS_UNCERTAIN,
            'copy_number' => 1,
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'id' => $resto['attempt_id'],
            'status' => PrintJobAttempt::STATUS_EXPIRED,
        ]);

        $this->assertDatabaseHas('print_job_attempts', [
            'id' => $kitchen['attempt_id'],
            'status' => PrintJobAttempt::STATUS_UNCERTAIN,
        ]);

        /*
         * Running recovery again must remain safe.
         */

        $this->artisan('printing:recover-expired')
            ->assertExitCode(0);

        $this->assertDatabaseCount('print_jobs', 2);

        $this->assertDatabaseCount('print_job_attempts', 2);

        $this->assertDatabaseCount('print_job_recoveries', 0);
    }

    public function test_print_gateways_use_independent_receipt_widths(): void
    {
        $this->configurePrintGatewayTesting();

        /*
         * Configure different receipt widths
         * for RESTO and KITCHEN.
         */

        config([
            'print_gateway.gateways.RESTO-PC-01.columns' => 48,

            'print_gateway.gateways.KITCHEN-PC-01.columns' => 32,
        ]);

        /*
         * Submit a mixed Captain Order.
         */

        $session = $this->openSession();

        $this->submit($session)
            ->assertCreated();

        /*
         * Claim RESTO receipt.
         */

        $restoResponse = $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders('RESTO-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.destination', 'resto')
            ->assertJsonPath('job.driver_mode', 'simulation')
            ->assertJsonPath('job.columns', 48);

        /*
         * Claim KITCHEN receipt.
         */

        $kitchenResponse = $this->postJson(
            '/api/printing/gateway/claim',
            [],
            $this->gatewayHeaders('KITCHEN-PC-01')
        )
            ->assertOk()
            ->assertJsonPath('job.destination', 'kitchen')
            ->assertJsonPath('job.driver_mode', 'simulation')
            ->assertJsonPath('job.columns', 32);

        $restoJob = $restoResponse->json('job');

        $kitchenJob = $kitchenResponse->json('job');

        /*
         * Both receipts must belong to the same CO.
         */

        $this->assertSame(
            $restoJob['captain_order_id'],
            $kitchenJob['captain_order_id']
        );

        /*
         * Validate actual rendered receipt widths.
         */

        foreach ([
            [$restoJob, 48],
            [$kitchenJob, 32],
        ] as [$job, $columns]) {

            $receipt = $job['receipt_text'];

            $lines = preg_split(
                '/\r\n|\n|\r/',
                $receipt
            );

            $this->assertContains(
                str_repeat('-', $columns),
                $lines
            );

            foreach ($lines as $line) {

                $this->assertLessThanOrEqual(
                    $columns,
                    mb_strwidth($line, 'UTF-8')
                );
            }
        }

        /*
         * RESTO receipt contains food and beverages.
         */

        $restoReceipt = mb_strtolower(
            $restoJob['receipt_text'],
            'UTF-8'
        );

        $this->assertStringContainsString(
            'nasi goreng',
            $restoReceipt
        );

        $this->assertStringContainsString(
            'es teh',
            $restoReceipt
        );

        /*
         * KITCHEN receipt contains food only.
         */

        $kitchenReceipt = mb_strtolower(
            $kitchenJob['receipt_text'],
            'UTF-8'
        );

        $this->assertStringContainsString(
            'nasi goreng',
            $kitchenReceipt
        );

        $this->assertStringNotContainsString(
            'es teh',
            $kitchenReceipt
        );

        /*
         * Different receipt widths must not
         * create duplicate print jobs.
         */

        $this->assertDatabaseCount(
            'print_jobs',
            2
        );
    }
}
