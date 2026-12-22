<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Services\Orders\KitchenFoodReleaseFilterService;
use App\Services\Orders\KitchenFoodReleaseQueryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FoodReleaseQueryController extends Controller
{
    public function __construct(
        private readonly KitchenFoodReleaseQueryService $service,
        private readonly KitchenFoodReleaseFilterService $filterService
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Kitchen Food Release List
    |--------------------------------------------------------------------------
    */

    public function index(
        Request $request
    ): JsonResponse {

        $validated = $request->validate([

            ...$this->dateRules(),

            'q' => [
                'nullable',
                'string',
                'max:150',
            ],

            'shift_id' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'menu_item_id' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'recorded_by_employee_id' => [
                'nullable',
                'integer',
                'min:1',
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
    | Kitchen Food Release Filter Options
    |--------------------------------------------------------------------------
    */

    public function options(
        Request $request
    ): JsonResponse {

        $validated = $request->validate(
            $this->dateRules()
        );

        return response()
            ->json([

                'options' => $this->filterService
                    ->options($validated),

            ])
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }

    /*
    |--------------------------------------------------------------------------
    | Shared Operational Date Validation
    |--------------------------------------------------------------------------
    */

    private function dateRules(): array
    {
        return [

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
        ];
    }
}
