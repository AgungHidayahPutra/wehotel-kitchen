<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Services\Orders\KitchenFoodReleaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FoodReleaseController extends Controller
{
    public function __construct(
        private readonly KitchenFoodReleaseService $service
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Confirm Food Release
    |--------------------------------------------------------------------------
    */

    public function __invoke(
        Request $request,
        int $id,
        int $item
    ): JsonResponse {
        $validated = $request->validate([
            'request_key' => [
                'required',
                'uuid',
            ],

            'quantity' => [
                'required',
                'integer',
                'min:1',
                'max:99',
            ],

            /*
             * Recording context must always
             * be determined by the server.
             */

            'operational_date' => ['prohibited'],

            'shift_id' => ['prohibited'],

            'recorded_at' => ['prohibited'],

            'released_at' => ['prohibited'],

            'recorded_by_user_id' => ['prohibited'],

            'recorded_by_employee_id' => ['prohibited'],

            'context_snapshot' => ['prohibited'],
        ]);

        $result = $this->service->release(
            actor: $request->user(),

            orderId: $id,

            itemId: $item,

            data: $validated
        );

        return response()
            ->json([
                'message' => $result['replayed']
                    ? 'Pengeluaran makanan sudah tercatat sebelumnya.'
                    : 'Pengeluaran makanan berhasil dicatat.',

                ...$result,

            ], $result['replayed'] ? 200 : 201)
            ->header(
                'Cache-Control',
                'private, no-store'
            );
    }
}
