<?php

namespace Tests\Feature;

use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Models\ShiftScheduleWindow;
use App\Models\User;
use Database\Seeders\ShiftSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShiftFoundationTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'admin',

            'is_active' => true,

            'employee_id' => null,
        ]);
    }

    private function shift(
        string $code = 'NIGHT',
        string $name = 'Night'
    ): Shift {
        return Shift::create([
            'code' => $code,

            'name' => $name,

            'is_active' => true,
        ]);
    }

    private function version(
        string $effectiveFrom = '2026-12-03'
    ): ShiftScheduleVersion {
        return ShiftScheduleVersion::create([
            'name' => 'Test Shift Configuration',

            'effective_from' => $effectiveFrom,

            // 07:00 WIB
            'day_start_minutes' => 420,

            'created_by' => $this->admin()->id,
        ]);
    }

    private function window(
        ShiftScheduleVersion $version,
        Shift $shift
    ): ShiftScheduleWindow {
        return ShiftScheduleWindow::create([
            'shift_schedule_version_id' => $version->id,

            'shift_id' => $shift->id,

            'shift_code' => $shift->code,

            'shift_name' => $shift->name,

            'start_offset_minutes' => 960,

            'duration_minutes' => 480,

            'is_reporting' => true,
        ]);
    }

    public function test_shift_seeder_is_idempotent(): void
    {
        $this->seed(ShiftSeeder::class);

        $this->assertDatabaseCount(
            'shifts',
            4
        );

        $this->assertDatabaseHas(
            'shifts',
            ['code' => 'MORNING']
        );

        $this->assertDatabaseHas(
            'shifts',
            ['code' => 'EVENING']
        );

        $this->assertDatabaseHas(
            'shifts',
            ['code' => 'MIDDLE']
        );

        $this->assertDatabaseHas(
            'shifts',
            ['code' => 'NIGHT']
        );

        $morning = Shift::where(
            'code',
            Shift::MORNING
        )->firstOrFail();

        $morning->update([
            'name' => 'Morning Updated',

            'is_active' => false,
        ]);

        $this->seed(ShiftSeeder::class);

        $this->assertDatabaseCount(
            'shifts',
            4
        );

        $this->assertSame(
            'Morning Updated',
            $morning->fresh()->name
        );

        $this->assertFalse(
            $morning->fresh()->is_active
        );

        $this->assertDatabaseCount(
            'shift_schedule_versions',
            0
        );

        $this->assertDatabaseCount(
            'shift_schedule_windows',
            0
        );
    }

    public function test_shift_code_must_be_unique(): void
    {
        $this->shift();

        $this->expectException(
            QueryException::class
        );

        $this->shift();
    }

    public function test_schedule_effective_date_must_be_unique(): void
    {
        $this->version('2026-12-03');

        $this->expectException(
            QueryException::class
        );

        $this->version('2026-12-03');
    }

    public function test_shift_can_only_appear_once_per_schedule_version(): void
    {
        $shift = $this->shift();

        $version = $this->version();

        $this->window(
            $version,
            $shift
        );

        $this->expectException(
            QueryException::class
        );

        $this->window(
            $version,
            $shift
        );
    }

    public function test_shift_schedule_relationships_and_snapshot_are_preserved(): void
    {
        $shift = $this->shift();

        $version = $this->version();

        $window = $this->window(
            $version,
            $shift
        );

        $this->assertSame(
            $shift->id,
            $window->shift->id
        );

        $this->assertSame(
            $version->id,
            $window->version->id
        );

        $this->assertSame(
            1,
            $version->windows()->count()
        );

        $this->assertSame(
            1,
            $shift->scheduleWindows()->count()
        );

        $this->assertSame(
            $version->created_by,
            $version->creator->id
        );

        $this->assertSame(
            1440,
            $window->endOffsetMinutes()
        );

        $this->assertTrue(
            $window->fresh()->is_reporting
        );

        $shift->update([
            'name' => 'Night Updated',
        ]);

        $this->assertSame(
            'Night',
            $window->fresh()->shift_name
        );
    }

    public function test_schedule_publication_state_is_available(): void
    {
        $version = $this->version();

        $this->assertFalse(
            $version->isPublished()
        );

        $this->assertNull(
            $version->publisher
        );

        $version->update([
            'published_by' => $version->created_by,

            'published_at' => now(),
        ]);

        $updated = $version->fresh();

        $this->assertTrue(
            $updated->isPublished()
        );

        $this->assertSame(
            $updated->created_by,
            $updated->publisher->id
        );

        $this->assertSame(
            '2026-12-03',
            $updated->effective_from->toDateString()
        );
    }

    public function test_shift_with_schedule_history_cannot_be_deleted(): void
    {
        $shift = $this->shift();

        $version = $this->version();

        $this->window(
            $version,
            $shift
        );

        $this->expectException(
            QueryException::class
        );

        $shift->delete();
    }

    public function test_schedule_version_with_windows_cannot_be_deleted(): void
    {
        $shift = $this->shift();

        $version = $this->version();

        $this->window(
            $version,
            $shift
        );

        $this->expectException(
            QueryException::class
        );

        $version->delete();
    }
}
