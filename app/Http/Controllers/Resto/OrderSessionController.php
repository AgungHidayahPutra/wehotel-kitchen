<?php

namespace App\Http\Controllers\Resto;

use App\Http\Controllers\Controller;
use App\Services\Orders\HistoryDateRange;
use App\Services\Orders\OrderSessionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderSessionController extends Controller
{
    public function __construct(
        private readonly OrderSessionService $service
    ) {}

    public function index(
        Request $request
    ): JsonResponse {
        $validated = $request->validate([
            'location_id' => [
                'nullable',
                'integer',
                'min:1',
                'exists:order_locations,id',
            ],
        ]);

        return response()->json(
            $this->service->activeSessions(
                isset($validated['location_id'])
                    ? (int) $validated['location_id']
                    : null
            )
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Session History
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

            'status' => [
                'nullable',
                'string',
                'in:open,cancelled,closed',
            ],

            'location_id' => [
                'nullable',
                'integer',
                'min:1',
                'exists:order_locations,id',
            ],

            'opened_by_user_id' => [
                'nullable',
                'integer',
                'min:1',
                'exists:users,id',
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
        return response()->json(
            $this->service->detail($id)
        );
    }

    public function store(
        Request $request
    ): JsonResponse {
        $validated = $request->validate([
            'location_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'guest_name' => [
                'nullable',
                'string',
                'max:150',
            ],

            'request_key' => [
                'required',
                'uuid',
            ],
        ]);

        $result = $this->service->open(
            actor: $request->user(),

            locationId: (int) $validated['location_id'],

            guestName: $validated['guest_name'] ?? null,

            requestKey: $validated['request_key']
        );

        return response()->json([
            'message' => $result['replayed']
                ? 'Sesi pesanan sudah pernah dibuat.'
                : 'Sesi pesanan berhasil dibuat.',

            ...$result,
        ], $result['replayed'] ? 200 : 201);
    }

    public function transfer(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'location_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'expected_event_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'request_key' => [
                'required',
                'uuid',
            ],
        ]);

        $result = $this->service->transfer(
            actor: $request->user(),

            sessionId: $id,

            locationId: (int) $validated['location_id'],

            expectedEventId: (int) $validated['expected_event_id'],

            requestKey: $validated['request_key']
        );

        return response()->json([
            'message' => $result['replayed']
                ? 'Permintaan perpindahan sudah pernah diproses.'
                : 'Lokasi sesi berhasil dipindahkan.',

            ...$result,
        ]);
    }

    public function updateGuest(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'guest_name' => [
                'present',
                'nullable',
                'string',
                'max:150',
            ],

            'expected_event_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'request_key' => [
                'required',
                'uuid',
            ],
        ]);

        $result = $this->service
            ->updateGuestIdentity(
                actor: $request->user(),

                sessionId: $id,

                guestName: $validated['guest_name'],

                expectedEventId: (int) $validated['expected_event_id'],

                requestKey: $validated['request_key']
            );

        return response()->json([
            'message' => $result['replayed']
                ? 'Perubahan identitas sudah pernah diproses.'
                : 'Identitas tamu berhasil diperbarui.',

            ...$result,
        ]);
    }

    /*
|--------------------------------------------------------------------------
| Cancel Empty Session
|--------------------------------------------------------------------------
*/

    public function cancelEmpty(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'expected_event_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'request_key' => [
                'required',
                'uuid',
            ],
        ]);

        $result = $this->service
            ->cancelEmptySession(
                actor: $request->user(),

                sessionId: $id,

                expectedEventId: (int) $validated['expected_event_id'],

                requestKey: $validated['request_key']
            );

        return response()->json([
            'message' => $result['replayed']
                ? 'Pembatalan sesi sudah pernah diproses.'
                : 'Sesi kosong berhasil dibatalkan.',

            ...$result,
        ]);
    }

    public function locationOverview(): JsonResponse
    {
        return response()->json([
            'data' => $this->service->locationOverview(),
        ]);
    }

    /*
|--------------------------------------------------------------------------
| Close Order Session
|--------------------------------------------------------------------------
*/

    public function close(
        Request $request,
        int $id
    ): JsonResponse {
        $validated = $request->validate([
            'expected_event_id' => [
                'required',
                'integer',
                'min:1',
            ],

            'expected_orders_count' => [
                'required',
                'integer',
                'min:0',
            ],

            'request_key' => [
                'required',
                'uuid',
            ],
        ]);

        $result = $this->service->closeSession(
            actor: $request->user(),

            sessionId: $id,

            expectedEventId: (int) $validated['expected_event_id'],

            expectedOrdersCount: (int) $validated['expected_orders_count'],

            requestKey: $validated['request_key']
        );

        return response()->json([
            'message' => $result['replayed']
                ? 'Sesi pesanan sudah pernah ditutup.'
                : 'Sesi pesanan berhasil ditutup.',

            ...$result,
        ]);
    }
}
