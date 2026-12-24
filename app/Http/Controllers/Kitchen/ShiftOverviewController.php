<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Services\Rosters\KitchenShiftOverviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShiftOverviewController extends Controller
{
    public function __construct(
        private readonly KitchenShiftOverviewService $service
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Kitchen Shift Overview
    |--------------------------------------------------------------------------
    */

    public function __invoke(
        Request $request
    ): JsonResponse {

        return response()
            ->json(
                $this->service->overview(
                    $request->user()
                )
            )
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }
}
