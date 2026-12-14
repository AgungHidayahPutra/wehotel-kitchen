<?php

namespace App\Http\Controllers\Resto;

use App\Http\Controllers\Controller;
use App\Services\Orders\CaptainOrderService;
use App\Services\Orders\HistoryDateRange;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CaptainOrderController extends Controller
{
    public function __construct(
        private readonly CaptainOrderService $service
    ) {}

    public function store(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'request_key' => [
                'required',
                'uuid',
            ],

            'expected_event_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'notes' => [
                'nullable',
                'string',
                'max:500',
            ],

            'items' => [
                'required',
                'array',
                'list',
                'min:1',
                'max:100',
            ],

            'items.*' => [
                'required',
                'array:menu_item_id,quantity,notes',
            ],

            'items.*.menu_item_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'items.*.quantity' => [
                'required',
                'integer',
                'min:1',
                'max:99',
            ],

            'items.*.notes' => [
                'nullable',
                'string',
                'max:500',
            ],
        ]);

        $result = $this->service->submit(
            actor: $request->user(),

            sessionId: $id,

            data: $validated
        );

        return response()->json([
            'message' => $result['replayed']
                ? 'Captain Order sudah pernah dibuat.'
                : 'Captain Order berhasil dibuat.',

            ...$result,
        ], $result['replayed'] ? 200 : 201);
    }

    /*
    |--------------------------------------------------------------------------
    | Captain Order History
    |--------------------------------------------------------------------------
    */

    public function history(
        Request $request
    ): JsonResponse {
        $validated = $request->validate([
            ...HistoryDateRange::rules(),

            'q' => [
                'nullable',
                'string',
                'max:150',
            ],

            'session_id' => [
                'nullable',
                'integer',
                'min:1',
                'exists:order_sessions,id',
            ],

            'location_id' => [
                'nullable',
                'integer',
                'min:1',
                'exists:order_locations,id',
            ],

            'created_by_user_id' => [
                'nullable',
                'integer',
                'min:1',
                'exists:users,id',
            ],

            'status' => [
                'nullable',
                'string',
                'in:submitted,cancelled',
            ],

            'page' => [
                'nullable',
                'integer',
                'min:1',
            ],
        ]);

        return response()->json(
            $this->service->history(
                $validated
            )
        );
    }

    public function show(
        int $id
    ): JsonResponse {
        return response()->json([
            'order' => $this->service->detail(
                $id
            ),
        ]);
    }
}
