<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Http\Requests\Kitchen\KitchenReportRequest;
use App\Services\Reports\KitchenReportService;
use Illuminate\Http\JsonResponse;

class KitchenReportController extends Controller
{
    public function __construct(
        private readonly KitchenReportService $service
    ) {}

    public function index(
        KitchenReportRequest $request
    ): JsonResponse {

        return response()
            ->json(
                $this->service->generate(
                    $request->filters()
                )
            )
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }
}
