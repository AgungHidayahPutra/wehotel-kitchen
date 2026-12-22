<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Services\Dashboard\KitchenDashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KitchenDashboardController extends Controller
{
    public function __construct(
        private readonly KitchenDashboardService $service
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Kitchen Dashboard Data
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
