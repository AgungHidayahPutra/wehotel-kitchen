<?php

namespace App\Services\Printing;

use App\Models\PrintJob;
use Carbon\CarbonImmutable;
use InvalidArgumentException;

class ReceiptTextRenderer
{
    /*
    |--------------------------------------------------------------------------
    | Render Receipt
    |--------------------------------------------------------------------------
    */

    public function render(
        array $payload,
        int $columns = 48,
        int $copyNumber = 1
    ): string {

        if (! in_array($columns, [32, 48], true)) {
            throw new InvalidArgumentException(
                'Lebar struk harus 32 atau 48 kolom.'
            );
        }

        if ($copyNumber < 1) {
            throw new InvalidArgumentException(
                'Nomor salinan tidak valid.'
            );
        }

        if (
            $payload['payload_version']
            !== ReceiptPayloadBuilder::PAYLOAD_VERSION
        ) {
            throw new InvalidArgumentException(
                'Versi payload struk tidak didukung.'
            );
        }

        $destination = match ($payload['destination']) {

            PrintJob::DESTINATION_RESTO => 'RESTO',

            PrintJob::DESTINATION_KITCHEN => 'KITCHEN',

            default => throw new InvalidArgumentException(
                'Tujuan cetak tidak valid.'
            ),
        };

        $separator = str_repeat(
            '-',
            $columns
        );

        $lines = [];

        /*
        |--------------------------------------------------------------------------
        | Receipt Header
        |--------------------------------------------------------------------------
        */

        $lines[] = $this->center(
            $this->clean($payload['hotel_name']),
            $columns
        );

        $lines[] = $this->center(
            'CAPTAIN ORDER',
            $columns
        );

        $lines[] = $this->center(
            $destination,
            $columns
        );

        /*
         * Manual reprint marker.
         */

        if ($copyNumber > 1) {

            $lines[] = $this->center(
                '*** REPRINT ***',
                $columns
            );

            $lines[] = $this->center(
                'COPY #'.$copyNumber,
                $columns
            );
        }

        $lines[] = $separator;

        /*
        |--------------------------------------------------------------------------
        | Captain Order Information
        |--------------------------------------------------------------------------
        */

        $orderedAt = CarbonImmutable::parse(
            $payload['ordered_at']
        )->setTimezone(
            'Asia/Jakarta'
        )->format(
            'd/m/Y H:i'
        );

        $guestName = $this->clean(
            $payload['guest_name'] ?? null
        );

        if ($guestName === '') {
            $guestName = 'Tamu tanpa nama';
        }

        $this->append(
            $lines,
            'CO: '.$payload['co_number'],
            $columns
        );

        $this->append(
            $lines,
            'Sesi: '.$payload['session_number'],
            $columns
        );

        $this->append(
            $lines,
            'Waktu: '.$orderedAt.' WIB',
            $columns
        );

        $this->append(
            $lines,
            'Lokasi: '
                .$payload['location_code']
                .' - '
                .$payload['location_name'],
            $columns
        );

        $this->append(
            $lines,
            'Tamu: '.$guestName,
            $columns
        );

        $this->append(
            $lines,
            'Staff: '.$payload['writer_name'],
            $columns
        );

        $lines[] = $separator;

        /*
        |--------------------------------------------------------------------------
        | Receipt Items
        |--------------------------------------------------------------------------
        */

        foreach ($payload['items'] as $item) {

            $this->append(
                $lines,
                $item['quantity']
                    .' x '
                    .$item['menu_name'],
                $columns
            );

            $notes = $this->clean(
                $item['notes'] ?? null
            );

            if ($notes !== '') {

                $this->append(
                    $lines,
                    '* '.$notes,
                    $columns
                );
            }

            $lines[] = '';
        }

        /*
        |--------------------------------------------------------------------------
        | Order Notes
        |--------------------------------------------------------------------------
        */

        $orderNotes = $this->clean(
            $payload['notes'] ?? null
        );

        if ($orderNotes !== '') {

            $lines[] = $separator;

            $lines[] = 'CATATAN PESANAN';

            $this->append(
                $lines,
                $orderNotes,
                $columns
            );
        }

        /*
        |--------------------------------------------------------------------------
        | Receipt Footer
        |--------------------------------------------------------------------------
        */

        $lines[] = $separator;

        $this->append(
            $lines,
            'TOTAL QTY: '
                .$payload['total_quantity'],
            $columns
        );

        $lines[] = $separator;

        $lines[] = $this->center(
            $destination.' COPY',
            $columns
        );

        $lines[] = $this->center(
            'Bukan bukti pembayaran',
            $columns
        );

        $lines[] = '';

        return implode(
            PHP_EOL,
            $lines
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Text Sanitization
    |--------------------------------------------------------------------------
    */

    private function clean(
        ?string $value
    ): string {

        /*
         * Remove control characters and normalize
         * whitespace before text rendering.
         */

        return trim(
            preg_replace(
                '/[\p{Cc}\p{Cf}\s]+/u',
                ' ',
                $value ?? ''
            ) ?? ''
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Center Text
    |--------------------------------------------------------------------------
    */

    private function center(
        string $value,
        int $columns
    ): string {

        $value = mb_strimwidth(
            $value,
            0,
            $columns,
            '',
            'UTF-8'
        );

        $width = mb_strwidth(
            $value,
            'UTF-8'
        );

        $padding = max(
            0,
            intdiv(
                $columns - $width,
                2
            )
        );

        return str_repeat(
            ' ',
            $padding
        ).$value;
    }

    /*
    |--------------------------------------------------------------------------
    | Append Wrapped Text
    |--------------------------------------------------------------------------
    */

    private function append(
        array &$lines,
        string $value,
        int $columns
    ): void {

        $value = $this->clean($value);

        while (
            mb_strwidth($value, 'UTF-8')
            > $columns
        ) {

            $part = mb_strimwidth(
                $value,
                0,
                $columns,
                '',
                'UTF-8'
            );

            /*
             * Prefer wrapping at a word boundary.
             */

            $space = mb_strrpos(
                $part,
                ' ',
                0,
                'UTF-8'
            );

            if ($space !== false && $space > 0) {

                $part = mb_substr(
                    $part,
                    0,
                    $space,
                    'UTF-8'
                );
            }

            $lines[] = $part;

            $value = ltrim(
                mb_substr(
                    $value,
                    mb_strlen($part, 'UTF-8'),
                    null,
                    'UTF-8'
                )
            );
        }

        $lines[] = $value;
    }
}
