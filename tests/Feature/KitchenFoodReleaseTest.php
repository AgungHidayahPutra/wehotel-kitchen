<?php

namespace Tests\Feature;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\KitchenFoodRelease;
use App\Models\KitchenShiftRoster;
use App\Models\OrderSession;
use App\Models\PrintJob;
use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use App\Services\Reports\KitchenReportExcelService;
use App\Services\Rosters\KitchenRecordingContextService;
use Database\Seeders\ShiftSeeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx;
use Tests\Support\CaptainOrderTestCase;

class KitchenFoodReleaseTest extends CaptainOrderTestCase
{
    private User $admin;

    private ShiftScheduleVersion $schedule;

    /*
    |--------------------------------------------------------------------------
    | Test Setup
    |--------------------------------------------------------------------------
    */

    protected function setUp(): void
    {
        parent::setUp();

        $this->setReleaseTime(
            '2026-12-05 10:00:00'
        );

        $this->seed(ShiftSeeder::class);

        $this->admin = User::factory()->create([
            'username' => 'admin-food-release',

            'role' => 'admin',

            'is_active' => true,

            'employee_id' => null,
        ]);

        $this->schedule =
            $this->publishReleaseSchedule();
    }

    /*
    |--------------------------------------------------------------------------
    | Test Helpers
    |--------------------------------------------------------------------------
    */

    private function setReleaseTime(
        string $dateTime
    ): void {
        $this->travelTo(
            Carbon::parse(
                $dateTime,
                'Asia/Jakarta'
            )
        );
    }

    private function publishReleaseSchedule(): ShiftScheduleVersion
    {
        $times = [
            ['MORNING', '07:00', '15:00', true],

            ['EVENING', '15:00', '23:00', true],

            ['NIGHT', '23:00', '07:00', true],

            ['MIDDLE', '12:00', '20:00', false],
        ];

        $windows = [];

        foreach ($times as [
            $code,
            $start,
            $end,
            $reporting,
        ]) {
            $windows[] = [
                'shift_id' => Shift::query()
                    ->where('code', $code)
                    ->firstOrFail()
                    ->id,

                'start_time' => $start,

                'end_time' => $end,

                'is_reporting' => $reporting,
            ];
        }

        $this->authenticate($this->admin);

        $response = $this->postJson(
            '/admin/shifts/schedules',
            [
                'name' => 'Kitchen Release Schedule',

                'effective_from' => '2026-12-05',

                'day_start' => '07:00',

                'notes' => null,

                'windows' => $windows,
            ]
        )->assertCreated();

        $id = $response->json('data.id');

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )->assertOk();

        return ShiftScheduleVersion::query()
            ->with('windows')
            ->findOrFail($id);
    }

    private function releaseAssignment(
        User $user,
        string $shift
    ): array {
        return [
            'window_id' => $this->schedule->windows
                ->firstWhere('shift_code', $shift)
                ->id,

            'employee_id' => $user->employee_id,
        ];
    }

    private function saveReleaseRoster(
        string $date,
        array $assignments
    ): void {
        $this->authenticate($this->admin);

        $this->putJson(
            '/admin/shifts/roster',
            [
                'operational_date' => $date,

                'schedule_version_id' => $this->schedule->id,

                'revision' => 0,

                'assignments' => $assignments,
            ]
        )->assertOk();
    }

    private function makeReleaseOrder(
        array $session
    ): CaptainOrder {
        $id = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        return CaptainOrder::query()
            ->findOrFail($id);
    }

    private function releaseItem(
        CaptainOrder $order,
        string $station = 'KITCHEN'
    ): CaptainOrderItem {
        return $order->items()
            ->where('station_code', $station)
            ->firstOrFail();
    }

    private function releaseUrl(
        CaptainOrder $order,
        CaptainOrderItem $item
    ): string {
        return "/kitchen/captain-orders/{$order->id}"
            ."/items/{$item->id}/release";
    }

    private function foodReleasePayload(
        int $quantity,
        ?string $requestKey = null
    ): array {
        return [
            'request_key' => $requestKey ?? (string) Str::uuid(),

            'quantity' => $quantity,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | 1. Full Food Release
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_can_release_food_with_automatic_recording_context(): void
    {
        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $middle = $this->createStaff(
            'REL-K002',
            'kitchen_staff'
        );

        $this->saveReleaseRoster(
            '2026-12-06',
            [
                $this->releaseAssignment(
                    $kitchen,
                    'MORNING'
                ),

                $this->releaseAssignment(
                    $middle,
                    'MIDDLE'
                ),
            ]
        );

        $this->setReleaseTime(
            '2026-12-06 13:30:00'
        );

        $order = $this->makeReleaseOrder(
            $this->openSession()
        );

        $item = $this->releaseItem($order);

        /*
         * Submitting a CO must not automatically
         * create a food release.
         */

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );

        /*
         * Keep a snapshot of all existing print jobs.
         */

        $printJobsBefore = PrintJob::query()
            ->orderBy('id')
            ->get()
            ->toArray();

        /*
         * Changing current menu data must not
         * change the original CO menu snapshot.
         */

        $this->food->update([
            'name' => 'Nasi Goreng Baru',
        ]);

        $this->authenticate($kitchen);

        $this->postJson(
            $this->releaseUrl($order, $item),

            $this->foodReleasePayload(2)
        )
            ->assertCreated()
            ->assertJsonPath('replayed', false)
            ->assertJsonPath(
                'release.captain_order_id',
                $order->id
            )
            ->assertJsonPath(
                'release.captain_order_item_id',
                $item->id
            )
            ->assertJsonPath(
                'release.co_number',
                $order->co_number
            )
            ->assertJsonPath(
                'release.menu_name',
                'Nasi Goreng'
            )
            ->assertJsonPath(
                'release.quantity',
                2
            )
            ->assertJsonPath(
                'release.operational_date',
                '2026-12-06'
            )
            ->assertJsonPath(
                'release.shift_code',
                'MORNING'
            )
            ->assertJsonPath(
                'release.recorded_by_user_id',
                $kitchen->id
            )
            ->assertJsonPath(
                'release.context_snapshot.recorded_at',
                '2026-12-06T13:30:00+07:00'
            )
            ->assertJsonPath(
                'release.context_snapshot.roster.status',
                'ready'
            )
            ->assertJsonCount(
                2,
                'release.context_snapshot.scheduled_employees'
            )
            ->assertJsonPath(
                'item.quantity',
                2
            )
            ->assertJsonPath(
                'item.released_quantity',
                2
            )
            ->assertJsonPath(
                'item.remaining_quantity',
                0
            )
            ->assertJsonPath(
                'item.status',
                CaptainOrderItem::STATUS_RELEASED
            )
            ->assertJsonMissingPath(
                'release.request_hash'
            );

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            1
        );

        $this->assertDatabaseCount(
            'captain_orders',
            1
        );

        $this->assertDatabaseHas(
            'captain_order_items',
            [
                'id' => $item->id,

                'quantity' => 2,

                'status' => CaptainOrderItem::STATUS_RELEASED,
            ]
        );

        /*
         * Food release must not modify printing.
         */

        $this->assertSame(
            $printJobsBefore,

            PrintJob::query()
                ->orderBy('id')
                ->get()
                ->toArray()
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Partial Release Across Different Shifts
    |--------------------------------------------------------------------------
    */

    public function test_partial_food_releases_use_their_actual_reporting_shifts(): void
    {
        $this->setReleaseTime(
            '2026-12-06 23:30:00'
        );

        $order = $this->makeReleaseOrder(
            $this->openSession()
        );

        $item = $this->releaseItem($order);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $url = $this->releaseUrl(
            $order,
            $item
        );

        /*
         * First portion leaves during Night.
         */

        $this->setReleaseTime(
            '2026-12-07 06:59:00'
        );

        $this->postJson(
            $url,
            $this->foodReleasePayload(1)
        )
            ->assertCreated()
            ->assertJsonPath(
                'release.shift_code',
                'NIGHT'
            )
            ->assertJsonPath(
                'release.operational_date',
                '2026-12-06'
            )
            ->assertJsonPath(
                'release.context_snapshot.roster.status',
                'missing'
            )
            ->assertJsonCount(
                1,
                'release.context_snapshot.warnings'
            )
            ->assertJsonPath(
                'item.released_quantity',
                1
            )
            ->assertJsonPath(
                'item.remaining_quantity',
                1
            )
            ->assertJsonPath(
                'item.status',
                CaptainOrderItem::STATUS_NEW
            );

        /*
         * The remaining portion leaves during Morning.
         */

        $this->setReleaseTime(
            '2026-12-07 07:00:00'
        );

        $this->postJson(
            $url,
            $this->foodReleasePayload(1)
        )
            ->assertCreated()
            ->assertJsonPath(
                'release.shift_code',
                'MORNING'
            )
            ->assertJsonPath(
                'release.operational_date',
                '2026-12-07'
            )
            ->assertJsonPath(
                'item.released_quantity',
                2
            )
            ->assertJsonPath(
                'item.remaining_quantity',
                0
            )
            ->assertJsonPath(
                'item.status',
                CaptainOrderItem::STATUS_RELEASED
            );

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            2
        );

        $this->assertEquals(
            2,

            KitchenFoodRelease::query()
                ->where(
                    'captain_order_item_id',
                    $item->id
                )
                ->sum('quantity')
        );

        $this->assertDatabaseHas(
            'captain_order_items',
            [
                'id' => $item->id,

                'quantity' => 2,
            ]
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 3. Idempotent Request After Shift Change
    |--------------------------------------------------------------------------
    */

    public function test_food_release_request_is_idempotent_after_shift_change(): void
    {
        $this->setReleaseTime(
            '2026-12-06 14:59:00'
        );

        $order = $this->makeReleaseOrder(
            $this->openSession()
        );

        $item = $this->releaseItem($order);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $url = $this->releaseUrl(
            $order,
            $item
        );

        $payload = $this->foodReleasePayload(1);

        $first = $this->postJson(
            $url,
            $payload
        )
            ->assertCreated()
            ->assertJsonPath('replayed', false);

        $this->setReleaseTime(
            '2026-12-06 15:00:00'
        );

        /*
         * Retrying the same request after the
         * shift changes must not create a new release.
         */

        $this->postJson(
            $url,
            $payload
        )
            ->assertOk()
            ->assertJsonPath('replayed', true)
            ->assertJsonPath(
                'release.id',
                $first->json('release.id')
            )
            ->assertJsonPath(
                'release.shift_code',
                'MORNING'
            )
            ->assertJsonPath(
                'release.context_snapshot.recorded_at',
                '2026-12-06T14:59:00+07:00'
            )
            ->assertJsonPath(
                'item.released_quantity',
                1
            )
            ->assertJsonPath(
                'item.remaining_quantity',
                1
            );

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 4. Conflicting Request Key
    |--------------------------------------------------------------------------
    */

    public function test_food_release_rejects_conflicting_request_keys(): void
    {
        $session = $this->openSession();

        $order = $this->makeReleaseOrder($session);

        $anotherOrder =
            $this->makeReleaseOrder($session);

        $item = $this->releaseItem($order);

        $anotherItem =
            $this->releaseItem($anotherOrder);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $anotherKitchen = $this->createStaff(
            'REL-K002',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $url = $this->releaseUrl(
            $order,
            $item
        );

        $payload =
            $this->foodReleasePayload(1);

        $this->postJson(
            $url,
            $payload
        )->assertCreated();

        /*
         * Same key with a different quantity.
         */

        $this->postJson(
            $url,
            [
                ...$payload,

                'quantity' => 2,
            ]
        )->assertStatus(409);

        /*
         * Same key with another valid CO item.
         */

        $this->postJson(
            $this->releaseUrl(
                $anotherOrder,
                $anotherItem
            ),
            $payload
        )->assertStatus(409);

        /*
         * Same key used by another employee.
         */

        $this->authenticate($anotherKitchen);

        $this->postJson(
            $url,
            $payload
        )->assertStatus(409);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 5. Quantity Protection
    |--------------------------------------------------------------------------
    */

    public function test_food_release_cannot_exceed_ordered_quantity(): void
    {
        $order = $this->makeReleaseOrder(
            $this->openSession()
        );

        $item = $this->releaseItem($order);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $url = $this->releaseUrl(
            $order,
            $item
        );

        /*
         * The original ordered quantity is two.
         */

        $this->postJson(
            $url,
            $this->foodReleasePayload(3)
        )->assertStatus(409);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );

        $this->postJson(
            $url,
            $this->foodReleasePayload(2)
        )->assertCreated();

        /*
         * A completed item cannot be released again
         * with a different request key.
         */

        $this->postJson(
            $url,
            $this->foodReleasePayload(1)
        )->assertStatus(409);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            1
        );

        $this->assertDatabaseHas(
            'captain_order_items',
            [
                'id' => $item->id,

                'quantity' => 2,

                'status' => CaptainOrderItem::STATUS_RELEASED,
            ]
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 6. Item and Station Scope
    |--------------------------------------------------------------------------
    */

    public function test_food_release_rejects_resto_items_and_wrong_order_items(): void
    {
        $session = $this->openSession();

        $order = $this->makeReleaseOrder($session);

        $anotherOrder =
            $this->makeReleaseOrder($session);

        $drink = $this->releaseItem(
            $order,
            'RESTO'
        );

        $anotherItem =
            $this->releaseItem($anotherOrder);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * Kitchen cannot release beverage items
         * assigned to the RESTO station.
         */

        $this->postJson(
            $this->releaseUrl($order, $drink),

            $this->foodReleasePayload(1)
        )->assertNotFound();

        /*
         * An item must belong to the requested CO.
         */

        $this->postJson(
            $this->releaseUrl(
                $order,
                $anotherItem
            ),

            $this->foodReleasePayload(1)
        )->assertNotFound();

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 7. Cancelled Orders and Items
    |--------------------------------------------------------------------------
    */

    public function test_cancelled_orders_and_items_cannot_be_released(): void
    {
        $session = $this->openSession();

        $first = $this->makeReleaseOrder($session);

        $second = $this->makeReleaseOrder($session);

        $firstItem = $this->releaseItem($first);

        $secondItem = $this->releaseItem($second);

        $firstItem->update([
            'status' => CaptainOrderItem::STATUS_CANCELLED,
        ]);

        $second->update([
            'status' => CaptainOrder::STATUS_CANCELLED,
        ]);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->postJson(
            $this->releaseUrl(
                $first,
                $firstItem
            ),

            $this->foodReleasePayload(1)
        )->assertStatus(409);

        $this->postJson(
            $this->releaseUrl(
                $second,
                $secondItem
            ),

            $this->foodReleasePayload(1)
        )->assertStatus(409);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 8. Workspace Authorization
    |--------------------------------------------------------------------------
    */

    public function test_food_release_endpoint_is_restricted_to_kitchen_staff(): void
    {
        $order = $this->makeReleaseOrder(
            $this->openSession()
        );

        $item = $this->releaseItem($order);

        $url = $this->releaseUrl(
            $order,
            $item
        );

        auth()->guard('web')->logout();

        $this->postJson(
            $url,
            $this->foodReleasePayload(1)
        )->assertUnauthorized();

        foreach ([
            $this->resto,
            $this->admin,
        ] as $actor) {

            $this->authenticate($actor);

            $this->postJson(
                $url,
                $this->foodReleasePayload(1)
            )->assertForbidden();
        }

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 9. Request Validation
    |--------------------------------------------------------------------------
    */

    public function test_food_release_request_is_validated_and_context_cannot_be_overridden(): void
    {
        $order = $this->makeReleaseOrder(
            $this->openSession()
        );

        $item = $this->releaseItem($order);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $url = $this->releaseUrl(
            $order,
            $item
        );

        $this->postJson(
            $url,
            [
                'request_key' => 'invalid-uuid',

                'quantity' => 0,
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'request_key',
                'quantity',
            ]);

        $this->postJson(
            $url,
            $this->foodReleasePayload(100)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'quantity',
            ]);

        $this->postJson(
            $url,
            [
                ...$this->foodReleasePayload(1),

                'operational_date' => '2026-12-01',

                'released_at' => '2026-12-01 07:00:00',

                'shift_id' => 1,

                'recorded_by_user_id' => $this->admin->id,
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'operational_date',
                'released_at',
                'shift_id',
                'recorded_by_user_id',
            ]);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 10. Missing Applicable Schedule
    |--------------------------------------------------------------------------
    */

    public function test_food_release_requires_an_applicable_published_schedule(): void
    {
        /*
         * The published schedule is effective
         * from December 5, 2026.
         */

        $this->setReleaseTime(
            '2026-12-04 10:00:00'
        );

        $order = $this->makeReleaseOrder(
            $this->openSession()
        );

        $item = $this->releaseItem($order);

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->postJson(
            $this->releaseUrl(
                $order,
                $item
            ),

            $this->foodReleasePayload(2)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'shift',
            ]);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );

        $this->assertDatabaseHas(
            'captain_order_items',
            [
                'id' => $item->id,

                'status' => CaptainOrderItem::STATUS_NEW,
            ]
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 11. Closed Guest Session
    |--------------------------------------------------------------------------
    */

    public function test_submitted_order_can_be_released_after_guest_session_is_closed(): void
    {
        $session = $this->openSession();

        $order = $this->makeReleaseOrder($session);

        $item = $this->releaseItem($order);

        OrderSession::query()
            ->whereKey($session['id'])
            ->update([
                'status' => 'closed',
            ]);

        /*
         * Closing the guest session must not
         * automatically generate food releases.
         */

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            0
        );

        $kitchen = $this->createStaff(
            'REL-K001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->postJson(
            $this->releaseUrl(
                $order,
                $item
            ),

            $this->foodReleasePayload(2)
        )
            ->assertCreated()
            ->assertJsonPath(
                'item.status',
                CaptainOrderItem::STATUS_RELEASED
            );

        $this->assertDatabaseHas(
            'order_sessions',
            [
                'id' => $session['id'],

                'status' => 'closed',
            ]
        );

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            1
        );
    }

    public function test_kitchen_display_reflects_food_release_progress(): void
    {
        $this->travelTo(
            Carbon::parse(
                '2026-12-06 13:30:00',
                'Asia/Jakarta'
            )
        );

        /*
         * Create mixed Captain Order.
         */

        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $item = CaptainOrderItem::query()
            ->where('captain_order_id', $orderId)
            ->where('station_code', 'KITCHEN')
            ->firstOrFail();

        $kitchen = $this->createStaff(
            'RELEASE-PROGRESS-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $listUrl = '/kitchen/captain-orders';

        $detailUrl =
            "/kitchen/captain-orders/{$orderId}";

        $releaseUrl =
            "{$detailUrl}/items/{$item->id}/release";

        /*
         * 1. No food has been released.
         */

        $this->getJson($listUrl)
            ->assertOk()
            ->assertJsonPath('orders.0.id', $orderId)
            ->assertJsonPath('orders.0.total_quantity', 2)
            ->assertJsonPath('orders.0.released_quantity', 0)
            ->assertJsonPath('orders.0.remaining_quantity', 2)
            ->assertJsonPath('orders.0.release_status', 'pending');

        $this->getJson($detailUrl)
            ->assertOk()
            ->assertJsonPath('order.release_status', 'pending')
            ->assertJsonCount(1, 'order.items')
            ->assertJsonPath('order.items.0.quantity', 2)
            ->assertJsonPath('order.items.0.released_quantity', 0)
            ->assertJsonPath('order.items.0.remaining_quantity', 2)
            ->assertJsonPath('order.items.0.release_status', 'pending')
            ->assertJsonPath('order.items.0.can_release', true);

        /*
         * 2. Release one portion.
         */

        $this->postJson($releaseUrl, [

            'request_key' => (string) Str::uuid(),

            'quantity' => 1,

        ])->assertCreated();

        $this->getJson($listUrl)
            ->assertOk()
            ->assertJsonPath('orders.0.total_quantity', 2)
            ->assertJsonPath('orders.0.released_quantity', 1)
            ->assertJsonPath('orders.0.remaining_quantity', 1)
            ->assertJsonPath('orders.0.release_status', 'partial');

        $this->getJson($detailUrl)
            ->assertOk()
            ->assertJsonPath('order.total_quantity', 2)
            ->assertJsonPath('order.released_quantity', 1)
            ->assertJsonPath('order.remaining_quantity', 1)
            ->assertJsonPath('order.release_status', 'partial')
            ->assertJsonPath('order.items.0.released_quantity', 1)
            ->assertJsonPath('order.items.0.remaining_quantity', 1)
            ->assertJsonPath('order.items.0.release_status', 'partial')
            ->assertJsonPath('order.items.0.can_release', true);

        /*
         * 3. Release the remaining portion.
         */

        $this->postJson($releaseUrl, [

            'request_key' => (string) Str::uuid(),

            'quantity' => 1,

        ])->assertCreated();

        $this->getJson($listUrl)
            ->assertOk()
            ->assertJsonPath('orders.0.total_quantity', 2)
            ->assertJsonPath('orders.0.released_quantity', 2)
            ->assertJsonPath('orders.0.remaining_quantity', 0)
            ->assertJsonPath('orders.0.release_status', 'released');

        $this->getJson($detailUrl)
            ->assertOk()
            ->assertJsonPath('order.total_quantity', 2)
            ->assertJsonPath('order.released_quantity', 2)
            ->assertJsonPath('order.remaining_quantity', 0)
            ->assertJsonPath('order.release_status', 'released')
            ->assertJsonPath('order.items.0.released_quantity', 2)
            ->assertJsonPath('order.items.0.remaining_quantity', 0)
            ->assertJsonPath('order.items.0.release_status', 'released')
            ->assertJsonPath('order.items.0.can_release', false);

        /*
         * Both release records must remain available
         * for kitchen reporting.
         */

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            2
        );

        $this->assertSame(
            2,
            (int) KitchenFoodRelease::query()
                ->where('captain_order_item_id', $item->id)
                ->sum('quantity')
        );
    }

    public function test_food_release_query_preserves_historical_context_and_filters(): void
    {
        $this->travelTo(
            Carbon::parse(
                '2026-12-06 23:30:00',
                'Asia/Jakarta'
            )
        );

        $session = $this->openSession();

        $orderId = (int) $this->submit($session)
            ->assertCreated()
            ->json('order.id');

        $item = CaptainOrderItem::query()
            ->where('captain_order_id', $orderId)
            ->where('station_code', 'KITCHEN')
            ->firstOrFail();

        $nightRecorder = $this->createStaff(
            'KFR-REPORT-001',
            'kitchen_staff'
        );

        $morningRecorder = $this->createStaff(
            'KFR-REPORT-002',
            'kitchen_staff'
        );

        $originalMenuName =
            $this->food->name;

        $originalRecorderName =
            $nightRecorder->employee->name;

        $releaseUrl =
            "/kitchen/captain-orders/{$orderId}/items/{$item->id}/release";

        /*
         * Release one portion during the Night shift.
         */

        $this->travelTo(
            Carbon::parse(
                '2026-12-07 06:59:00',
                'Asia/Jakarta'
            )
        );

        $this->authenticate($nightRecorder);

        $this->postJson($releaseUrl, [

            'request_key' => (string) Str::uuid(),

            'quantity' => 1,

        ])->assertCreated();

        /*
         * Release remaining portion during Morning shift.
         */

        $this->travelTo(
            Carbon::parse(
                '2026-12-07 07:00:00',
                'Asia/Jakarta'
            )
        );

        $this->authenticate($morningRecorder);

        $this->postJson($releaseUrl, [

            'request_key' => (string) Str::uuid(),

            'quantity' => 1,

        ])->assertCreated();

        /*
         * Rename current master data.
         * Historical releases must not change.
         */

        $this->food->update([
            'name' => 'Nama Menu Baru',
        ]);

        $nightRecorder->employee->update([
            'name' => 'Nama Petugas Baru',
        ]);

        $listUrl = '/kitchen/food-releases';

        $optionsUrl =
            '/kitchen/food-releases/options';

        /*
         * Verify all release records.
         */

        $this->getJson($listUrl)
            ->assertOk()
            ->assertJsonPath('summary.release_count', 2)
            ->assertJsonPath('summary.order_count', 1)
            ->assertJsonPath('summary.total_quantity', 2)
            ->assertJsonCount(2, 'releases')
            ->assertJsonPath(
                'releases.0.operational_date',
                '2026-12-07'
            )
            ->assertJsonPath(
                'releases.0.shift_code',
                'MORNING'
            )
            ->assertJsonPath(
                'releases.1.operational_date',
                '2026-12-06'
            )
            ->assertJsonPath(
                'releases.1.shift_code',
                'NIGHT'
            )
            ->assertJsonPath(
                'releases.1.menu_name',
                $originalMenuName
            )
            ->assertJsonPath(
                'releases.1.recorder.employee_name',
                $originalRecorderName
            )
            ->assertJsonMissingPath(
                'releases.0.request_key'
            )
            ->assertJsonMissingPath(
                'releases.0.request_hash'
            );

        $nightRelease = KitchenFoodRelease::query()
            ->where('captain_order_item_id', $item->id)
            ->orderBy('id')
            ->firstOrFail();

        /*
         * Combine operational date, shift,
         * menu, recorder and search filters.
         */

        $filters = http_build_query([

            'date_from' => '2026-12-06',

            'date_to' => '2026-12-06',

            'shift_id' => $nightRelease->shift_id,

            'menu_item_id' => $this->food->id,

            'recorded_by_employee_id' => $nightRecorder->employee_id,

            'q' => $nightRelease->co_number,
        ]);

        $this->getJson(
            "{$listUrl}?{$filters}"
        )
            ->assertOk()
            ->assertJsonPath('summary.release_count', 1)
            ->assertJsonPath('summary.order_count', 1)
            ->assertJsonPath('summary.total_quantity', 1)
            ->assertJsonCount(1, 'releases')
            ->assertJsonPath(
                'releases.0.id',
                $nightRelease->id
            );

        /*
         * Dropdown options must use snapshots
         * from the selected operational date.
         */

        $this->getJson(
            $optionsUrl
            .'?date_from=2026-12-06'
            .'&date_to=2026-12-06'
        )
            ->assertOk()
            ->assertJsonCount(1, 'options.shifts')
            ->assertJsonCount(1, 'options.menus')
            ->assertJsonCount(1, 'options.recorders')
            ->assertJsonPath(
                'options.shifts.0.code',
                'NIGHT'
            )
            ->assertJsonPath(
                'options.menus.0.name',
                $originalMenuName
            )
            ->assertJsonPath(
                'options.recorders.0.name',
                $originalRecorderName
            );

        /*
         * Beverage filters must not produce
         * kitchen release records.
         */

        $this->getJson(
            "{$listUrl}?menu_item_id={$this->drink->id}"
        )
            ->assertOk()
            ->assertJsonCount(0, 'releases')
            ->assertJsonPath('summary.release_count', 0)
            ->assertJsonPath('summary.order_count', 0)
            ->assertJsonPath('summary.total_quantity', 0);
    }

    public function test_food_release_query_totals_cover_all_pages(): void
    {
        $this->travelTo(
            Carbon::parse(
                '2026-12-06 13:30:00',
                'Asia/Jakarta'
            )
        );

        $session = $this->openSession();

        $orderId = (int) $this->submit(
            $session,
            [
                'items' => [
                    [
                        'menu_item_id' => $this->food->id,

                        'quantity' => 26,

                        'notes' => null,
                    ],
                ],
            ]
        )
            ->assertCreated()
            ->json('order.id');

        $item = CaptainOrderItem::query()
            ->where('captain_order_id', $orderId)
            ->where('station_code', 'KITCHEN')
            ->firstOrFail();

        $kitchen = $this->createStaff(
            'KFR-PAGINATION-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $releaseUrl =
            "/kitchen/captain-orders/{$orderId}/items/{$item->id}/release";

        /*
         * Create 26 individual release records.
         */

        for ($i = 0; $i < 26; $i++) {

            $this->postJson($releaseUrl, [

                'request_key' => (string) Str::uuid(),

                'quantity' => 1,

            ])->assertCreated();
        }

        /*
         * Page one contains 25 records,
         * but the summary contains all 26.
         */

        $this->getJson(
            '/kitchen/food-releases?page=1'
        )
            ->assertOk()
            ->assertJsonCount(25, 'releases')
            ->assertJsonPath('summary.release_count', 26)
            ->assertJsonPath('summary.order_count', 1)
            ->assertJsonPath('summary.total_quantity', 26)
            ->assertJsonPath('pagination.current_page', 1)
            ->assertJsonPath('pagination.last_page', 2)
            ->assertJsonPath('pagination.total', 26);

        /*
         * Page two must retain the same summary.
         */

        $this->getJson(
            '/kitchen/food-releases?page=2'
        )
            ->assertOk()
            ->assertJsonCount(1, 'releases')
            ->assertJsonPath('summary.release_count', 26)
            ->assertJsonPath('summary.order_count', 1)
            ->assertJsonPath('summary.total_quantity', 26)
            ->assertJsonPath('pagination.current_page', 2)
            ->assertJsonPath('pagination.total', 26);
    }

    public function test_food_release_query_validates_filters_and_restricts_access(): void
    {
        $kitchen = $this->createStaff(
            'KFR-VALIDATION-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * End date cannot precede start date.
         */

        $this->getJson(
            '/kitchen/food-releases'
            .'?date_from=2026-12-07'
            .'&date_to=2026-12-06'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'date_to',
            ]);

        /*
         * Both dates must be provided together.
         */

        $this->getJson(
            '/kitchen/food-releases/options'
            .'?date_from=2026-12-06'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'date_to',
            ]);

        /*
         * Invalid filter identities and page.
         */

        $this->getJson(
            '/kitchen/food-releases'
            .'?shift_id=0'
            .'&menu_item_id=-1'
            .'&recorded_by_employee_id=invalid'
            .'&page=0'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'shift_id',
                'menu_item_id',
                'recorded_by_employee_id',
                'page',
            ]);

        /*
         * Empty history produces valid empty options.
         */

        $this->getJson(
            '/kitchen/food-releases/options'
        )
            ->assertOk()
            ->assertJsonCount(0, 'options.shifts')
            ->assertJsonCount(0, 'options.menus')
            ->assertJsonCount(0, 'options.recorders');

        /*
         * Resto staff must not access
         * Kitchen food release reporting.
         */

        $this->authenticate($this->resto);

        $this->getJson(
            '/kitchen/food-releases'
        )->assertForbidden();

        $this->getJson(
            '/kitchen/food-releases/options'
        )->assertForbidden();
    }

    /*
    |--------------------------------------------------------------------------
    | Kitchen Production History Helpers
    |--------------------------------------------------------------------------
    */

    private function createProductionHistoryOrder(
        array $overrides = []
    ): int {

        $session = $this->openSession();

        return (int) $this->submit(
            $session,
            $overrides
        )
            ->assertCreated()
            ->json('order.id');
    }

    private function productionHistoryItemId(
        int $orderId,
        ?int $menuItemId = null
    ): int {

        return (int) CaptainOrderItem::query()
            ->where(
                'captain_order_id',
                $orderId
            )
            ->where(
                'menu_item_id',
                $menuItemId ?? $this->food->id
            )
            ->firstOrFail()
            ->id;
    }

    private function releaseProductionHistoryFood(
        int $orderId,
        int $itemId,
        int $quantity
    ): void {

        $this->postJson(
            "/kitchen/captain-orders/{$orderId}/items/{$itemId}/release",
            [
                'request_key' => (string) Str::uuid(),

                'quantity' => $quantity,
            ]
        )->assertCreated();
    }

    /*
    |--------------------------------------------------------------------------
    | Kitchen Production History Visibility
    |--------------------------------------------------------------------------
    */

    public function test_production_history_contains_kitchen_orders_only(): void
    {
        /*
         * Mixed order:
         * 2 food and 3 beverages.
         */

        $mixedOrderId =
            $this->createProductionHistoryOrder();

        /*
         * Beverage-only order at another location.
         */

        $this->room = $this->table;

        $drinkOrderId =
            $this->createProductionHistoryOrder([
                'items' => [
                    [
                        'menu_item_id' => $this->drink->id,

                        'quantity' => 3,

                        'notes' => null,
                    ],
                ],
            ]);

        $kitchen = $this->createStaff(
            'KPH-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson('/kitchen/production-orders')
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('summary.order_count', 1)
            ->assertJsonPath('summary.pending_count', 1)
            ->assertJsonPath('summary.total_quantity', 2)
            ->assertJsonPath('summary.released_quantity', 0)
            ->assertJsonPath('summary.remaining_quantity', 2)
            ->assertJsonPath('orders.0.id', $mixedOrderId)
            ->assertJsonPath(
                'orders.0.production_status',
                'pending'
            );

        $this->getJson(
            "/kitchen/production-orders/{$mixedOrderId}"
        )
            ->assertOk()
            ->assertJsonCount(1, 'order.items')
            ->assertJsonPath('order.total_quantity', 2)
            ->assertJsonPath(
                'order.items.0.station_code',
                'KITCHEN'
            );

        $this->getJson(
            "/kitchen/production-orders/{$drinkOrderId}"
        )->assertNotFound();

        $this->getJson(
            "/kitchen/production-orders/{$drinkOrderId}/releases"
        )->assertNotFound();
    }

    /*
    |--------------------------------------------------------------------------
    | Partial and Completed Production
    |--------------------------------------------------------------------------
    */

    public function test_production_history_tracks_partial_and_completed_releases(): void
    {
        $orderId =
            $this->createProductionHistoryOrder();

        $itemId =
            $this->productionHistoryItemId($orderId);

        $kitchen = $this->createStaff(
            'KPH-002',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * Release 1 out of 2 portions.
         */

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $this->getJson(
            '/kitchen/production-orders?production_status=partial'
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('summary.partial_count', 1)
            ->assertJsonPath('summary.total_quantity', 2)
            ->assertJsonPath('summary.released_quantity', 1)
            ->assertJsonPath('summary.remaining_quantity', 1);

        $this->getJson(
            "/kitchen/production-orders/{$orderId}"
        )
            ->assertOk()
            ->assertJsonPath(
                'order.production_status',
                'partial'
            )
            ->assertJsonPath(
                'order.items.0.released_quantity',
                1
            )
            ->assertJsonPath(
                'order.items.0.remaining_quantity',
                1
            );

        /*
         * Release the remaining portion.
         */

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $this->getJson(
            '/kitchen/production-orders?production_status=completed'
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('summary.completed_count', 1)
            ->assertJsonPath('summary.released_quantity', 2)
            ->assertJsonPath('summary.remaining_quantity', 0);

        $this->getJson(
            "/kitchen/production-orders/{$orderId}"
        )
            ->assertOk()
            ->assertJsonPath(
                'order.production_status',
                'completed'
            )
            ->assertJsonPath('order.released_quantity', 2)
            ->assertJsonPath('order.remaining_quantity', 0);

        $this->getJson(
            "/kitchen/production-orders/{$orderId}/releases"
        )
            ->assertOk()
            ->assertJsonCount(2, 'releases')
            ->assertJsonPath('summary.release_count', 2)
            ->assertJsonPath('summary.total_quantity', 2);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            2
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Cancelled Production Items
    |--------------------------------------------------------------------------
    */

    public function test_production_history_preserves_releases_from_cancelled_items(): void
    {
        $secondFood = $this->food->replicate();

        $secondFood->code = 'FOOD-PRODUCTION-002';

        $secondFood->name = 'Ayam Bakar';

        $secondFood->save();

        $orderId =
            $this->createProductionHistoryOrder([
                'items' => [
                    [
                        'menu_item_id' => $this->food->id,

                        'quantity' => 2,

                        'notes' => null,
                    ],

                    [
                        'menu_item_id' => $secondFood->id,

                        'quantity' => 4,

                        'notes' => null,
                    ],
                ],
            ]);

        $firstItemId =
            $this->productionHistoryItemId(
                $orderId
            );

        $secondItemId =
            $this->productionHistoryItemId(
                $orderId,
                $secondFood->id
            );

        $kitchen = $this->createStaff(
            'KPH-003',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * First item:
         * 1 released and 1 subsequently cancelled.
         */

        $this->releaseProductionHistoryFood(
            $orderId,
            $firstItemId,
            1
        );

        /*
         * Second item:
         * All 4 portions released.
         */

        $this->releaseProductionHistoryFood(
            $orderId,
            $secondItemId,
            4
        );

        CaptainOrderItem::query()
            ->whereKey($firstItemId)
            ->update([
                'status' => CaptainOrderItem::STATUS_CANCELLED,
            ]);

        $this->getJson(
            "/kitchen/production-orders/{$orderId}"
        )
            ->assertOk()
            ->assertJsonCount(2, 'order.items')
            ->assertJsonPath('order.total_quantity', 6)
            ->assertJsonPath('order.released_quantity', 5)
            ->assertJsonPath('order.cancelled_quantity', 1)
            ->assertJsonPath('order.remaining_quantity', 0)
            ->assertJsonPath(
                'order.production_status',
                'completed_with_cancellation'
            )
            ->assertJsonPath(
                'order.items.0.is_cancelled',
                true
            )
            ->assertJsonPath(
                'order.items.0.released_quantity',
                1
            )
            ->assertJsonPath(
                'order.items.0.cancelled_quantity',
                1
            );

        $this->getJson(
            '/kitchen/production-orders?production_status=completed_with_cancellation'
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('summary.completed_count', 1)
            ->assertJsonPath('summary.released_quantity', 5)
            ->assertJsonPath('summary.cancelled_quantity', 1);

        $this->getJson(
            "/kitchen/production-orders/{$orderId}/releases"
        )
            ->assertOk()
            ->assertJsonCount(2, 'releases')
            ->assertJsonPath('summary.total_quantity', 5);
    }

    /*
    |--------------------------------------------------------------------------
    | Cancelled Captain Orders
    |--------------------------------------------------------------------------
    */

    public function test_cancelled_order_remains_in_production_history(): void
    {
        $orderId =
            $this->createProductionHistoryOrder();

        $itemId =
            $this->productionHistoryItemId($orderId);

        $kitchen = $this->createStaff(
            'KPH-004',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        /*
         * Simulate subsequent order cancellation.
         */

        CaptainOrder::query()
            ->whereKey($orderId)
            ->update([
                'status' => CaptainOrder::STATUS_CANCELLED,
            ]);

        /*
         * Kitchen Display excludes cancelled orders.
         */

        $this->getJson(
            "/kitchen/captain-orders/{$orderId}"
        )->assertNotFound();

        /*
         * Production history must preserve
         * the original food release.
         */

        $this->getJson(
            '/kitchen/production-orders?production_status=cancelled'
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('summary.cancelled_count', 1)
            ->assertJsonPath('summary.released_quantity', 1)
            ->assertJsonPath('summary.cancelled_quantity', 1)
            ->assertJsonPath('summary.remaining_quantity', 0);

        $this->getJson(
            "/kitchen/production-orders/{$orderId}"
        )
            ->assertOk()
            ->assertJsonPath(
                'order.production_status',
                'cancelled'
            )
            ->assertJsonPath('order.total_quantity', 2)
            ->assertJsonPath('order.released_quantity', 1)
            ->assertJsonPath('order.cancelled_quantity', 1)
            ->assertJsonPath('order.remaining_quantity', 0);

        $this->getJson(
            "/kitchen/production-orders/{$orderId}/releases"
        )
            ->assertOk()
            ->assertJsonCount(1, 'releases')
            ->assertJsonPath('summary.total_quantity', 1);

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Date Filters and Historical Release Scope
    |--------------------------------------------------------------------------
    */

    public function test_production_history_filters_order_dates_and_scopes_releases(): void
    {
        $firstOrderId =
            $this->createProductionHistoryOrder();

        $firstDate = CaptainOrder::query()
            ->findOrFail($firstOrderId)
            ->co_date
            ->format('Y-m-d');

        /*
         * Create another order on the following day.
         */

        $this->travelTo(
            now()->addDay()
        );

        $this->room = $this->table;

        $secondOrderId =
            $this->createProductionHistoryOrder();

        $secondDate = CaptainOrder::query()
            ->findOrFail($secondOrderId)
            ->co_date
            ->format('Y-m-d');

        $this->assertNotSame(
            $firstDate,
            $secondDate
        );

        $kitchen = $this->createStaff(
            'KPH-005',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * The first order is released
         * on a later operational date.
         */

        $this->releaseProductionHistoryFood(
            $firstOrderId,
            $this->productionHistoryItemId(
                $firstOrderId
            ),
            1
        );

        $this->releaseProductionHistoryFood(
            $secondOrderId,
            $this->productionHistoryItemId(
                $secondOrderId
            ),
            2
        );

        /*
         * History uses the CO date,
         * not the food release date.
         */

        $firstFilters = http_build_query([
            'date_from' => $firstDate,

            'date_to' => $firstDate,

            'q' => $this->food->name,

            'production_status' => 'partial',
        ]);

        $this->getJson(
            '/kitchen/production-orders?'.$firstFilters
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath(
                'orders.0.id',
                $firstOrderId
            )
            ->assertJsonPath(
                'summary.released_quantity',
                1
            );

        $secondFilters = http_build_query([
            'date_from' => $secondDate,

            'date_to' => $secondDate,

            'production_status' => 'completed',
        ]);

        $this->getJson(
            '/kitchen/production-orders?'.$secondFilters
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath(
                'orders.0.id',
                $secondOrderId
            );

        /*
         * Each release timeline must only
         * contain its own Captain Order.
         */

        $this->getJson(
            "/kitchen/production-orders/{$firstOrderId}/releases"
        )
            ->assertOk()
            ->assertJsonCount(1, 'releases')
            ->assertJsonPath(
                'releases.0.captain_order_id',
                $firstOrderId
            )
            ->assertJsonPath(
                'summary.total_quantity',
                1
            );

        $this->getJson(
            "/kitchen/production-orders/{$secondOrderId}/releases"
        )
            ->assertOk()
            ->assertJsonCount(1, 'releases')
            ->assertJsonPath(
                'releases.0.captain_order_id',
                $secondOrderId
            )
            ->assertJsonPath(
                'summary.total_quantity',
                2
            );

        /*
         * Empty search results retain
         * a valid zero-valued summary.
         */

        $this->getJson(
            '/kitchen/production-orders?q=NO-SUCH-CO'
        )
            ->assertOk()
            ->assertJsonCount(0, 'orders')
            ->assertJsonPath('summary.order_count', 0)
            ->assertJsonPath('summary.total_quantity', 0)
            ->assertJsonPath('summary.released_quantity', 0);
    }

    /*
    |--------------------------------------------------------------------------
    | Pagination and Filtered Summary
    |--------------------------------------------------------------------------
    */

    public function test_production_history_summary_is_not_limited_by_pagination(): void
    {
        $roomTemplate = $this->room;

        /*
         * Create 21 orders at different locations.
         *
         * Each order contains 2 Kitchen portions.
         */

        for ($i = 1; $i <= 21; $i++) {

            $location = $roomTemplate->replicate();

            $location->code = 'KPH-ROOM-'.$i;

            $location->name = 'Production Room '.$i;

            $location->save();

            $this->room = $location;

            $this->createProductionHistoryOrder();
        }

        $kitchen = $this->createStaff(
            'KPH-006',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * First page contains 20 CO.
         */

        $this->getJson(
            '/kitchen/production-orders?page=1'
        )
            ->assertOk()
            ->assertJsonCount(20, 'orders')
            ->assertJsonPath('pagination.current_page', 1)
            ->assertJsonPath('pagination.last_page', 2)
            ->assertJsonPath('pagination.total', 21)
            ->assertJsonPath('summary.order_count', 21)
            ->assertJsonPath('summary.pending_count', 21)
            ->assertJsonPath('summary.total_quantity', 42)
            ->assertJsonPath('summary.remaining_quantity', 42);

        /*
         * Second page contains 1 CO,
         * but the summary remains unchanged.
         */

        $this->getJson(
            '/kitchen/production-orders?page=2'
        )
            ->assertOk()
            ->assertJsonCount(1, 'orders')
            ->assertJsonPath('pagination.current_page', 2)
            ->assertJsonPath('pagination.total', 21)
            ->assertJsonPath('summary.order_count', 21)
            ->assertJsonPath('summary.total_quantity', 42)
            ->assertJsonPath('summary.remaining_quantity', 42);
    }

    /*
    |--------------------------------------------------------------------------
    | Authorization and Validation
    |--------------------------------------------------------------------------
    */

    public function test_production_history_restricts_access_and_validates_filters(): void
    {
        $endpoints = [
            '/kitchen/production-orders',

            '/kitchen/production-orders/999999',

            '/kitchen/production-orders/999999/releases',
        ];

        /*
         * Unauthenticated requests.
         */

        auth('web')->logout();

        foreach ($endpoints as $endpoint) {
            $this->getJson($endpoint)
                ->assertUnauthorized();
        }

        /*
         * Resto staff cannot access history.
         */

        $this->authenticate($this->resto);

        foreach ($endpoints as $endpoint) {
            $this->getJson($endpoint)
                ->assertForbidden();
        }

        /*
         * Administrator has a separate workspace.
         */

        $admin = User::factory()->create([
            'username' => 'admin-kph-test',

            'role' => 'admin',

            'is_active' => true,
        ]);

        $this->authenticate($admin);

        foreach ($endpoints as $endpoint) {
            $this->getJson($endpoint)
                ->assertForbidden();
        }

        /*
         * Kitchen staff can access history.
         */

        $kitchen = $this->createStaff(
            'KPH-007',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->getJson(
            '/kitchen/production-orders'
        )->assertOk();

        $this->getJson(
            '/kitchen/production-orders/999999'
        )->assertNotFound();

        $this->getJson(
            '/kitchen/production-orders/999999/releases'
        )->assertNotFound();

        /*
         * Validate production status.
         */

        $this->getJson(
            '/kitchen/production-orders?production_status=invalid'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'production_status',
            ]);

        /*
         * Validate date range.
         */

        $this->getJson(
            '/kitchen/production-orders?date_from=2026-12-21&date_to=2026-12-20'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'date_to',
            ]);

        $this->getJson(
            '/kitchen/production-orders?date_from=2026-12-21'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'date_to',
            ]);

        /*
         * Validate pagination and search.
         */

        $this->getJson(
            '/kitchen/production-orders?page=0'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'page',
            ]);

        $this->getJson(
            '/kitchen/production-orders?q='.
            str_repeat('a', 151)
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'q',
            ]);
    }

    public function test_kitchen_dashboard_uses_operational_date_and_current_shift(): void
    {
        $day = now('Asia/Jakarta')
            ->startOfDay();

        /*
         * First order on the previous
         * operational date.
         */

        $this->travelTo(
            $day->copy()->setTime(10, 0)
        );

        $firstOrderId =
            $this->createProductionHistoryOrder();

        $firstItemId =
            $this->productionHistoryItemId(
                $firstOrderId
            );

        $kitchen = $this->createStaff(
            'KDB-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * Previous day: release 1 portion.
         */

        $this->releaseProductionHistoryFood(
            $firstOrderId,
            $firstItemId,
            1
        );

        /*
         * Next operational date.
         */

        $this->travelTo(
            $day
                ->copy()
                ->addDay()
                ->setTime(10, 0)
        );

        $this->room = $this->table;

        $secondOrderId =
            $this->createProductionHistoryOrder();

        $secondItemId =
            $this->productionHistoryItemId(
                $secondOrderId
            );

        $this->authenticate($kitchen);

        /*
         * Morning shift: release 1 portion
         * from the second order.
         */

        $this->releaseProductionHistoryFood(
            $secondOrderId,
            $secondItemId,
            1
        );

        /*
         * After midnight, still Night shift
         * of the previous operational date.
         */

        $this->travelTo(
            $day
                ->copy()
                ->addDays(2)
                ->setTime(1, 30)
        );

        $this->releaseProductionHistoryFood(
            $firstOrderId,
            $firstItemId,
            1
        );

        $operationalDate = $day
            ->copy()
            ->addDay()
            ->format('Y-m-d');

        $this->getJson('/kitchen/dashboard-data')
            ->assertOk()

            ->assertJsonPath(
                'context.operational_date',
                $operationalDate
            )

            ->assertJsonPath(
                'context.reporting_shift.shift_code',
                'NIGHT'
            )

            /*
             * Current operational day:
             * 1 Morning and 1 Night release.
             */

            ->assertJsonPath(
                'operational_day_summary.total_quantity',
                2
            )

            ->assertJsonPath(
                'operational_day_summary.release_count',
                2
            )

            ->assertJsonPath(
                'operational_day_summary.order_count',
                2
            )

            /*
             * Current Night shift:
             * only 1 portion.
             */

            ->assertJsonPath(
                'shift_summary.total_quantity',
                1
            )

            ->assertJsonPath(
                'shift_summary.release_count',
                1
            )

            /*
             * First order completed.
             * Second order has 1 portion remaining.
             */

            ->assertJsonPath(
                'backlog.order_count',
                1
            )

            ->assertJsonPath(
                'backlog.partial_count',
                1
            )

            ->assertJsonPath(
                'backlog.remaining_quantity',
                1
            )

            ->assertJsonPath(
                'backlog.orders.0.id',
                $secondOrderId
            )

            ->assertJsonCount(
                2,
                'recent_releases'
            )

            ->assertJsonPath(
                'recent_releases.0.captain_order_id',
                $firstOrderId
            );

        /*
         * Loading dashboard must not generate
         * any additional food releases.
         */

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            3
        );
    }

    public function test_shift_overview_handles_overlapping_shifts_and_midnight(): void
    {
        $day = now('Asia/Jakarta')
            ->startOfDay();

        /*
         * Morning and Middle overlap at 13.00.
         * Only Morning is the reporting shift.
         */

        $this->travelTo(
            $day->copy()->setTime(13, 0)
        );

        $orderId =
            $this->createProductionHistoryOrder();

        $itemId =
            $this->productionHistoryItemId(
                $orderId
            );

        $kitchen = $this->createStaff(
            'KSO-001',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $response = $this->getJson(
            '/kitchen/shift-overview'
        )
            ->assertOk()

            ->assertJsonPath(
                'context.operational_date',
                $day->format('Y-m-d')
            )

            ->assertJsonPath(
                'context.reporting_shift.shift_code',
                'MORNING'
            )

            ->assertJsonPath(
                'operational_day_summary.total_quantity',
                1
            );

        /*
         * Both working shifts must be active.
         */

        $windows = collect(
            $response->json('windows')
        )->keyBy('shift_code');

        $this->assertSame(
            'active',
            $windows['MORNING']['timing_status']
        );

        $this->assertSame(
            'active',
            $windows['MIDDLE']['timing_status']
        );

        $this->assertTrue(
            $windows['MORNING']['is_reporting']
        );

        $this->assertFalse(
            $windows['MIDDLE']['is_reporting']
        );

        /*
         * Middle must not receive overlapping
         * reporting quantities.
         */

        $summaries = collect(
            $response->json('reporting_summaries')
        )->keyBy('shift_code');

        $this->assertFalse(
            $summaries->has('MIDDLE')
        );

        $this->assertSame(
            1,
            $summaries['MORNING']['total_quantity']
        );

        /*
         * Release the second portion after
         * midnight during the Night shift.
         */

        $this->travelTo(
            $day
                ->copy()
                ->addDay()
                ->setTime(1, 30)
        );

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $response = $this->getJson(
            '/kitchen/shift-overview'
        )
            ->assertOk()

            ->assertJsonPath(
                'context.operational_date',
                $day->format('Y-m-d')
            )

            ->assertJsonPath(
                'context.reporting_shift.shift_code',
                'NIGHT'
            )

            ->assertJsonPath(
                'operational_day_summary.total_quantity',
                2
            )

            ->assertJsonPath(
                'operational_day_summary.order_count',
                1
            );

        $windows = collect(
            $response->json('windows')
        )->keyBy('shift_code');

        $this->assertSame(
            'elapsed',
            $windows['MORNING']['timing_status']
        );

        $this->assertSame(
            'active',
            $windows['NIGHT']['timing_status']
        );

        $summaries = collect(
            $response->json('reporting_summaries')
        )->keyBy('shift_code');

        $this->assertSame(
            1,
            $summaries['MORNING']['total_quantity']
        );

        $this->assertSame(
            1,
            $summaries['NIGHT']['total_quantity']
        );

        $this->assertSame(
            2,
            $summaries->sum('total_quantity')
        );

        /*
         * Reading shift information must not
         * create additional release records.
         */

        $this->assertDatabaseCount(
            'kitchen_food_releases',
            2
        );
    }

    public function test_kitchen_can_open_shift_session_page(): void
    {
        $kitchen = $this->createStaff(
            'SHIFTUI',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->get('/kitchen/shift-sessions')
            ->assertOk()
            ->assertInertia(
                fn ($page) => $page->component(
                    'Kitchen/ShiftOverview'
                )
            );

        $this->authenticate($this->resto);

        $this->get('/kitchen/shift-sessions')
            ->assertForbidden();
    }

    public function test_kitchen_report_merges_matching_partial_releases(): void
    {
        $day = now('Asia/Jakarta')
            ->startOfDay();

        $this->travelTo(
            $day->copy()->setTime(10, 0)
        );

        $orderId = $this->createProductionHistoryOrder();

        $itemId = $this->productionHistoryItemId(
            $orderId
        );

        $kitchen = $this->createStaff(
            'REPORT01',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $date = $day->toDateString();

        $this->getJson(
            '/kitchen/reports/data'
            .'?date_from='.$date
            .'&date_to='.$date
        )
            ->assertOk()
            ->assertJsonPath(
                'summary.order_count',
                1
            )
            ->assertJsonPath(
                'summary.release_count',
                2
            )
            ->assertJsonPath(
                'summary.total_quantity',
                2
            )
            ->assertJsonPath(
                'summary.row_count',
                1
            )
            ->assertJsonPath(
                'summary.group_count',
                1
            )
            ->assertJsonPath(
                'groups.0.rows.0.quantity',
                2
            )
            ->assertJsonPath(
                'groups.0.rows.0.release_count',
                2
            );
    }

    public function test_kitchen_report_separates_reporting_shifts(): void
    {
        $day = now('Asia/Jakarta')
            ->startOfDay();

        $this->travelTo(
            $day->copy()->setTime(13, 0)
        );

        $orderId = $this->createProductionHistoryOrder();

        $itemId = $this->productionHistoryItemId(
            $orderId
        );

        $kitchen = $this->createStaff(
            'REPORT02',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * First release during Morning reporting shift.
         */

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        /*
         * Second release after midnight.
         *
         * The operational date remains the same.
         */

        $this->travelTo(
            $day->copy()
                ->addDay()
                ->setTime(1, 30)
        );

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $date = $day->toDateString();

        $this->getJson(
            '/kitchen/reports/data'
            .'?date_from='.$date
            .'&date_to='.$date
        )
            ->assertOk()
            ->assertJsonPath(
                'summary.order_count',
                1
            )
            ->assertJsonPath(
                'summary.release_count',
                2
            )
            ->assertJsonPath(
                'summary.total_quantity',
                2
            )
            ->assertJsonPath(
                'summary.group_count',
                2
            )
            ->assertJsonPath(
                'groups.0.operational_date',
                $date
            )
            ->assertJsonPath(
                'groups.0.shift_code',
                'MORNING'
            )
            ->assertJsonPath(
                'groups.0.total_quantity',
                1
            )
            ->assertJsonPath(
                'groups.1.operational_date',
                $date
            )
            ->assertJsonPath(
                'groups.1.shift_code',
                'NIGHT'
            )
            ->assertJsonPath(
                'groups.1.total_quantity',
                1
            );
    }

    public function test_kitchen_report_preserves_overlapping_shift_employees(): void
    {
        $day = now('Asia/Jakarta')
            ->startOfDay();

        $this->travelTo(
            $day->copy()->setTime(11, 0)
        );

        $orderId = $this->createProductionHistoryOrder();

        $itemId = $this->productionHistoryItemId(
            $orderId
        );

        $morning = $this->createStaff(
            'REPORTMORNING',
            'kitchen_staff'
        );

        $middle = $this->createStaff(
            'REPORTMIDDLE',
            'kitchen_staff'
        );

        $this->authenticate($morning);

        /*
        |--------------------------------------------------------------------------
        | Resolve Published Schedule
        |--------------------------------------------------------------------------
        */

        $context = app(
            KitchenRecordingContextService::class
        )->resolve(
            $morning
        );

        $version = ShiftScheduleVersion::query()
            ->findOrFail(
                $context['reporting_shift']['schedule_version_id']
            );

        $windows = $version->windows()
            ->get()
            ->keyBy('shift_code');

        /*
        |--------------------------------------------------------------------------
        | Prepare Kitchen Roster
        |--------------------------------------------------------------------------
        */

        $roster = KitchenShiftRoster::query()
            ->create([

                'operational_date' => $day->toDateString(),

                'shift_schedule_version_id' => $version->id,

                'revision' => 1,

                'created_by' => $morning->id,

                'updated_by' => $morning->id,
            ]);

        $roster->assignments()->create([

            'shift_schedule_window_id' => $windows->get('MORNING')->id,

            'employee_id' => $morning->employee->id,

            'employee_code' => $morning->employee->employee_code,

            'employee_name' => $morning->employee->name,
        ]);

        $roster->assignments()->create([

            'shift_schedule_window_id' => $windows->get('MIDDLE')->id,

            'employee_id' => $middle->employee->id,

            'employee_code' => $middle->employee->employee_code,

            'employee_name' => $middle->employee->name,
        ]);

        /*
         * 11:00 — only Morning is active.
         */

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        /*
         * 13:00 — Morning and Middle are both active.
         */

        $this->travelTo(
            $day->copy()->setTime(13, 0)
        );

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $date = $day->toDateString();

        $this->getJson(
            '/kitchen/reports/data'
            .'?date_from='.$date
            .'&date_to='.$date
        )
            ->assertOk()
            ->assertJsonPath(
                'summary.order_count',
                1
            )
            ->assertJsonPath(
                'summary.total_quantity',
                2
            )
            ->assertJsonPath(
                'summary.group_count',
                2
            )
            ->assertJsonPath(
                'groups.0.shift_code',
                'MORNING'
            )
            ->assertJsonCount(
                1,
                'groups.0.scheduled_employees'
            )
            ->assertJsonPath(
                'groups.0.scheduled_employees.0.employee_id',
                $morning->employee->id
            )
            ->assertJsonPath(
                'groups.1.shift_code',
                'MORNING'
            )
            ->assertJsonCount(
                2,
                'groups.1.scheduled_employees'
            )
            ->assertJsonPath(
                'groups.1.scheduled_employees.1.employee_id',
                $middle->employee->id
            );
    }

    public function test_kitchen_can_open_report_page(): void
    {
        $day = now('Asia/Jakarta')
            ->startOfDay();

        /*
         * Night shift after midnight.
         */

        $this->travelTo(
            $day->copy()
                ->addDay()
                ->setTime(1, 30)
        );

        $kitchen = $this->createStaff(
            'REPORTPAGE',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        $this->get('/kitchen/reports')
            ->assertOk()
            ->assertInertia(
                fn ($page) => $page
                    ->component('Kitchen/Reports')
                    ->where(
                        'initialDate',
                        $day->toDateString()
                    )
                    ->where(
                        'initialDateSource',
                        'operational'
                    )
            );

        /*
         * Resto staff cannot access Kitchen reports.
         */

        $this->authenticate($this->resto);

        $this->get('/kitchen/reports')
            ->assertForbidden();
    }

    public function test_kitchen_report_excel_download_respects_shift_filter(): void
    {
        $day = now('Asia/Jakarta')
            ->startOfDay();

        $this->travelTo(
            $day->copy()->setTime(10, 0)
        );

        $orderId = $this->createProductionHistoryOrder();

        $itemId = $this->productionHistoryItemId(
            $orderId
        );

        $kitchen = $this->createStaff(
            'EXCEL01',
            'kitchen_staff'
        );

        $this->authenticate($kitchen);

        /*
         * Release one portion during Morning.
         */

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        $morningRelease =
            KitchenFoodRelease::query()
                ->where('captain_order_id', $orderId)
                ->where('shift_code', 'MORNING')
                ->firstOrFail();

        /*
         * Release another portion during Evening.
         */

        $this->travelTo(
            $day->copy()->setTime(16, 0)
        );

        $this->releaseProductionHistoryFood(
            $orderId,
            $itemId,
            1
        );

        /*
         * Export Morning only.
         */

        $date = $day->toDateString();

        $response = $this->getJson(
            '/kitchen/reports/export'
            .'?date_from='.$date
            .'&date_to='.$date
            .'&shift_id='.$morningRelease->shift_id
        )
            ->assertOk()
            ->assertDownload(
                "laporan-kitchen-{$date}_{$date}.xlsx"
            );

        $path = $response->baseResponse
            ->getFile()
            ->getPathname();

        try {

            $reader =
                new Xlsx;

            $spreadsheet = $reader->load(
                $path
            );

            try {

                $sheet = $spreadsheet->getActiveSheet();

                $this->assertSame(
                    'Tanggal',
                    $sheet->getCell('A5')->getValue()
                );

                $this->assertSame(
                    'No CO',
                    $sheet->getCell('B5')->getValue()
                );

                $this->assertSame(
                    $morningRelease->co_number,
                    $sheet->getCell('B6')->getValue()
                );

                $this->assertSame(
                    $morningRelease->menu_name,
                    $sheet->getCell('C6')->getValue()
                );

                $this->assertSame(
                    1,
                    (int) $sheet
                        ->getCell('D6')
                        ->getValue()
                );

                $this->assertSame(
                    '=SUM(D6:D6)',
                    $sheet->getCell('D7')->getValue()
                );

                $this->assertSame(
                    1,
                    (int) $sheet
                        ->getCell('D7')
                        ->getCalculatedValue()
                );

            } finally {

                $spreadsheet->disconnectWorksheets();
            }

        } finally {

            if (is_file($path)) {

                unlink($path);
            }
        }

        /*
         * Resto staff must not be able to export
         * Kitchen reports.
         */

        $this->authenticate($this->resto);

        $this->getJson(
            '/kitchen/reports/export'
            .'?date_from='.$date
            .'&date_to='.$date
        )->assertForbidden();
    }

    public function test_kitchen_report_excel_merges_date_and_shift_cells(): void
    {
        $report = [

            'period' => [

                'date_from' => '2026-12-01',

                'date_to' => '2026-12-31',
            ],

            'summary' => [

                'order_count' => 2,

                'release_count' => 3,

                'total_quantity' => 5,

                'row_count' => 2,

                'group_count' => 1,
            ],

            'groups' => [

                [

                    'operational_date' => '2026-12-21',

                    'shift_id' => 1,

                    'shift_code' => 'MORNING',

                    'shift_name' => 'Morning',

                    'roster_status' => 'ready',

                    'scheduled_employees' => [

                        [
                            'employee_id' => 1,
                            'employee_code' => 'EMP001',
                            'employee_name' => 'Budi',
                        ],

                        [
                            'employee_id' => 2,
                            'employee_code' => 'EMP002',
                            'employee_name' => 'Anggara',
                        ],
                    ],

                    'rows' => [

                        [

                            'co_number' => '00009424',

                            'menu_name' => 'Nasi Goreng Seafood',

                            'quantity' => 3,
                        ],

                        [

                            'co_number' => '00009425',

                            'menu_name' => 'Kentang Goreng',

                            'quantity' => 2,
                        ],
                    ],
                ],
            ],
        ];

        $service = app(
            KitchenReportExcelService::class
        );

        $spreadsheet = $service->build(
            $report
        );

        try {

            $sheet = $spreadsheet->getActiveSheet();

            /*
             * Verify merged operational date.
             */

            $this->assertContains(
                'A6:A7',
                array_values(
                    $sheet->getMergeCells()
                )
            );

            /*
             * Verify merged shift.
             */

            $this->assertContains(
                'E6:E7',
                array_values(
                    $sheet->getMergeCells()
                )
            );

            /*
             * Preserve leading zeroes in CO numbers.
             */

            $this->assertSame(
                '00009424',
                $sheet->getCell('B6')->getValue()
            );

            /*
             * Verify historical employee names.
             */

            $this->assertSame(
                "Morning\nBudi, Anggara",
                $sheet->getCell('E6')->getValue()
            );

            /*
             * Verify Excel formula.
             */

            $this->assertSame(
                '=SUM(D6:D7)',
                $sheet->getCell('D8')->getValue()
            );

            $this->assertSame(
                5,
                (int) $sheet
                    ->getCell('D8')
                    ->getCalculatedValue()
            );

        } finally {

            $spreadsheet->disconnectWorksheets();
        }
    }
}
