<?php

namespace App\Services\Orders;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\KitchenFoodRelease;
use App\Models\User;
use App\Services\Rosters\KitchenRecordingContextService;
use App\Support\WorkspaceAccess;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KitchenFoodReleaseService
{
    public function __construct(
        private readonly KitchenRecordingContextService $contextService
    ) {}

    /*
    |--------------------------------------------------------------------------
    | Confirm Food Release
    |--------------------------------------------------------------------------
    */

    public function release(
        User $actor,
        int $orderId,
        int $itemId,
        array $data
    ): array {
        $user = $this->authorizeActor($actor);

        $quantity = (int) $data['quantity'];

        $requestKey = strtolower(
            $data['request_key']
        );

        if ($quantity < 1 || $quantity > 99) {
            throw ValidationException::withMessages([
                'quantity' => 'Quantity pengeluaran harus antara 1 dan 99.',
            ]);
        }

        /*
         * Bind request identity to the actor,
         * Captain Order, item, and quantity.
         */

        $requestHash = hash(
            'sha256',

            json_encode([
                'user_id' => (int) $user->id,

                'captain_order_id' => $orderId,

                'captain_order_item_id' => $itemId,

                'quantity' => $quantity,

            ], JSON_THROW_ON_ERROR)
        );

        $operation = fn () => $this->persistRelease(
            user: $user,

            orderId: $orderId,

            itemId: $itemId,

            quantity: $quantity,

            requestKey: $requestKey,

            requestHash: $requestHash
        );

        /*
         * Retry database deadlocks safely.
         *
         * The unique request key also protects against
         * duplicate requests from multiple devices.
         */

        try {

            return DB::transaction(
                $operation,
                3
            );

        } catch (
            UniqueConstraintViolationException $exception
        ) {
            /*
             * Resolve a concurrent duplicate request
             * using the same transaction logic.
             */

            if (! KitchenFoodRelease::query()
                ->where('request_key', $requestKey)
                ->exists()
            ) {
                throw $exception;
            }

            return DB::transaction(
                $operation,
                3
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Validate Recording Actor
    |--------------------------------------------------------------------------
    */

    private function authorizeActor(
        User $actor
    ): User {
        $user = User::query()
            ->with('employee')
            ->find($actor->getKey());

        if (
            ! $user
            || ! $user->is_active
            || $user->role !== WorkspaceAccess::KITCHEN
            || ! $user->employee
            || ! $user->employee->is_active
        ) {
            throw new AuthorizationException(
                'Pengeluaran makanan hanya dapat dicatat oleh petugas Kitchen aktif.'
            );
        }

        return $user;
    }

    /*
    |--------------------------------------------------------------------------
    | Persist Release Transaction
    |--------------------------------------------------------------------------
    */

    private function persistRelease(
        User $user,
        int $orderId,
        int $itemId,
        int $quantity,
        string $requestKey,
        string $requestHash
    ): array {
        /*
         * Lock the parent Captain Order.
         */

        $order = CaptainOrder::query()
            ->whereKey($orderId)
            ->lockForUpdate()
            ->firstOrFail();

        /*
         * The requested item must belong to the
         * specified CO and preparation station.
         */

        $item = CaptainOrderItem::query()
            ->whereKey($itemId)
            ->where(
                'captain_order_id',
                $order->id
            )
            ->where(
                'station_code',
                'KITCHEN'
            )
            ->lockForUpdate()
            ->firstOrFail();

        /*
         * Check whether this request has
         * already been successfully processed.
         */

        $existing = KitchenFoodRelease::query()
            ->where(
                'request_key',
                $requestKey
            )
            ->lockForUpdate()
            ->first();

        /*
         * Lock release history while calculating
         * the currently released quantity.
         */

        $releasedQuantity = (int)
            KitchenFoodRelease::query()
                ->where(
                    'captain_order_item_id',
                    $item->id
                )
                ->lockForUpdate()
                ->get(['quantity'])
                ->sum('quantity');

        /*
         * Idempotent replay.
         *
         * A successful request must not generate
         * another release, even after a shift change.
         */

        if ($existing) {

            if (! hash_equals(
                $existing->request_hash,
                $requestHash
            )) {
                abort(
                    409,
                    'Request key sudah digunakan untuk pengeluaran makanan yang berbeda.'
                );
            }

            return $this->result(
                release: $existing,

                item: $item,

                releasedQuantity: $releasedQuantity,

                replayed: true
            );
        }

        /*
         * Only submitted Captain Orders may
         * generate new food releases.
         */

        if (
            $order->status
            !== CaptainOrder::STATUS_SUBMITTED
        ) {
            abort(
                409,
                'Captain Order tidak dapat diproses.'
            );
        }

        /*
         * Cancelled and fully released items
         * cannot generate additional releases.
         */

        if (! in_array(
            $item->status,
            [
                CaptainOrderItem::STATUS_NEW,

                CaptainOrderItem::STATUS_PREPARING,

                CaptainOrderItem::STATUS_READY,
            ],
            true
        )) {
            abort(
                409,
                'Item makanan tidak dapat dikeluarkan kembali.'
            );
        }

        /*
         * Validate remaining ordered quantity.
         */

        $remainingQuantity =
            (int) $item->quantity
                - $releasedQuantity;

        if (
            $remainingQuantity <= 0
            || $quantity > $remainingQuantity
        ) {
            abort(
                409,
                'Quantity pengeluaran melebihi jumlah makanan yang belum keluar.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Resolve Actual Kitchen Recording Context
        |--------------------------------------------------------------------------
        */

        $releasedAt = now();

        $context = $this->contextService->resolve(
            actor: $user,

            recordedAt: $releasedAt
        );

        $reporting =
            $context['reporting_shift'];

        $recorder =
            $context['recorder'];

        /*
        |--------------------------------------------------------------------------
        | Create Immutable Release Record
        |--------------------------------------------------------------------------
        */

        $release = KitchenFoodRelease::create([
            'captain_order_id' => $order->id,

            'captain_order_item_id' => $item->id,

            'request_key' => $requestKey,

            'request_hash' => $requestHash,

            'co_number' => $order->co_number,

            'menu_item_id' => $item->menu_item_id,

            'menu_code' => $item->menu_code,

            'menu_name' => $item->menu_name,

            'quantity' => $quantity,

            'released_at' => $releasedAt,

            'operational_date' => $context['operational_date'],

            'shift_id' => $reporting['shift_id'],

            'shift_schedule_version_id' => $reporting['schedule_version_id'],

            'shift_schedule_window_id' => $reporting['schedule_window_id'],

            'shift_code' => $reporting['shift_code'],

            'shift_name' => $reporting['shift_name'],

            'recorded_by_user_id' => $recorder['user_id'],

            'recorded_by_employee_id' => $recorder['employee_id'],

            'context_snapshot' => $context,
        ]);

        /*
        |--------------------------------------------------------------------------
        | Update Item Production Status
        |--------------------------------------------------------------------------
        */

        $releasedQuantity += $quantity;

        /*
         * Keep the original preparation status
         * for partially released items.
         *
         * Mark the item as released only when
         * all ordered portions have been released.
         */

        if (
            $releasedQuantity
            === (int) $item->quantity
        ) {
            $item->update([
                'status' => CaptainOrderItem::STATUS_RELEASED,
            ]);
        }

        return $this->result(
            release: $release,

            item: $item,

            releasedQuantity: $releasedQuantity,

            replayed: false
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Serialize Release Result
    |--------------------------------------------------------------------------
    */

    private function result(
        KitchenFoodRelease $release,
        CaptainOrderItem $item,
        int $releasedQuantity,
        bool $replayed
    ): array {
        return [
            'replayed' => $replayed,

            'release' => $release->toArray(),

            'item' => [
                'id' => $item->id,

                'captain_order_id' => $item->captain_order_id,

                'quantity' => (int) $item->quantity,

                'released_quantity' => $releasedQuantity,

                'remaining_quantity' => max(
                    0,

                    (int) $item->quantity
                        - $releasedQuantity
                ),

                'status' => $item->status,
            ],
        ];
    }
}
