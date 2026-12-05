<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Shifts\ShiftSettingsService;
use Illuminate\Http\Request;

class ShiftSettingsController extends Controller
{
    public function __construct(
        private readonly ShiftSettingsService $service
    ) {}

    public function store(Request $request)
    {
        $result = $this->service->save(
            $request,
            $request->user()
        );

        $version = $result['version'];

        $scheduleChanged =
            $result['schedule_changed'];

        $message = $scheduleChanged
            ? 'Pengaturan shift berhasil disimpan. Berlaku mulai '
                .$version->effective_from->format('d-m-Y')
                .'.'
            : 'Master shift berhasil diperbarui. Tidak ada perubahan jadwal operasional.';

        if ($request->expectsJson()) {
            return response()->json([
                'message' => $message,

                'data' => $version,

                'schedule_changed' => $scheduleChanged,
            ], $scheduleChanged ? 201 : 200);
        }

        return redirect()
            ->route('admin.shifts.index')
            ->with('shift_success', $message);
    }

    public function destroyShift(
        Request $request,
        int $id
    ) {
        $this->service->deleteShift($id);

        return $this->deleted(
            $request,
            'Master shift berhasil dihapus.'
        );
    }

    public function destroyDraft(
        Request $request,
        int $id
    ) {
        $this->service->deleteDraft($id);

        return $this->deleted(
            $request,
            'Draft konfigurasi berhasil dihapus.'
        );
    }

    private function deleted(
        Request $request,
        string $message
    ) {
        if ($request->expectsJson()) {
            return response()->json([
                'message' => $message,
            ]);
        }

        return redirect()
            ->route('admin.shifts.index')
            ->with('shift_success', $message);
    }
}
