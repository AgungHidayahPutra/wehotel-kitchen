<?php

namespace App\Services\Printing;

use App\Models\CaptainOrder;
use App\Models\CaptainOrderItem;
use App\Models\PrintJob;
use InvalidArgumentException;

class ReceiptPayloadBuilder
{
    public const PAYLOAD_VERSION = 1;

    /*
    |--------------------------------------------------------------------------
    | Build Original Receipt Payloads
    |--------------------------------------------------------------------------
    */

    public function build(array $order): array
    {
        if ($order['status'] !== CaptainOrder::STATUS_SUBMITTED) {
            throw new InvalidArgumentException(
                'Captain Order tidak berstatus submitted.'
            );
        }

        $restoItems = [];

        $kitchenItems = [];

        /*
         * Use historical Captain Order snapshots.
         * Do not query current menu master data.
         */

        foreach ($order['items'] as $item) {

            if (
                $item['status']
                === CaptainOrderItem::STATUS_CANCELLED
            ) {
                continue;
            }

            $quantity = (int) $item['quantity'];

            if ($quantity < 1) {
                throw new InvalidArgumentException(
                    'Quantity menu tidak valid.'
                );
            }

            $station = strtoupper(
                trim($item['station_code'])
            );

            if (! in_array(
                $station,
                ['KITCHEN', 'RESTO'],
                true
            )) {
                throw new InvalidArgumentException(
                    'Preparation station tidak dikenal.'
                );
            }

            $line = [

                'captain_order_item_id' => (int) $item['id'],

                'line_number' => (int) $item['line_number'],

                'menu_code' => $item['menu_code'],

                'menu_name' => $item['menu_name'],

                'item_type' => $item['item_type'],

                'station_code' => $station,

                'station_name' => $item['station_name'],

                'quantity' => $quantity,

                'notes' => $item['notes'] ?? null,
            ];

            /*
             * Resto receives all active items.
             */

            $restoItems[] = $line;

            /*
             * Kitchen receives kitchen items only.
             */

            if ($station === 'KITCHEN') {
                $kitchenItems[] = $line;
            }
        }

        if ($restoItems === []) {
            throw new InvalidArgumentException(
                'Tidak ada item yang dapat dicetak.'
            );
        }

        /*
         * Preserve original item order.
         */

        usort(
            $restoItems,
            fn (array $a, array $b) => $a['line_number'] <=> $b['line_number']
        );

        usort(
            $kitchenItems,
            fn (array $a, array $b) => $a['line_number'] <=> $b['line_number']
        );

        /*
         * Shared historical receipt information.
         */

        $common = [

            'payload_version' => self::PAYLOAD_VERSION,

            'hotel_name' => 'WE HOTEL',

            'captain_order_id' => (int) $order['id'],

            'order_session_id' => (int) $order['order_session_id'],

            'session_number' => sprintf(
                'SES-%06d',
                $order['order_session_id']
            ),

            'co_number' => $order['co_number'],

            'co_date' => $order['co_date'],

            'ordered_at' => $order['ordered_at'],

            'location_code' => $order['location_code'],

            'location_name' => $order['location_name'],

            'guest_name' => $order['guest_name'] ?? null,

            'writer_name' => $order['writer_name'],

            'writer_username' => $order['writer_username'],

            'notes' => $order['notes'] ?? null,
        ];

        $payloads = [

            PrintJob::DESTINATION_RESTO => $this->makePayload(
                $common,
                PrintJob::DESTINATION_RESTO,
                $restoItems
            ),
        ];

        /*
         * Beverage-only orders must not create
         * empty kitchen receipts.
         */

        if ($kitchenItems !== []) {

            $payloads[
                PrintJob::DESTINATION_KITCHEN
            ] = $this->makePayload(
                $common,
                PrintJob::DESTINATION_KITCHEN,
                $kitchenItems
            );
        }

        return $payloads;
    }

    /*
    |--------------------------------------------------------------------------
    | Build Destination Receipt
    |--------------------------------------------------------------------------
    */

    private function makePayload(
        array $common,
        string $destination,
        array $items
    ): array {

        return [

            ...$common,

            'destination' => $destination,

            'items_count' => count($items),

            'total_quantity' => array_sum(
                array_column(
                    $items,
                    'quantity'
                )
            ),

            'items' => array_values($items),
        ];
    }
}
