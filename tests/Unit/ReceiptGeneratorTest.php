<?php

namespace Tests\Unit;

use App\Services\Printing\ReceiptPayloadBuilder;
use App\Services\Printing\ReceiptTextRenderer;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class ReceiptGeneratorTest extends TestCase
{
    /*
    |--------------------------------------------------------------------------
    | Test Helpers
    |--------------------------------------------------------------------------
    */

    private function item(
        int $id,
        string $name,
        string $station,
        int $quantity,
        ?string $notes = null
    ): array {

        return [

            'id' => $id,

            'line_number' => $id,

            'menu_item_id' => $id,

            'menu_code' => 'MENU-'.$id,

            'menu_name' => $name,

            'item_type' => $station === 'KITCHEN'
                    ? 'food'
                    : 'beverage',

            'station_code' => $station,

            'station_name' => $station,

            'quantity' => $quantity,

            'notes' => $notes,

            'status' => 'new',
        ];
    }

    private function order(
        array $items
    ): array {

        return [

            'id' => 1,

            'order_session_id' => 41,

            'co_number' => 'CO-20261214-0001',

            'co_date' => '2026-12-14',

            'status' => 'submitted',

            'location_code' => 'R6',

            'location_name' => 'Room 6',

            'guest_name' => 'Pak Budi',

            'writer_name' => 'Rudi',

            'writer_username' => 'resto_rudi',

            'ordered_at' => '2026-12-14T19:30:00+07:00',

            'notes' => null,

            'items' => $items,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Test 1 — Mixed Captain Order
    |--------------------------------------------------------------------------
    */

    public function test_mixed_order_creates_resto_and_kitchen_payloads(): void
    {
        $builder = new ReceiptPayloadBuilder;

        $payloads = $builder->build(
            $this->order([
                $this->item(
                    1,
                    'Nasi Goreng',
                    'KITCHEN',
                    2,
                    'Tidak pedas'
                ),

                $this->item(
                    2,
                    'Es Teh',
                    'RESTO',
                    3
                ),
            ])
        );

        $this->assertCount(2, $payloads);

        $this->assertSame(
            5,
            $payloads['resto']['total_quantity']
        );

        $this->assertSame(
            2,
            $payloads['kitchen']['total_quantity']
        );

        $this->assertCount(
            2,
            $payloads['resto']['items']
        );

        $this->assertCount(
            1,
            $payloads['kitchen']['items']
        );

        $this->assertSame(
            'Tidak pedas',
            $payloads['kitchen']['items'][0]['notes']
        );

        $this->assertSame(
            $payloads['resto']['co_number'],
            $payloads['kitchen']['co_number']
        );

        $this->assertSame(
            'R6',
            $payloads['kitchen']['location_code']
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 2 — Beverage Only
    |--------------------------------------------------------------------------
    */

    public function test_resto_only_order_does_not_create_kitchen_payload(): void
    {
        $builder = new ReceiptPayloadBuilder;

        $payloads = $builder->build(
            $this->order([
                $this->item(
                    1,
                    'Es Teh',
                    'RESTO',
                    3
                ),
            ])
        );

        $this->assertCount(
            1,
            $payloads
        );

        $this->assertArrayHasKey(
            'resto',
            $payloads
        );

        $this->assertArrayNotHasKey(
            'kitchen',
            $payloads
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 3 — Kitchen Only
    |--------------------------------------------------------------------------
    */

    public function test_kitchen_only_order_creates_both_payloads(): void
    {
        $builder = new ReceiptPayloadBuilder;

        $payloads = $builder->build(
            $this->order([
                $this->item(
                    1,
                    'Ayam Geprek',
                    'KITCHEN',
                    4
                ),
            ])
        );

        $this->assertCount(
            2,
            $payloads
        );

        $this->assertSame(
            4,
            $payloads['resto']['total_quantity']
        );

        $this->assertSame(
            4,
            $payloads['kitchen']['total_quantity']
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 4 — Text Renderer and Reprint
    |--------------------------------------------------------------------------
    */

    public function test_renderer_preserves_order_information_and_marks_reprint(): void
    {
        $builder = new ReceiptPayloadBuilder;

        $renderer = new ReceiptTextRenderer;

        $payloads = $builder->build(
            $this->order([
                $this->item(
                    1,
                    'Nasi Goreng',
                    'KITCHEN',
                    2,
                    'Tidak pedas'
                ),

                $this->item(
                    2,
                    'Es Teh',
                    'RESTO',
                    3
                ),
            ])
        );

        $original = $renderer->render(
            $payloads['kitchen']
        );

        $reprint = $renderer->render(
            $payloads['kitchen'],
            48,
            2
        );

        $this->assertStringContainsString(
            'CO-20261214-0001',
            $original
        );

        $this->assertStringContainsString(
            'SES-000041',
            $original
        );

        $this->assertStringContainsString(
            '14/12/2026 19:30 WIB',
            $original
        );

        $this->assertStringContainsString(
            'Tidak pedas',
            $original
        );

        $this->assertStringNotContainsString(
            'Es Teh',
            $original
        );

        $this->assertStringNotContainsString(
            'REPRINT',
            $original
        );

        $this->assertStringContainsString(
            '*** REPRINT ***',
            $reprint
        );

        $this->assertStringContainsString(
            'COPY #2',
            $reprint
        );

        $this->assertStringContainsString(
            'TOTAL QTY: 2',
            $reprint
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Test 5 — Text Wrapping and Control Characters
    |--------------------------------------------------------------------------
    */

    public function test_renderer_wraps_long_text_and_removes_control_characters(): void
    {
        $builder = new ReceiptPayloadBuilder;

        $renderer = new ReceiptTextRenderer;

        $order = $this->order([
            $this->item(
                1,
                'Nasi Goreng Spesial Ayam Seafood dengan Tambahan Telur',
                'KITCHEN',
                2,
                "Tidak pedas\x1B\x00"
            ),
        ]);

        $order['guest_name'] = null;

        $payload = $builder->build(
            $order
        )['resto'];

        foreach ([32, 48] as $columns) {

            $text = $renderer->render(
                $payload,
                $columns
            );

            $this->assertStringContainsString(
                'Tamu tanpa nama',
                $text
            );

            $this->assertStringNotContainsString(
                "\x1B",
                $text
            );

            $this->assertStringNotContainsString(
                "\x00",
                $text
            );

            foreach (
                explode(PHP_EOL, $text) as $line
            ) {

                $this->assertLessThanOrEqual(
                    $columns,
                    mb_strwidth(
                        $line,
                        'UTF-8'
                    )
                );
            }
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Test 6 — Unknown Preparation Station
    |--------------------------------------------------------------------------
    */

    public function test_unknown_station_is_rejected(): void
    {
        $builder = new ReceiptPayloadBuilder;

        $this->expectException(
            InvalidArgumentException::class
        );

        $builder->build(
            $this->order([
                $this->item(
                    1,
                    'Unknown Menu',
                    'UNKNOWN',
                    1
                ),
            ])
        );
    }
}
