<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Services\Orders\KitchenCaptainOrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CaptainOrderController extends Controller
{
    public function __construct(
        private readonly KitchenCaptainOrderService $service
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Kitchen Captain Order List
    |--------------------------------------------------------------------------
    */

    public function index(
        Request $request
    ): JsonResponse {

        $validated = $request->validate([

            'q' => [
                'nullable',
                'string',
                'max:150',
            ],

            'date' => [
                'nullable',
                'date_format:Y-m-d',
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
    | Kitchen Captain Order Detail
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
}
