<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use App\Services\Shifts\ShiftSettingsService;
use Database\Seeders\ShiftSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class ShiftSettingsTest extends TestCase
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

    private function payload(): array
    {
        $shifts = Shift::query()
            ->orderBy('id')
            ->get();

        $times = [
            'MORNING' => ['07:00', '15:00'],

            'EVENING' => ['15:00', '23:00'],

            'NIGHT' => ['23:00', '07:00'],

            'MIDDLE' => ['12:00', '20:00'],
        ];

        return [
            'master_signature' => ShiftSettingsService::signature($shifts),

            'base_version_id' => null,

            'effective_from' => '2026-12-04',

            'day_start' => '07:00',

            'rows' => $shifts->map(
                fn (Shift $shift) => [
                    'id' => $shift->id,

                    'code' => $shift->code,

                    'name' => $shift->name,

                    'enabled' => true,

                    'start_time' => $times[$shift->code][0],

                    'end_time' => $times[$shift->code][1],

                    'is_reporting' => $shift->code !== 'MIDDLE',
                ]
            )->values()->all(),
        ];
    }

    private function extraShift(): Shift
    {
        return Shift::create([
            'code' => 'E9',

            'name' => 'E9',

            'is_active' => true,
        ]);
    }

    private function createEmptyDraft(): int
    {
        $response = $this->actingAs($this->admin)
            ->postJson('/admin/shifts/schedules', [
                'name' => 'Empty Draft',

                'effective_from' => '2026-12-04',

                'day_start' => '07:00',

                'windows' => [],
            ])
            ->assertCreated();

        return (int) $response->json('data.id');
    }

    public function test_settings_create_and_publish_schedule_automatically(): void
    {
        $payload = $this->payload();

        $payload['rows'][] = [
            'id' => null,

            'code' => 'SUPPORT',

            'name' => 'Support',

            'enabled' => true,

            'start_time' => '09:00',

            'end_time' => '12:00',

            'is_reporting' => false,
        ];

        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/settings',
                $payload
            )
            ->assertCreated();

        $version = ShiftScheduleVersion::firstOrFail();

        $this->assertTrue(
            $version->isPublished()
        );

        $this->assertSame(
            5,
            $version->windows()->count()
        );

        $this->assertDatabaseHas(
            'shifts',
            ['code' => 'SUPPORT']
        );

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            1
        );
    }

    public function test_invalid_coverage_rolls_back_master_and_schedule_changes(): void
    {
        $payload = $this->payload();

        foreach ($payload['rows'] as &$row) {
            if ($row['code'] === 'MORNING') {
                $row['name'] = 'Morning Changed';

                $row['end_time'] = '16:00';
            }
        }

        unset($row);

        $payload['rows'][] = [
            'id' => null,

            'code' => 'SUPPORT',

            'name' => 'Support',

            'enabled' => true,

            'start_time' => '09:00',

            'end_time' => '12:00',

            'is_reporting' => false,
        ];

        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/settings',
                $payload
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('windows');

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            0
        );

        $this->assertDatabaseCount(
            'shift_schedule_windows',
            0
        );

        $this->assertDatabaseCount(
            'shifts',
            4
        );

        $this->assertDatabaseHas(
            'shifts',
            [
                'code' => 'MORNING',

                'name' => 'Morning',
            ]
        );
    }

    public function test_stale_schedule_settings_are_rejected(): void
    {
        $payload = $this->payload();

        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/settings',
                $payload
            )
            ->assertCreated();

        $this->postJson(
            '/admin/shifts/settings',
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'settings'
            );

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            1
        );
    }

    public function test_unused_master_shift_can_be_deleted(): void
    {
        $shift = $this->extraShift();

        $this->actingAs($this->admin)
            ->deleteJson(
                "/admin/shifts/master/{$shift->id}"
            )
            ->assertOk();

        $this->assertDatabaseMissing(
            'shifts',
            ['id' => $shift->id]
        );
    }

    public function test_draft_can_be_deleted_and_releases_unused_shift(): void
    {
        $shift = $this->extraShift();

        $response = $this->actingAs($this->admin)
            ->postJson('/admin/shifts/schedules', [
                'name' => 'E9 Draft',

                'effective_from' => '2026-12-04',

                'day_start' => '07:00',

                'windows' => [
                    [
                        'shift_id' => $shift->id,

                        'start_time' => '09:00',

                        'end_time' => '17:00',

                        'is_reporting' => false,
                    ],
                ],
            ])
            ->assertCreated();

        $id = $response->json('data.id');

        $this->deleteJson(
            "/admin/shifts/master/{$shift->id}"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('delete');

        $this->deleteJson(
            "/admin/shifts/schedules/{$id}"
        )
            ->assertOk();

        $this->assertDatabaseMissing(
            'shift_schedule_versions',
            ['id' => $id]
        );

        $this->assertDatabaseMissing(
            'shift_schedule_windows',
            ['shift_schedule_version_id' => $id]
        );

        $this->deleteJson(
            "/admin/shifts/master/{$shift->id}"
        )
            ->assertOk();

        $this->assertDatabaseMissing(
            'shifts',
            ['id' => $shift->id]
        );
    }

    public function test_published_schedule_and_referenced_shift_cannot_be_deleted(): void
    {
        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/settings',
                $this->payload()
            )
            ->assertCreated();

        $version = ShiftScheduleVersion::firstOrFail();

        $shift = Shift::where(
            'code',
            'MORNING'
        )->firstOrFail();

        $this->deleteJson(
            "/admin/shifts/schedules/{$version->id}"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('delete');

        $this->deleteJson(
            "/admin/shifts/master/{$shift->id}"
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('delete');

        $this->assertDatabaseHas(
            'shift_schedule_versions',
            ['id' => $version->id]
        );

        $this->assertDatabaseCount(
            'shift_schedule_windows',
            4
        );
    }

    public function test_staff_cannot_save_or_delete_shift_settings(): void
    {
        foreach ([
            'kitchen_staff',
            'resto_staff',
        ] as $role) {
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

            $this->actingAs($user)
                ->withSession([
                    'password_hash_web' => $user->getAuthPassword(),
                ]);

            $this->postJson(
                '/admin/shifts/settings',
                []
            )->assertForbidden();

            $this->deleteJson(
                '/admin/shifts/master/1'
            )->assertForbidden();

            $this->deleteJson(
                '/admin/shifts/schedules/1'
            )->assertForbidden();
        }
    }

    public function test_existing_draft_date_must_be_resolved_before_saving_settings(): void
    {
        $id = $this->createEmptyDraft();

        $payload = $this->payload();

        $this->postJson(
            '/admin/shifts/settings',
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'effective_from'
            );

        $this->deleteJson(
            "/admin/shifts/schedules/{$id}"
        )
            ->assertOk();

        $this->postJson(
            '/admin/shifts/settings',
            $payload
        )
            ->assertCreated();

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            1
        );

        $this->assertTrue(
            ShiftScheduleVersion::firstOrFail()
                ->isPublished()
        );
    }

    public function test_identical_schedule_cannot_create_duplicate_version(): void
    {
        $payload = $this->payload();

        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/settings',
                $payload
            )
            ->assertCreated();

        $first = ShiftScheduleVersion::firstOrFail();

        $payload = $this->payload();

        $payload['base_version_id'] = $first->id;

        $payload['effective_from'] = '2026-12-05';

        // Changing row order does not change the schedule.
        $payload['rows'] = array_reverse(
            $payload['rows']
        );

        $this->postJson(
            '/admin/shifts/settings',
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('settings');

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            1
        );

        $this->assertDatabaseCount(
            'shift_schedule_windows',
            4
        );

        $this->assertTrue(
            $first->fresh()->isPublished()
        );
    }

    public function test_changed_shift_hours_create_new_schedule_version(): void
    {
        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/settings',
                $this->payload()
            )
            ->assertCreated();

        $first = ShiftScheduleVersion::firstOrFail();

        $payload = $this->payload();

        $payload['base_version_id'] = $first->id;

        $payload['effective_from'] = '2026-12-05';

        foreach ($payload['rows'] as &$row) {
            if ($row['code'] === 'MIDDLE') {
                $row['start_time'] = '11:00';

                $row['end_time'] = '19:00';
            }
        }

        unset($row);

        $this->postJson(
            '/admin/shifts/settings',
            $payload
        )
            ->assertCreated()
            ->assertJsonPath(
                'schedule_changed',
                true
            );

        $second = ShiftScheduleVersion::query()
            ->orderByDesc('effective_from')
            ->firstOrFail();

        $this->assertNotSame(
            $first->id,
            $second->id
        );

        $this->assertTrue(
            $second->isPublished()
        );

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            2
        );

        $this->assertDatabaseCount(
            'shift_schedule_windows',
            8
        );

        $this->assertDatabaseHas(
            'shift_schedule_windows',
            [
                'shift_schedule_version_id' => $first->id,

                'shift_code' => 'MIDDLE',

                'start_offset_minutes' => 300,

                'duration_minutes' => 480,
            ]
        );

        $this->assertDatabaseHas(
            'shift_schedule_windows',
            [
                'shift_schedule_version_id' => $second->id,

                'shift_code' => 'MIDDLE',

                'start_offset_minutes' => 240,

                'duration_minutes' => 480,
            ]
        );
    }

    public function test_master_only_changes_do_not_create_duplicate_schedule(): void
    {
        $this->actingAs($this->admin)
            ->postJson(
                '/admin/shifts/settings',
                $this->payload()
            )
            ->assertCreated();

        $first = ShiftScheduleVersion::firstOrFail();

        $payload = $this->payload();

        $payload['base_version_id'] = $first->id;

        $payload['effective_from'] = '2026-12-05';

        $payload['rows'][] = [
            'id' => null,

            'code' => 'SUPPORT',

            'name' => 'Support',

            'enabled' => false,

            'start_time' => null,

            'end_time' => null,

            'is_reporting' => false,
        ];

        $this->postJson(
            '/admin/shifts/settings',
            $payload
        )
            ->assertOk()
            ->assertJsonPath(
                'schedule_changed',
                false
            )
            ->assertJsonPath(
                'data.id',
                $first->id
            );

        $this->assertDatabaseHas(
            'shifts',
            [
                'code' => 'SUPPORT',

                'is_active' => false,
            ]
        );

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            1
        );

        $this->assertDatabaseCount(
            'shift_schedule_windows',
            4
        );
    }
}
