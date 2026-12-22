<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Employee;
use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Models\User;
use App\Services\Rosters\KitchenRecordingContextService;
use Database\Seeders\ShiftSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class KitchenRosterTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private ShiftScheduleVersion $schedule;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        $this->travelTo(
            Carbon::parse(
                '2026-12-05 10:00:00',
                'Asia/Jakarta'
            )
        );

        $this->seed(ShiftSeeder::class);

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
            'employee_id' => null,
        ]);

        $this->schedule = $this->publishSchedule(
            '2026-12-05'
        );
    }

    private function publishSchedule(
        string $date,
        string $middleStart = '12:00',
        string $middleEnd = '20:00'
    ): ShiftScheduleVersion {
        $times = [
            ['MORNING', '07:00', '15:00', true],
            ['EVENING', '15:00', '23:00', true],
            ['NIGHT', '23:00', '07:00', true],
            ['MIDDLE', $middleStart, $middleEnd, false],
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

        $response = $this->actingAs($this->admin)
            ->postJson('/admin/shifts/schedules', [
                'name' => "Kitchen Schedule {$date}",

                'effective_from' => $date,

                'day_start' => '07:00',

                'notes' => null,

                'windows' => $windows,
            ])
            ->assertCreated();

        $id = $response->json('data.id');

        $this->postJson(
            "/admin/shifts/schedules/{$id}/publish"
        )->assertOk();

        return ShiftScheduleVersion::query()
            ->with('windows')
            ->findOrFail($id);
    }

    private function employee(
        string $code,
        string $department = 'KITCHEN',
        bool $active = true
    ): Employee {
        $record = Department::firstOrCreate(
            ['code' => $department],
            [
                'name' => ucfirst(
                    strtolower($department)
                ),

                'is_active' => true,
            ]
        );

        $employee = Employee::create([
            'employee_code' => $code,

            'name' => "Petugas {$code}",

            'is_active' => $active,
        ]);

        $employee->departmentAssignment()->create([
            'department_id' => $record->id,
        ]);

        return $employee;
    }

    private function windowId(
        string $code
    ): int {
        return $this->schedule->windows
            ->firstWhere('shift_code', $code)
            ->id;
    }

    private function assignment(
        Employee $employee,
        string $shift
    ): array {
        return [
            'window_id' => $this->windowId($shift),

            'employee_id' => $employee->id,
        ];
    }

    private function payload(
        array $assignments = [],
        array $overrides = []
    ): array {
        return array_replace([
            'operational_date' => '2026-12-06',

            'schedule_version_id' => $this->schedule->id,

            'revision' => 0,

            'assignments' => $assignments,
        ], $overrides);
    }

    public function test_only_active_kitchen_employees_are_listed(): void
    {
        $kitchen = $this->employee('K001');

        $this->employee('R001', 'RESTO');

        $this->employee('K002', 'KITCHEN', false);

        $this->getJson(
            '/admin/shifts/roster/data?date=2026-12-06'
        )
            ->assertOk()
            ->assertJsonCount(1, 'employees')
            ->assertJsonPath(
                'employees.0.id',
                $kitchen->id
            )
            ->assertJsonPath(
                'roster',
                null
            )
            ->assertJsonPath(
                'can_edit',
                true
            );
    }

    public function test_multiple_employees_without_accounts_can_be_scheduled(): void
    {
        $first = $this->employee('K001');

        $second = $this->employee('K002');

        $third = $this->employee('K003');

        $this->assertDatabaseMissing(
            'users',
            ['employee_id' => $first->id]
        );

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([
                $this->assignment($first, 'MORNING'),

                $this->assignment($second, 'NIGHT'),

                $this->assignment($third, 'NIGHT'),
            ])
        )
            ->assertOk()
            ->assertJsonPath('data.revision', 1)
            ->assertJsonCount(
                3,
                'data.roster.assignments'
            );

        $this->assertDatabaseCount(
            'kitchen_shift_rosters',
            1
        );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            3
        );

        $this->assertDatabaseHas(
            'kitchen_shift_assignments',
            [
                'employee_id' => $second->id,

                'shift_schedule_window_id' => $this->windowId('NIGHT'),

                'employee_name' => $second->name,
            ]
        );

        $this->getJson(
            '/admin/shifts/roster/data?date=2026-12-06'
        )
            ->assertOk()
            ->assertJsonPath('revision', 1)
            ->assertJsonCount(3, 'roster.assignments');
    }

    public function test_same_employee_cannot_have_overlapping_shifts(): void
    {
        $employee = $this->employee('K001');

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([
                $this->assignment(
                    $employee,
                    'MORNING'
                ),

                $this->assignment(
                    $employee,
                    'MIDDLE'
                ),
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'assignments.1.employee_id'
            );

        $this->assertDatabaseCount(
            'kitchen_shift_rosters',
            0
        );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            0
        );
    }

    public function test_duplicate_assignment_is_rejected(): void
    {
        $employee = $this->employee('K001');

        $row = $this->assignment(
            $employee,
            'NIGHT'
        );

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([
                $row,
                $row,
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'assignments.1.employee_id'
            );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            0
        );
    }

    public function test_resto_and_inactive_employees_cannot_be_scheduled(): void
    {
        $resto = $this->employee(
            'R001',
            'RESTO'
        );

        $inactive = $this->employee(
            'K002',
            'KITCHEN',
            false
        );

        foreach ([$resto, $inactive] as $employee) {
            $this->putJson(
                '/admin/shifts/roster',
                $this->payload([
                    $this->assignment(
                        $employee,
                        'MORNING'
                    ),
                ])
            )
                ->assertUnprocessable()
                ->assertJsonValidationErrors(
                    'assignments.0.employee_id'
                );
        }

        $this->assertDatabaseCount(
            'kitchen_shift_rosters',
            0
        );
    }

    public function test_roster_can_be_updated_without_duplicate_records(): void
    {
        $first = $this->employee('K001');

        $second = $this->employee('K002');

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([
                $this->assignment(
                    $first,
                    'MORNING'
                ),
            ])
        )->assertOk();

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([
                $this->assignment(
                    $first,
                    'EVENING'
                ),

                $this->assignment(
                    $second,
                    'NIGHT'
                ),
            ], [
                'revision' => 1,
            ])
        )
            ->assertOk()
            ->assertJsonPath('data.revision', 2);

        $this->assertDatabaseCount(
            'kitchen_shift_rosters',
            1
        );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            2
        );

        $this->assertDatabaseMissing(
            'kitchen_shift_assignments',
            [
                'employee_id' => $first->id,

                'shift_schedule_window_id' => $this->windowId('MORNING'),
            ]
        );

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([], [
                'revision' => 1,
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'revision'
            );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            2
        );
    }

    public function test_night_shift_roster_uses_previous_operational_date_after_midnight(): void
    {
        $employee = $this->employee('K001');

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([
                $this->assignment(
                    $employee,
                    'NIGHT'
                ),
            ])
        )->assertOk();

        $this->travelTo(
            Carbon::parse(
                '2026-12-07 02:00:00',
                'Asia/Jakarta'
            )
        );

        $this->getJson('/admin/shifts/roster/data')
            ->assertOk()
            ->assertJsonPath(
                'operational_date',
                '2026-12-06'
            )
            ->assertJsonCount(
                1,
                'roster.assignments'
            );

        $this->travelTo(
            Carbon::parse(
                '2026-12-07 07:00:00',
                'Asia/Jakarta'
            )
        );

        $this->getJson('/admin/shifts/roster/data')
            ->assertOk()
            ->assertJsonPath(
                'operational_date',
                '2026-12-07'
            );

        $this->getJson(
            '/admin/shifts/roster/data?date=2026-12-06'
        )
            ->assertOk()
            ->assertJsonPath(
                'can_edit',
                false
            );

        $this->putJson(
            '/admin/shifts/roster',
            $this->payload([], [
                'revision' => 1,
            ])
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'operational_date'
            );
    }

    public function test_future_roster_requires_review_when_schedule_version_changes(): void
    {
        $employee = $this->employee('K001');

        $payload = $this->payload([
            $this->assignment(
                $employee,
                'MIDDLE'
            ),
        ]);

        $this->putJson(
            '/admin/shifts/roster',
            $payload
        )->assertOk();

        $second = $this->publishSchedule(
            '2026-12-06',
            '11:00',
            '19:00'
        );

        $this->getJson(
            '/admin/shifts/roster/data?date=2026-12-06'
        )
            ->assertOk()
            ->assertJsonPath(
                'requires_review',
                true
            )
            ->assertJsonPath(
                'schedule.id',
                $second->id
            )
            ->assertJsonPath(
                'roster.shift_schedule_version_id',
                $this->schedule->id
            );

        $payload['revision'] = 1;

        $this->putJson(
            '/admin/shifts/roster',
            $payload
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(
                'schedule_version_id'
            );

        $newWindow = $second->windows
            ->firstWhere('shift_code', 'MIDDLE');

        $payload['schedule_version_id'] =
            $second->id;

        $payload['assignments'] = [
            [
                'window_id' => $newWindow->id,

                'employee_id' => $employee->id,
            ],
        ];

        $this->putJson(
            '/admin/shifts/roster',
            $payload
        )
            ->assertOk()
            ->assertJsonPath(
                'data.requires_review',
                false
            )
            ->assertJsonPath(
                'data.revision',
                2
            );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            1
        );
    }

    public function test_staff_cannot_manage_admin_roster(): void
    {
        foreach ([
            'kitchen_staff' => 'KITCHEN',

            'resto_staff' => 'RESTO',
        ] as $role => $department) {
            $employee = $this->employee(
                strtoupper($role),
                $department
            );

            $user = User::factory()->create([
                'role' => $role,

                'employee_id' => $employee->id,

                'is_active' => true,
            ]);

            $this->actingAs($user)
                ->withSession([
                    'password_hash_web' => $user->getAuthPassword(),
                ]);

            $this->getJson(
                '/admin/shifts/roster/data'
            )->assertForbidden();

            $this->putJson(
                '/admin/shifts/roster',
                []
            )->assertForbidden();
        }
    }

    private function recordingActor(
        Employee $employee
    ): User {
        return User::factory()->create([
            'role' => 'kitchen_staff',

            'employee_id' => $employee->id,

            'is_active' => true,
        ]);
    }

    public function test_recording_context_resolves_reporting_and_working_shifts(): void
    {
        $first = $this->employee('K001');

        $second = $this->employee('K002');

        $actor = $this->recordingActor($first);

        $this->actingAs($this->admin)
            ->putJson(
                '/admin/shifts/roster',
                $this->payload([
                    $this->assignment(
                        $first,
                        'MORNING'
                    ),

                    $this->assignment(
                        $second,
                        'MIDDLE'
                    ),
                ])
            )
            ->assertOk();

        $context = app(
            KitchenRecordingContextService::class
        )->resolve(
            $actor,
            Carbon::parse(
                '2026-12-06 13:30:00',
                'Asia/Jakarta'
            )
        );

        $this->assertSame(
            'MORNING',
            $context['reporting_shift']['shift_code']
        );

        $this->assertSame(
            '2026-12-06',
            $context['operational_date']
        );

        $this->assertEqualsCanonicalizing(
            ['MORNING', 'MIDDLE'],
            array_column(
                $context['working_shifts'],
                'shift_code'
            )
        );

        $this->assertCount(
            2,
            $context['scheduled_employees']
        );

        $this->assertEqualsCanonicalizing(
            [$first->id, $second->id],
            array_column(
                $context['scheduled_employees'],
                'employee_id'
            )
        );

        $this->assertEquals(
            $actor->id,
            $context['recorder']['user_id']
        );

        $this->assertTrue(
            $context['recorder']['is_scheduled']
        );

        $this->assertSame(
            'ready',
            $context['roster']['status']
        );

        $this->assertEmpty(
            $context['warnings']
        );
    }

    public function test_recording_context_resolves_night_shift_after_midnight(): void
    {
        $employee = $this->employee('K001');

        $actor = $this->recordingActor($employee);

        $this->actingAs($this->admin)
            ->putJson(
                '/admin/shifts/roster',
                $this->payload([
                    $this->assignment(
                        $employee,
                        'NIGHT'
                    ),
                ])
            )
            ->assertOk();

        $service = app(
            KitchenRecordingContextService::class
        );

        $cases = [
            [
                '2026-12-06 22:59:59',
                'EVENING',
                '2026-12-06',
                false,
            ],

            [
                '2026-12-06 23:00:00',
                'NIGHT',
                '2026-12-06',
                true,
            ],

            [
                '2026-12-07 00:00:00',
                'NIGHT',
                '2026-12-06',
                true,
            ],

            [
                '2026-12-07 02:00:00',
                'NIGHT',
                '2026-12-06',
                true,
            ],

            [
                '2026-12-07 06:59:59',
                'NIGHT',
                '2026-12-06',
                true,
            ],

            [
                '2026-12-07 07:00:00',
                'MORNING',
                '2026-12-07',
                null,
            ],
        ];

        foreach ($cases as [
            $time,
            $shift,
            $date,
            $scheduled
        ]) {
            $context = $service->resolve(
                $actor,
                Carbon::parse(
                    $time,
                    'Asia/Jakarta'
                )
            );

            $this->assertSame(
                $shift,
                $context['reporting_shift']['shift_code']
            );

            $this->assertSame(
                $date,
                $context['operational_date']
            );

            $this->assertSame(
                $scheduled,
                $context['recorder']['is_scheduled']
            );
        }
    }

    public function test_recording_context_can_resolve_shift_without_roster(): void
    {
        $employee = $this->employee('K001');

        $actor = $this->recordingActor($employee);

        $context = app(
            KitchenRecordingContextService::class
        )->resolve(
            $actor,
            Carbon::parse(
                '2026-12-06 10:00:00',
                'Asia/Jakarta'
            )
        );

        $this->assertSame(
            'MORNING',
            $context['reporting_shift']['shift_code']
        );

        $this->assertSame(
            'missing',
            $context['roster']['status']
        );

        $this->assertNull(
            $context['roster']['id']
        );

        $this->assertNull(
            $context['recorder']['is_scheduled']
        );

        $this->assertEmpty(
            $context['scheduled_employees']
        );

        $this->assertNotEmpty(
            $context['warnings']
        );

        $this->assertDatabaseCount(
            'kitchen_shift_rosters',
            0
        );
    }

    public function test_recording_context_identifies_unscheduled_recorder(): void
    {
        $scheduled = $this->employee('K001');

        $replacement = $this->employee('K002');

        $actor = $this->recordingActor(
            $replacement
        );

        $this->actingAs($this->admin)
            ->putJson(
                '/admin/shifts/roster',
                $this->payload([
                    $this->assignment(
                        $scheduled,
                        'MORNING'
                    ),
                ])
            )
            ->assertOk();

        $context = app(
            KitchenRecordingContextService::class
        )->resolve(
            $actor,
            Carbon::parse(
                '2026-12-06 10:00:00',
                'Asia/Jakarta'
            )
        );

        $this->assertSame(
            'ready',
            $context['roster']['status']
        );

        $this->assertFalse(
            $context['recorder']['is_scheduled']
        );

        $this->assertEquals(
            $replacement->id,
            $context['recorder']['employee_id']
        );

        $this->assertCount(
            1,
            $context['scheduled_employees']
        );

        $this->assertEquals(
            $scheduled->id,
            $context['scheduled_employees'][0]['employee_id']
        );

        $this->assertNotEmpty(
            $context['warnings']
        );
    }

    public function test_recording_context_flags_outdated_roster(): void
    {
        $employee = $this->employee('K001');

        $actor = $this->recordingActor($employee);

        $this->actingAs($this->admin)
            ->putJson(
                '/admin/shifts/roster',
                $this->payload([
                    $this->assignment(
                        $employee,
                        'MIDDLE'
                    ),
                ])
            )
            ->assertOk();

        $latest = $this->publishSchedule(
            '2026-12-06',
            '11:00',
            '19:00'
        );

        $context = app(
            KitchenRecordingContextService::class
        )->resolve(
            $actor,
            Carbon::parse(
                '2026-12-06 11:30:00',
                'Asia/Jakarta'
            )
        );

        $this->assertEquals(
            $latest->id,
            $context['reporting_shift']['schedule_version_id']
        );

        $this->assertSame(
            'requires_review',
            $context['roster']['status']
        );

        $this->assertEqualsCanonicalizing(
            ['MORNING', 'MIDDLE'],
            array_column(
                $context['working_shifts'],
                'shift_code'
            )
        );

        $this->assertNull(
            $context['recorder']['is_scheduled']
        );

        $this->assertEmpty(
            $context['scheduled_employees']
        );

        $this->assertNotEmpty(
            $context['warnings']
        );

        $this->assertDatabaseHas(
            'kitchen_shift_rosters',
            [
                'shift_schedule_version_id' => $this->schedule->id,
            ]
        );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            1
        );
    }

    public function test_recording_context_rejects_unauthorized_actors(): void
    {
        $resto = $this->employee(
            'R001',
            'RESTO'
        );

        $restoUser = User::factory()->create([
            'role' => 'resto_staff',

            'employee_id' => $resto->id,

            'is_active' => true,
        ]);

        $inactiveEmployee = $this->employee(
            'K002',
            'KITCHEN',
            false
        );

        $inactiveEmployeeUser =
            $this->recordingActor(
                $inactiveEmployee
            );

        $activeEmployee =
            $this->employee('K003');

        $inactiveUser = $this->recordingActor(
            $activeEmployee
        );

        $inactiveUser->update([
            'is_active' => false,
        ]);

        $service = app(
            KitchenRecordingContextService::class
        );

        foreach ([
            $restoUser,
            $inactiveEmployeeUser,
            $inactiveUser,
        ] as $actor) {
            try {
                $service->resolve(
                    $actor,
                    Carbon::parse(
                        '2026-12-06 10:00:00',
                        'Asia/Jakarta'
                    )
                );

                $this->fail(
                    'Akun yang tidak memenuhi syarat berhasil mengakses recording context.'
                );
            } catch (AuthorizationException $exception) {
                $this->assertNotEmpty(
                    $exception->getMessage()
                );
            }
        }
    }

    public function test_recording_context_requires_published_schedule(): void
    {
        $employee = $this->employee('K001');

        $actor = $this->recordingActor($employee);

        try {
            app(
                KitchenRecordingContextService::class
            )->resolve(
                $actor,
                Carbon::parse(
                    '2026-12-04 10:00:00',
                    'Asia/Jakarta'
                )
            );

            $this->fail(
                'Recording context berhasil dibuat tanpa konfigurasi shift.'
            );
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey(
                'shift',
                $exception->errors()
            );
        }
    }

    /*
|--------------------------------------------------------------------------
| Kitchen Recording Context API
|--------------------------------------------------------------------------
*/

    public function test_kitchen_recording_context_endpoint_uses_server_time(): void
    {
        $morning = $this->employee('K001');

        $middle = $this->employee('K002');

        $actor = $this->recordingActor($morning);

        $this->actingAs($this->admin)
            ->putJson(
                '/admin/shifts/roster',
                $this->payload([
                    $this->assignment(
                        $morning,
                        'MORNING'
                    ),

                    $this->assignment(
                        $middle,
                        'MIDDLE'
                    ),
                ])
            )
            ->assertOk();

        $this->travelTo(
            Carbon::parse(
                '2026-12-06 13:30:00',
                'Asia/Jakarta'
            )
        );

        /*
         * Client-supplied time and employee identity
         * must not override the server context.
         */

        $query = http_build_query([
            'recorded_at' => '2026-12-07T02:00:00+07:00',

            'operational_date' => '2026-12-07',

            'employee_id' => $middle->id,
        ]);

        $response = $this->actingAs($actor)
            ->withSession([
                'password_hash_web' => $actor->getAuthPassword(),
            ])
            ->getJson(
                '/kitchen/recording-context?'.$query
            )
            ->assertOk()
            ->assertJsonPath(
                'context.recorded_at',
                '2026-12-06T13:30:00+07:00'
            )
            ->assertJsonPath(
                'context.operational_date',
                '2026-12-06'
            )
            ->assertJsonPath(
                'context.reporting_shift.shift_code',
                'MORNING'
            )
            ->assertJsonPath(
                'context.roster.status',
                'ready'
            )
            ->assertJsonPath(
                'context.recorder.user_id',
                $actor->id
            )
            ->assertJsonPath(
                'context.recorder.employee_id',
                $morning->id
            )
            ->assertJsonPath(
                'context.recorder.is_scheduled',
                true
            )
            ->assertJsonCount(
                2,
                'context.working_shifts'
            )
            ->assertJsonCount(
                2,
                'context.scheduled_employees'
            )
            ->assertJsonCount(
                0,
                'context.warnings'
            );

        $this->assertEqualsCanonicalizing(
            ['MORNING', 'MIDDLE'],

            array_column(
                $response->json('context.working_shifts'),
                'shift_code'
            )
        );

        $this->assertEqualsCanonicalizing(
            [$morning->id, $middle->id],

            array_column(
                $response->json('context.scheduled_employees'),
                'employee_id'
            )
        );
    }

    public function test_kitchen_recording_context_endpoint_resolves_night_shift_without_roster(): void
    {
        $employee = $this->employee('K001');

        $actor = $this->recordingActor($employee);

        $this->travelTo(
            Carbon::parse(
                '2026-12-07 02:00:00',
                'Asia/Jakarta'
            )
        );

        $this->actingAs($actor)
            ->withSession([
                'password_hash_web' => $actor->getAuthPassword(),
            ])
            ->getJson('/kitchen/recording-context')
            ->assertOk()
            ->assertJsonPath(
                'context.operational_date',
                '2026-12-06'
            )
            ->assertJsonPath(
                'context.reporting_shift.shift_code',
                'NIGHT'
            )
            ->assertJsonPath(
                'context.reporting_shift.starts_at',
                '2026-12-06T23:00:00+07:00'
            )
            ->assertJsonPath(
                'context.reporting_shift.ends_at',
                '2026-12-07T07:00:00+07:00'
            )
            ->assertJsonPath(
                'context.roster.status',
                'missing'
            )
            ->assertJsonPath(
                'context.roster.id',
                null
            )
            ->assertJsonPath(
                'context.recorder.is_scheduled',
                null
            )
            ->assertJsonCount(
                0,
                'context.scheduled_employees'
            )
            ->assertJsonCount(
                1,
                'context.warnings'
            );

        /*
         * Reading the recording context must not
         * automatically create roster records.
         */

        $this->assertDatabaseCount(
            'kitchen_shift_rosters',
            0
        );

        $this->assertDatabaseCount(
            'kitchen_shift_assignments',
            0
        );
    }

    public function test_kitchen_recording_context_endpoint_is_restricted_to_kitchen_staff(): void
    {
        $resto = $this->employee(
            'R001',
            'RESTO'
        );

        $restoUser = User::factory()->create([
            'role' => 'resto_staff',

            'employee_id' => $resto->id,

            'is_active' => true,
        ]);

        foreach ([
            $this->admin,
            $restoUser,
        ] as $actor) {

            $this->actingAs($actor)
                ->withSession([
                    'password_hash_web' => $actor->getAuthPassword(),
                ])
                ->getJson('/kitchen/recording-context')
                ->assertForbidden();
        }

        /*
         * Unauthenticated users must not
         * access the recording context.
         */

        auth()->guard('web')->logout();

        $this->getJson(
            '/kitchen/recording-context'
        )->assertUnauthorized();
    }

    public function test_kitchen_recording_context_endpoint_requires_applicable_schedule(): void
    {
        $employee = $this->employee('K001');

        $actor = $this->recordingActor($employee);

        /*
         * The published schedule becomes effective
         * on December 5, 2026.
         *
         * No applicable schedule exists before it.
         */

        $this->travelTo(
            Carbon::parse(
                '2026-12-04 10:00:00',
                'Asia/Jakarta'
            )
        );

        $this->actingAs($actor)
            ->withSession([
                'password_hash_web' => $actor->getAuthPassword(),
            ])
            ->getJson('/kitchen/recording-context')
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'shift',
            ]);
    }
}
