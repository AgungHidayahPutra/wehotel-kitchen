<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Services\Orders\KitchenProductionHistoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductionHistoryController extends Controller
{
    public function __construct(
        private readonly KitchenProductionHistoryService $service
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Production History List
    |--------------------------------------------------------------------------
    */

    public function index(
        Request $request
    ): JsonResponse {

        $validated = $request->validate([

            'date_from' => [
                'nullable',
                'required_with:date_to',
                'date_format:Y-m-d',
            ],

            'date_to' => [
                'nullable',
                'required_with:date_from',
                'date_format:Y-m-d',
                'after_or_equal:date_from',
            ],

            'q' => [
                'nullable',
                'string',
                'max:150',
            ],

            'production_status' => [
                'nullable',
                'in:pending,partial,completed,completed_with_cancellation,cancelled',
            ],

            'page' => [
                'nullable',
                'integer',
                'min:1',
            ],
        ]);

        return response()
            ->json(
                $this->service->index(
                    $validated
                )
            )
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Production History Detail
    |--------------------------------------------------------------------------
    */

    public function show(
        int $id
    ): JsonResponse {

        return response()
            ->json([

                'order' => $this->service->detail(
                    $id
                ),
            ])
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Production Release Timeline
    |--------------------------------------------------------------------------
    */

    public function releases(
        Request $request,
        int $id
    ): JsonResponse {

        $validated = $request->validate([

            'page' => [
                'nullable',
                'integer',
                'min:1',
            ],
        ]);

        return response()
            ->json(
                $this->service->releases(
                    $id,
                    (int) ($validated['page'] ?? 1)
                )
            )
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }
}
