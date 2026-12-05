<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Shift;
use App\Models\ShiftScheduleVersion;
use App\Services\Shifts\ReportingShiftResolver;
use App\Services\Shifts\ShiftClock;
use App\Services\Shifts\ShiftMasterService;
use App\Services\Shifts\ShiftScheduleService;
use App\Services\Shifts\ShiftSettingsService;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ShiftManagementController extends Controller
{
    public function __construct(
        private readonly ShiftMasterService $masterService,

        private readonly ShiftScheduleService $scheduleService,

        private readonly ReportingShiftResolver $resolver
    ) {}

    public function index(Request $request)
    {
        $current = $this->resolver->resolve(now());

        $shifts = Shift::query()
            ->withExists('scheduleWindows')
            ->orderBy('id')
            ->get();

        $latestPublished = ShiftScheduleVersion::query()
            ->with('windows')
            ->whereNotNull('published_at')
            ->orderByDesc('effective_from')
            ->first();

        $currentSchedule = $current !== null
            ? ShiftScheduleVersion::query()
                ->with('windows')
                ->find($current['schedule_version_id'])
            : null;

        return Inertia::render('Admin/Shifts/Index', [
            'shifts' => $shifts,

            'master_signature' => ShiftSettingsService::signature($shifts),

            'schedules' => ShiftScheduleVersion::query()
                ->with('windows')
                ->orderByDesc('effective_from')
                ->paginate(10)
                ->withQueryString()
                ->through(
                    fn (ShiftScheduleVersion $version) => $this->schedulePayload($version)
                ),

            'current_schedule' => $currentSchedule
                ? $this->schedulePayload($currentSchedule)
                : null,

            'latest_published_schedule' => $latestPublished
                ? $this->schedulePayload($latestPublished)
                : null,

            'current_reporting_shift' => $current,

            'server_now' => ShiftClock::local(now())
                ->format('Y-m-d\TH:i'),

            'timezone' => ShiftClock::TIMEZONE,

            'success' => $request->session()
                ->get('shift_success'),
        ]);
    }

    private function schedulePayload(
        ShiftScheduleVersion $version
    ): array {
        return array_replace(
            $version->toArray(),
            [
                'effective_from' => $version->effective_from->toDateString(),
            ]
        );
    }

    public function data()
    {
        return response()->json([
            'shifts' => Shift::query()
                ->orderBy('id')
                ->get(),

            'schedules' => ShiftScheduleVersion::query()
                ->with('windows')
                ->orderByDesc('effective_from')
                ->paginate(10)
                ->withQueryString(),

            'current_reporting_shift' => $this->resolver->resolve(now()),

            'timezone' => ShiftClock::TIMEZONE,
        ]);
    }

    public function storeShift(
        Request $request
    ) {
        $shift = $this->masterService->save(
            $request
        );

        return $this->respond(
            $request,
            $shift,
            'Shift berhasil ditambahkan.',
            201
        );
    }

    public function updateShift(
        Request $request,
        int $id
    ) {
        $shift = $this->masterService->save(
            $request,
            $id
        );

        return $this->respond(
            $request,
            $shift,
            'Shift berhasil diperbarui.'
        );
    }

    public function storeSchedule(
        Request $request
    ) {
        $schedule = $this->scheduleService
            ->saveDraft(
                $request,
                $request->user()
            );

        return $this->respond(
            $request,
            $schedule,
            'Draft jadwal berhasil disimpan.',
            201
        );
    }

    public function updateSchedule(
        Request $request,
        int $id
    ) {
        $schedule = $this->scheduleService
            ->saveDraft(
                $request,
                $request->user(),
                $id
            );

        return $this->respond(
            $request,
            $schedule,
            'Draft jadwal berhasil diperbarui.'
        );
    }

    public function publishSchedule(
        Request $request,
        int $id
    ) {
        $schedule = $this->scheduleService
            ->publish(
                $request->user(),
                $id
            );

        return $this->respond(
            $request,
            $schedule,
            'Jadwal berhasil dipublikasikan.'
        );
    }

    public function resolve(
        Request $request
    ) {
        $data = $request->validate([
            'at' => [
                'required',
                'date_format:Y-m-d H:i',
            ],
        ]);

        $dateTime = DateTimeImmutable::createFromFormat(
            '!Y-m-d H:i',
            $data['at'],
            new DateTimeZone(
                ShiftClock::TIMEZONE
            )
        );

        $result = $this->resolver->resolve(
            $dateTime
        );

        return response()->json([
            'resolved' => $result !== null,

            'data' => $result,
        ]);
    }

    private function respond(
        Request $request,
        mixed $data,
        string $message,
        int $status = 200
    ) {
        if ($request->expectsJson()) {
            return response()->json([
                'message' => $message,
                'data' => $data,
            ], $status);
        }

        return back()->with(
            'shift_success',
            $message
        );
    }
}
