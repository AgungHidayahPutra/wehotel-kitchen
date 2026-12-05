<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use App\Services\Shifts\ReportingShiftResolver;
use Database\Seeders\ShiftSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ShiftManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->travelTo(
            Carbon::parse(
                '2026-12-04 10:00:00',
                'Asia/Jakarta'
            )
        );

        $this->seed(ShiftSeeder::class);

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
            'employee_id' => null,
        ]);
    }

    private function shiftId(
        string $code
    ): int {
        return Shift::where(
            'code',
            $code
        )->firstOrFail()->id;
    }

    private function payload(
        array $overrides = []
    ): array {
        return array_replace([
            'name' => 'Standard Kitchen Schedule',

            'effective_from' => '2026-12-04',

            'day_start' => '07:00',

            'notes' => null,

            'windows' => [
                [
                    'shift_id' => $this->shiftId('MORNING'),

                    'start_time' => '07:00',

                    'end_time' => '15:00',

                    'is_reporting' => true,
                ],

                [
                    'shift_id' => $this->shiftId('EVENING'),

                    'start_time' => '15:00',

                    'end_time' => '23:00',

                    'is_reporting' => true,
                ],

                [
                    'shift_id' => $this->shiftId('NIGHT'),

                    'start_time' => '23:00',

                    'end_time' => '07:00',

                    'is_reporting' => true,
                ],

                [
                    'shift_id' => $this->shiftId('MIDDLE'),

                    'start_time' => '12:00',

                    'end_time' => '20:00',

                    'is_reporting' => false,
                ],
            ],
        ], $overrides);
    }

    private function createDraft(
        array $payload
    ): int {
        $response = $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/schedules',
                $payload
            )
            ->assertCreated();

        return (int) $response->json('data.id');
    }

    private function publish(
        int $id
    ): void {
        $this->actingAs($this->admin)
            ->postJson(
                "/admin/shifts/schedules/{$id}/publish"
            )
            ->assertOk();
    }

    private function resolveAt(
        string $time
    ): ?array {
        return app(
            ReportingShiftResolver::class
        )->resolve(
            Carbon::parse(
                $time,
                'Asia/Jakarta'
            )
        );
    }

    public function test_admin_can_create_and_update_master_shift(): void
    {
        $response = $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/master',
                [
                    'code' => 'support',
                    'name' => 'Support Shift',
                    'is_active' => true,
                ]
            )
            ->assertCreated()
            ->assertJsonPath(
                'data.code',
                'SUPPORT'
            );

        $id = $response->json('data.id');

        $this->putJson(
            "/admin/shifts/master/{$id}",
            [
                'code' => 'SUPPORT',
                'name' => 'Extra Support',
                'is_active' => false,
            ]
        )->assertOk();

        $this->assertDatabaseHas(
            'shifts',
            [
                'id' => $id,
                'name' => 'Extra Support',
                'is_active' => false,
            ]
        );
    }

    public function test_duplicate_master_shift_code_is_rejected(): void
    {
        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/master',
                [
                    'code' => 'morning',
                    'name' => 'Duplicate',
                    'is_active' => true,
                ]
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('code');

        $this->assertDatabaseCount(
            'shifts',
            4
        );
    }

    public function test_draft_schedule_is_not_used_by_resolver(): void
    {
        $id = $this->createDraft(
            $this->payload()
        );

        $version = ShiftScheduleVersion::findOrFail(
            $id
        );

        $this->assertFalse(
            $version->isPublished()
        );

        $this->assertSame(
            4,
            $version->windows()->count()
        );

        $this->assertNull(
            $this->resolveAt(
                '2026-12-04 12:00:00'
            )
        );

        $this->actingAs($this->admin)
            ->getJson('/admin/shifts/data')
            ->assertOk()
            ->assertJsonCount(4, 'shifts')
            ->assertJsonPath(
                'current_reporting_shift',
                null
            );
    }

    public function test_valid_schedule_can_be_published(): void
    {
        $id = $this->createDraft(
            $this->payload()
        );

        $this->publish($id);

        $version = ShiftScheduleVersion::findOrFail(
            $id
        );

        $this->assertTrue(
            $version->isPublished()
        );

        $this->assertSame(
            $this->admin->id,
            $version->published_by
        );

        $this->assertSame(
            3,
            $version->windows()
                ->where('is_reporting', true)
                ->count()
        );

        $this->assertDatabaseHas(
            'shift_schedule_windows',
            [
                'shift_schedule_version_id' => $id,

                'shift_code' => 'NIGHT',

                'start_offset_minutes' => 960,

                'duration_minutes' => 480,
            ]
        );

        $this->assertNull(
            $this->resolveAt(
                '2026-12-04 06:59:59'
            )
        );
    }

    public function test_schedule_with_reporting_gap_cannot_be_published(): void
    {
        $payload = $this->payload();

        $payload['windows'][0]['end_time'] =
            '14:00';

        $id = $this->createDraft($payload);

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('windows');

        $this->assertFalse(
            ShiftScheduleVersion::findOrFail($id)
                ->isPublished()
        );
    }

    public function test_overlapping_reporting_shifts_cannot_be_published(): void
    {
        $payload = $this->payload();

        $payload['windows'][0]['end_time'] =
            '16:00';

        $id = $this->createDraft($payload);

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('windows');

        $this->assertFalse(
            ShiftScheduleVersion::findOrFail($id)
                ->isPublished()
        );
    }

    public function test_invalid_shift_windows_are_rejected(): void
    {
        $this->actingAs($this->admin);

        $payload = $this->payload();

        $payload['windows'][0]['end_time'] =
            '07:00';

        $this->postJson(
            '/admin/shifts/schedules',
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'windows.0.end_time'
            );

        $payload = $this->payload();

        $payload['windows'][2]['end_time'] =
            '08:00';

        $this->postJson(
            '/admin/shifts/schedules',
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'windows.2.end_time'
            );

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            0
        );
    }

    public function test_published_schedule_is_immutable_and_keeps_snapshot(): void
    {
        $id = $this->createDraft(
            $this->payload()
        );

        $this->publish($id);

        $payload = $this->payload([
            'name' => 'Edited Configuration',
        ]);

        $this->putJson(
            "/admin/shifts/schedules/{$id}",
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'schedule'
            );

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'schedule'
            );

        $morningId = $this->shiftId('MORNING');

        $this->putJson(
            "/admin/shifts/master/{$morningId}",
            [
                'code' => 'MORNING',
                'name' => 'Morning Updated',
                'is_active' => false,
            ]
        )->assertOk();

        $result = $this->resolveAt(
            '2026-12-04 10:00:00'
        );

        $this->assertSame(
            'Morning',
            $result['shift_name']
        );

        $this->putJson(
            "/admin/shifts/master/{$morningId}",
            [
                'code' => 'NEW_MORNING',
                'name' => 'Morning Updated',
                'is_active' => true,
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('code');
    }

    public function test_schedule_with_inactive_shift_cannot_be_published(): void
    {
        $id = $this->createDraft(
            $this->payload()
        );

        $morningId = $this->shiftId('MORNING');

        $this->putJson(
            "/admin/shifts/master/{$morningId}",
            [
                'code' => 'MORNING',
                'name' => 'Morning',
                'is_active' => false,
            ]
        )->assertOk();

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('windows');
    }

    public function test_resolver_handles_middle_overlap_and_overnight_boundaries(): void
    {
        $id = $this->createDraft(
            $this->payload()
        );

        $this->publish($id);

        $cases = [
            [
                '2026-12-04 07:00:00',
                'MORNING',
                '2026-12-04',
            ],

            [
                '2026-12-04 13:00:00',
                'MORNING',
                '2026-12-04',
            ],

            [
                '2026-12-04 14:59:59',
                'MORNING',
                '2026-12-04',
            ],

            [
                '2026-12-04 15:00:00',
                'EVENING',
                '2026-12-04',
            ],

            [
                '2026-12-04 19:30:00',
                'EVENING',
                '2026-12-04',
            ],

            [
                '2026-12-04 22:59:59',
                'EVENING',
                '2026-12-04',
            ],

            [
                '2026-12-04 23:00:00',
                'NIGHT',
                '2026-12-04',
            ],

            [
                '2026-12-05 00:00:00',
                'NIGHT',
                '2026-12-04',
            ],

            [
                '2026-12-05 06:59:59',
                'NIGHT',
                '2026-12-04',
            ],

            [
                '2026-12-05 07:00:00',
                'MORNING',
                '2026-12-05',
            ],
        ];

        foreach ($cases as [
            $time,
            $expectedShift,
            $expectedDate,
        ]) {
            $result = $this->resolveAt($time);

            $this->assertNotNull($result);

            $this->assertSame(
                $expectedShift,
                $result['shift_code'],
                $time
            );

            $this->assertSame(
                $expectedDate,
                $result['operational_date'],
                $time
            );
        }

        $this->getJson(
            '/admin/shifts/resolve?'.
            http_build_query([
                'at' => '2026-12-05 02:00',
            ])
        )
            ->assertOk()
            ->assertJsonPath('resolved', true)
            ->assertJsonPath(
                'data.shift_code',
                'NIGHT'
            )
            ->assertJsonPath(
                'data.starts_at',
                '2026-12-04T23:00:00+07:00'
            )
            ->assertJsonPath(
                'data.ends_at',
                '2026-12-05T07:00:00+07:00'
            );
    }

    public function test_future_schedule_version_does_not_override_previous_operational_day(): void
    {
        $first = $this->createDraft(
            $this->payload()
        );

        $this->publish($first);

        $payload = $this->payload([
            'name' => 'Second Configuration',
            'effective_from' => '2026-12-05',
        ]);

        $payload['windows'][0]['end_time'] =
            '14:00';

        $payload['windows'][1]['start_time'] =
            '14:00';

        $second = $this->createDraft($payload);

        $this->publish($second);

        $before = $this->resolveAt(
            '2026-12-04 14:30:00'
        );

        $overnight = $this->resolveAt(
            '2026-12-05 02:00:00'
        );

        $after = $this->resolveAt(
            '2026-12-05 14:30:00'
        );

        $this->assertSame(
            $first,
            $before['schedule_version_id']
        );

        $this->assertSame(
            'MORNING',
            $before['shift_code']
        );

        $this->assertSame(
            $first,
            $overnight['schedule_version_id']
        );

        $this->assertSame(
            $second,
            $after['schedule_version_id']
        );

        $this->assertSame(
            'EVENING',
            $after['shift_code']
        );
    }

    public function test_backdated_schedule_publication_is_rejected(): void
    {
        $id = $this->createDraft(
            $this->payload([
                'effective_from' => '2026-12-03',
            ])
        );

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'effective_from'
            );

        $current = $this->createDraft(
            $this->payload()
        );

        $this->publish($current);

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'effective_from'
            );
    }

    public function test_operational_day_start_cannot_change_after_first_publication(): void
    {
        $first = $this->createDraft(
            $this->payload()
        );

        $this->publish($first);

        $payload = $this->payload([
            'effective_from' => '2026-12-05',
            'day_start' => '08:00',
        ]);

        $payload['windows'][0]['start_time'] =
            '08:00';

        $payload['windows'][0]['end_time'] =
            '16:00';

        $payload['windows'][1]['start_time'] =
            '16:00';

        $payload['windows'][1]['end_time'] =
            '00:00';

        $payload['windows'][2]['start_time'] =
            '00:00';

        $payload['windows'][2]['end_time'] =
            '08:00';

        $second = $this->createDraft($payload);

        $this->postJson(
            "/admin/shifts/schedules/{$second}/publish"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'day_start'
            );
    }

    public function test_kitchen_staff_cannot_manage_shifts(): void
    {
        $this->assertStaffDenied(
            'kitchen_staff'
        );
    }

    public function test_resto_staff_cannot_manage_shifts(): void
    {
        $this->assertStaffDenied(
            'resto_staff'
        );
    }

    public function test_admin_can_open_shift_management_page(): void
    {
        $this->actingAs($this->admin)
            ->get('/admin/shifts')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/Shifts/Index',
                        false
                    )
                    ->has('shifts', 4)
                    ->where('schedules.total', 0)
                    ->where('current_schedule', null)
                    ->where('current_reporting_shift', null)
                    ->where('latest_published_schedule', null)
                    ->where('timezone', 'Asia/Jakarta')
            );
    }

    public function test_shift_page_displays_current_schedule(): void
    {
        $id = $this->createDraft(
            $this->payload()
        );

        $this->publish($id);

        $this->get('/admin/shifts')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/Shifts/Index',
                        false
                    )
                    ->where('schedules.total', 1)
                    ->where('current_schedule.id', $id)
                    ->where(
                        'current_schedule.effective_from',
                        '2026-12-04'
                    )
                    ->where(
                        'current_reporting_shift.shift_code',
                        'MORNING'
                    )
                    ->where(
                        'current_reporting_shift.operational_date',
                        '2026-12-04'
                    )
                    ->where(
                        'latest_published_schedule.id',
                        $id
                    )
                    ->has('current_schedule.windows', 4)
            );
    }

    public function test_shift_page_distinguishes_current_and_future_schedules(): void
    {
        $first = $this->createDraft(
            $this->payload()
        );

        $this->publish($first);

        $second = $this->createDraft(
            $this->payload([
                'name' => 'Future Schedule',

                'effective_from' => '2026-12-05',
            ])
        );

        $this->publish($second);

        $this->get('/admin/shifts')
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component(
                        'Admin/Shifts/Index',
                        false
                    )
                    ->where('schedules.total', 2)
                    ->where('current_schedule.id', $first)
                    ->where(
                        'current_reporting_shift.schedule_version_id',
                        $first
                    )
                    ->where(
                        'latest_published_schedule.id',
                        $second
                    )
            );
    }

    private function assertStaffDenied(
        string $role
    ): void {
        $employee = Employee::create([
            'employee_code' => strtoupper($role),

            'name' => 'Shift Test Employee',

            'is_active' => true,
        ]);

        $user = User::factory()->create([
            'role' => $role,

            'employee_id' => $employee->id,

            'is_active' => true,
        ]);

        $this->actingAs($user);

        $this->get('/admin/shifts')
            ->assertForbidden();

        $this->getJson(
            '/admin/shifts/data'
        )->assertForbidden();

        $this->getJson(
            '/admin/shifts/resolve'
        )->assertForbidden();

        $this->postJson(
            '/admin/shifts/master',
            []
        )->assertForbidden();

        $this->putJson(
            '/admin/shifts/master/1',
            []
        )->assertForbidden();

        $this->postJson(
            '/admin/shifts/schedules',
            []
        )->assertForbidden();

        $this->putJson(
            '/admin/shifts/schedules/1',
            []
        )->assertForbidden();

        $this->postJson(
            '/admin/shifts/schedules/1/publish'
        )->assertForbidden();
    }
}
