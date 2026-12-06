<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Rosters\KitchenRosterService;
use App\Services\Rosters\RosterCalendarService;
use Illuminate\Http\Request;

class KitchenRosterController extends Controller
{
    public function __construct(
        private readonly KitchenRosterService $service,

        private readonly RosterCalendarService $calendar
    ) {}

    public function data(Request $request)
    {
        $validated = $request->validate([
            'date' => [
                'nullable',
                'date_format:Y-m-d',
            ],
        ]);

        $date = $validated['date']
            ?? $this->calendar->currentDate();

        return response()->json(
            $this->service->data($date)
        );
    }

    public function update(Request $request)
    {
        $result = $this->service->save(
            $request,
            $request->user()
        );

        return response()->json([
            'message' => 'Jadwal petugas Kitchen berhasil disimpan.',

            'data' => $result,
        ]);
    }
}
