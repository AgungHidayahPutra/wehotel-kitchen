<?php

namespace App\Http\Controllers\Resto;

use App\Http\Controllers\Controller;
use App\Models\OrderLocation;
use App\Services\Orders\HistoryStaffOptions;
use Inertia\Inertia;

class WorkspaceController extends Controller
{
    public function home()
    {
        return $this->render('home');
    }

    public function orders()
    {
        return $this->render('orders');
    }

    public function history()
    {
        return $this->render('history');
    }

    public function profile()
    {
        return $this->render('profile');
    }

    private function render(string $section)
    {
        $locations = [];

        $historyStaff = [
            'session_openers' => [],
            'co_writers' => [],
        ];

        /*
        |--------------------------------------------------------------------------
        | Active Locations
        |--------------------------------------------------------------------------
        */

        if (in_array($section, ['home', 'orders'], true)) {
            $locations = OrderLocation::query()
                ->where('is_active', true)
                ->whereHas('category', function ($query) {
                    $query->where('is_active', true);
                })
                ->with('category:id,code,name')
                ->orderBy('code')
                ->get([
                    'id',
                    'location_category_id',
                    'code',
                    'name',
                ]);
        }

        /*
        |--------------------------------------------------------------------------
        | History Locations & Staff
        |--------------------------------------------------------------------------
        */

        elseif ($section === 'history') {
            $locations = OrderLocation::query()
                ->with('category:id,code,name')
                ->orderBy('code')
                ->get([
                    'id',
                    'location_category_id',
                    'code',
                    'name',
                    'is_active',
                ]);

            $historyStaff = app(
                HistoryStaffOptions::class
            )->options();
        }

        /*
        |--------------------------------------------------------------------------
        | Render Workspace
        |--------------------------------------------------------------------------
        */

        return Inertia::render('Resto/Workspace', [
            'section' => $section,

            'locations' => $locations,

            'historyStaff' => $historyStaff,
        ]);
    }
}
