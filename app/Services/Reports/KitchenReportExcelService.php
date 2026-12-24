<?php

namespace App\Services\Reports;

use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\PageSetup;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class KitchenReportExcelService
{
    private const HEADER_ROW = 5;

    private const FIRST_DATA_ROW = 6;

    /*
    |--------------------------------------------------------------------------
    | Build Excel Workbook
    |--------------------------------------------------------------------------
    */

    public function build(array $report): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;

        $spreadsheet->getProperties()
            ->setCreator('WE HOTEL')
            ->setTitle('Laporan Pengeluaran Kitchen');

        $spreadsheet->getDefaultStyle()
            ->getFont()
            ->setName('Calibri')
            ->setSize(11);

        $sheet = $spreadsheet->getActiveSheet();

        $sheet->setTitle('Laporan Kitchen');

        $sheet->setShowGridlines(false);

        /*
        |--------------------------------------------------------------------------
        | 1. Configure Report Columns
        |--------------------------------------------------------------------------
        */

        $widths = [

            'A' => 17,

            'B' => 27,

            'C' => 38,

            'D' => 10,

            'E' => 38,
        ];

        foreach ($widths as $column => $width) {

            $sheet->getColumnDimension($column)
                ->setWidth($width);
        }

        /*
        |--------------------------------------------------------------------------
        | 2. Report Header
        |--------------------------------------------------------------------------
        */

        $this->writeHeader(
            $sheet,
            $report
        );

        /*
        |--------------------------------------------------------------------------
        | 3. Group Entries by Operational Date
        |--------------------------------------------------------------------------
        */

        $dates = [];

        foreach ($report['groups'] as $group) {

            if (empty($group['rows'])) {
                continue;
            }

            $dates[$group['operational_date']][] =
                $group;
        }

        $row = self::FIRST_DATA_ROW;

        /*
        |--------------------------------------------------------------------------
        | 4. Write Historical Report Rows
        |--------------------------------------------------------------------------
        */

        foreach ($dates as $date => $groups) {

            $dateStart = $row;

            foreach ($groups as $group) {

                $groupStart = $row;

                foreach ($group['rows'] as $item) {

                    $this->writeText(
                        $sheet,
                        'B'.$row,
                        $item['co_number']
                    );

                    $this->writeText(
                        $sheet,
                        'C'.$row,
                        $item['menu_name']
                    );

                    $sheet->setCellValueExplicit(
                        'D'.$row,
                        (int) $item['quantity'],
                        DataType::TYPE_NUMERIC
                    );

                    /*
                     * Keep wrapped food names readable.
                     */

                    $menuLines = max(
                        1,
                        (int) ceil(
                            mb_strlen($item['menu_name'])
                            / 35
                        )
                    );

                    $sheet->getRowDimension($row)
                        ->setRowHeight(
                            min(
                                400,
                                max(30, $menuLines * 15 + 8)
                            )
                        );

                    $row++;
                }

                /*
                |--------------------------------------------------------------------------
                | Merge Shift and Employee Cells
                |--------------------------------------------------------------------------
                */

                $groupEnd = $row - 1;

                if ($groupEnd > $groupStart) {

                    $sheet->mergeCells(
                        "E{$groupStart}:E{$groupEnd}"
                    );
                }

                $shiftText = $this->shiftText(
                    $group
                );

                $this->writeText(
                    $sheet,
                    'E'.$groupStart,
                    $shiftText
                );

                /*
                 * Provide enough height for wrapped
                 * scheduled employee names.
                 */

                $shiftLines = 0;

                foreach (
                    explode("\n", $shiftText) as $line
                ) {
                    $shiftLines += max(
                        1,
                        (int) ceil(
                            mb_strlen($line) / 35
                        )
                    );
                }

                $groupRowCount =
                    $groupEnd - $groupStart + 1;

                $requiredHeight = min(
                    400,
                    max(
                        30,
                        (int) ceil(
                            ($shiftLines * 15 + 10)
                            / $groupRowCount
                        )
                    )
                );

                for (
                    $index = $groupStart;
                    $index <= $groupEnd;
                    $index++
                ) {

                    $dimension = $sheet
                        ->getRowDimension($index);

                    $dimension->setRowHeight(
                        max(
                            $dimension->getRowHeight(),
                            $requiredHeight
                        )
                    );
                }
            }

            /*
            |--------------------------------------------------------------------------
            | Merge Operational Date Cells
            |--------------------------------------------------------------------------
            */

            $dateEnd = $row - 1;

            if ($dateEnd > $dateStart) {

                $sheet->mergeCells(
                    "A{$dateStart}:A{$dateEnd}"
                );
            }

            [$year, $month, $day] = array_map(
                'intval',
                explode('-', $date)
            );

            /*
             * Store an actual Excel date instead
             * of a formatted text string.
             */

            $sheet->setCellValueExplicit(
                'A'.$dateStart,
                Date::formattedPHPToExcel(
                    $year,
                    $month,
                    $day
                ),
                DataType::TYPE_NUMERIC
            );
        }

        /*
        |--------------------------------------------------------------------------
        | 5. Empty Report
        |--------------------------------------------------------------------------
        */

        $hasRows =
            $row > self::FIRST_DATA_ROW;

        $lastDataRow = $row - 1;

        if (! $hasRows) {

            $sheet->mergeCells(
                "A{$row}:E{$row}"
            );

            $this->writeText(
                $sheet,
                'A'.$row,
                'Tidak ada pengeluaran pada periode dan filter yang dipilih.'
            );

            $sheet->getRowDimension($row)
                ->setRowHeight(35);

            $sheet->getStyle("A{$row}:E{$row}")
                ->getAlignment()
                ->setHorizontal(
                    Alignment::HORIZONTAL_CENTER
                );

            $row++;
        }

        /*
        |--------------------------------------------------------------------------
        | 6. Total Quantity
        |--------------------------------------------------------------------------
        */

        $totalRow = $row;

        $sheet->mergeCells(
            "A{$totalRow}:C{$totalRow}"
        );

        $this->writeText(
            $sheet,
            'A'.$totalRow,
            'TOTAL QUANTITY'
        );

        if ($hasRows) {

            $firstDataRow = self::FIRST_DATA_ROW;

            $sheet->setCellValueExplicit(
                'D'.$totalRow,
                "=SUM(D{$firstDataRow}:D{$lastDataRow})",
                DataType::TYPE_FORMULA
            );

        } else {

            $sheet->setCellValueExplicit(
                'D'.$totalRow,
                0,
                DataType::TYPE_NUMERIC
            );
        }

        /*
        |--------------------------------------------------------------------------
        | 7. Apply Formatting
        |--------------------------------------------------------------------------
        */

        $this->applyFormatting(
            $sheet,
            $lastDataRow,
            $totalRow,
            $hasRows
        );

        /*
        |--------------------------------------------------------------------------
        | 8. Print Configuration
        |--------------------------------------------------------------------------
        */

        $sheet->freezePane(
            'A'.self::FIRST_DATA_ROW
        );

        $sheet->getPageSetup()
            ->setOrientation(
                PageSetup::ORIENTATION_LANDSCAPE
            )
            ->setPaperSize(
                PageSetup::PAPERSIZE_A4
            )
            ->setFitToWidth(1)
            ->setFitToHeight(0)
            ->setHorizontalCentered(true)
            ->setRowsToRepeatAtTopByStartAndEnd(
                self::HEADER_ROW,
                self::HEADER_ROW
            )
            ->setPrintArea(
                "A1:E{$totalRow}"
            );

        $sheet->getPageMargins()
            ->setTop(0.4);

        $sheet->getPageMargins()
            ->setBottom(0.4);

        $sheet->getPageMargins()
            ->setLeft(0.3);

        $sheet->getPageMargins()
            ->setRight(0.3);

        return $spreadsheet;
    }

    /*
    |--------------------------------------------------------------------------
    | Report Heading
    |--------------------------------------------------------------------------
    */

    private function writeHeader(
        Worksheet $sheet,
        array $report
    ): void {

        $sheet->mergeCells('A1:E1');

        $sheet->mergeCells('A2:E2');

        $sheet->mergeCells('A3:E3');

        $sheet->mergeCells('A4:E4');

        $this->writeText(
            $sheet,
            'A1',
            'WE HOTEL'
        );

        $this->writeText(
            $sheet,
            'A2',
            'LAPORAN PENGELUARAN KITCHEN'
        );

        $from = $this->displayDate(
            $report['period']['date_from']
        );

        $to = $this->displayDate(
            $report['period']['date_to']
        );

        $period = $from === $to
            ? $from
            : "{$from} - {$to}";

        $this->writeText(
            $sheet,
            'A3',
            'Periode: '.$period
        );

        $summary = $report['summary'];

        $this->writeText(
            $sheet,
            'A4',
            sprintf(
                'CO: %d | Transaksi: %d | Baris Laporan: %d',
                $summary['order_count'],
                $summary['release_count'],
                $summary['row_count']
            )
        );

        $sheet->getStyle('A1:E4')
            ->getAlignment()
            ->setHorizontal(
                Alignment::HORIZONTAL_CENTER
            )
            ->setVertical(
                Alignment::VERTICAL_CENTER
            );

        $sheet->getStyle('A1:E1')
            ->getFont()
            ->setBold(true)
            ->setSize(12)
            ->getColor()
            ->setRGB('987B46');

        $sheet->getStyle('A2:E2')
            ->getFont()
            ->setBold(true)
            ->setSize(17)
            ->getColor()
            ->setRGB('192D3E');

        $sheet->getRowDimension(1)
            ->setRowHeight(25);

        $sheet->getRowDimension(2)
            ->setRowHeight(32);

        $sheet->getRowDimension(3)
            ->setRowHeight(23);

        $sheet->getRowDimension(4)
            ->setRowHeight(24);

        $headers = [

            'A' => 'Tanggal',

            'B' => 'No CO',

            'C' => 'Food',

            'D' => 'Qty',

            'E' => 'SHIFT',
        ];

        foreach ($headers as $column => $label) {

            $this->writeText(
                $sheet,
                $column.self::HEADER_ROW,
                $label
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Historical Shift and Employee Names
    |--------------------------------------------------------------------------
    */

    private function shiftText(
        array $group
    ): string {

        $shiftName =
            $group['shift_name'];

        $employees = array_column(
            $group['scheduled_employees'],
            'employee_name'
        );

        if (! empty($employees)) {

            return $shiftName
                ."\n"
                .implode(', ', $employees);
        }

        $message = match (
            $group['roster_status']
        ) {

            'ready' => 'Belum ada petugas terjadwal',

            'missing' => 'Roster belum tersedia',

            'requires_review' => 'Roster perlu ditinjau',

            default => 'Informasi roster tidak tersedia',
        };

        return $shiftName."\n".$message;
    }

    /*
    |--------------------------------------------------------------------------
    | Workbook Styling
    |--------------------------------------------------------------------------
    */

    private function applyFormatting(
        Worksheet $sheet,
        int $lastDataRow,
        int $totalRow,
        bool $hasRows
    ): void {

        $headerRow = self::HEADER_ROW;

        $firstDataRow = self::FIRST_DATA_ROW;

        $sheet->getStyle(
            "A{$headerRow}:E{$totalRow}"
        )->applyFromArray([

            'alignment' => [

                'vertical' => Alignment::VERTICAL_CENTER,

                'wrapText' => true,
            ],

            'borders' => [

                'allBorders' => [

                    'borderStyle' => Border::BORDER_THIN,

                    'color' => [
                        'rgb' => 'D9DEE3',
                    ],
                ],
            ],
        ]);

        /*
         * Gold table heading.
         */

        $sheet->getStyle(
            "A{$headerRow}:E{$headerRow}"
        )->applyFromArray([

            'font' => [

                'bold' => true,

                'color' => [
                    'rgb' => '192D3E',
                ],
            ],

            'fill' => [

                'fillType' => Fill::FILL_SOLID,

                'startColor' => [
                    'rgb' => 'D4B77F',
                ],
            ],

            'alignment' => [

                'horizontal' => Alignment::HORIZONTAL_CENTER,
            ],
        ]);

        $sheet->getRowDimension($headerRow)
            ->setRowHeight(28);

        if ($hasRows) {

            /*
             * Date formatting.
             */

            $sheet->getStyle(
                "A{$firstDataRow}:A{$lastDataRow}"
            )
                ->getNumberFormat()
                ->setFormatCode('dd/mm/yyyy');

            $sheet->getStyle(
                "A{$firstDataRow}:A{$lastDataRow}"
            )
                ->getFill()
                ->setFillType(Fill::FILL_SOLID)
                ->getStartColor()
                ->setRGB('F3F5F7');

            /*
             * Date, quantity and shift alignment.
             */

            foreach (['A', 'D', 'E'] as $column) {

                $sheet->getStyle(
                    "{$column}{$firstDataRow}:{$column}{$lastDataRow}"
                )
                    ->getAlignment()
                    ->setHorizontal(
                        Alignment::HORIZONTAL_CENTER
                    );
            }

            $sheet->getStyle(
                "E{$firstDataRow}:E{$lastDataRow}"
            )
                ->getFill()
                ->setFillType(Fill::FILL_SOLID)
                ->getStartColor()
                ->setRGB('FAFBFC');

            $sheet->getStyle(
                "D{$firstDataRow}:D{$lastDataRow}"
            )
                ->getNumberFormat()
                ->setFormatCode('#,##0');

            $sheet->getStyle(
                "D{$firstDataRow}:D{$lastDataRow}"
            )
                ->getFont()
                ->setBold(true)
                ->getColor()
                ->setRGB('327954');
        }

        /*
         * Navy total row.
         */

        $sheet->getStyle(
            "A{$totalRow}:E{$totalRow}"
        )->applyFromArray([

            'font' => [

                'bold' => true,

                'color' => [
                    'rgb' => 'FFFFFF',
                ],
            ],

            'fill' => [

                'fillType' => Fill::FILL_SOLID,

                'startColor' => [
                    'rgb' => '192D3E',
                ],
            ],
        ]);

        $sheet->getStyle(
            'D'.$totalRow
        )
            ->getNumberFormat()
            ->setFormatCode('#,##0');

        $sheet->getStyle(
            'D'.$totalRow
        )
            ->getAlignment()
            ->setHorizontal(
                Alignment::HORIZONTAL_CENTER
            );

        $sheet->getRowDimension($totalRow)
            ->setRowHeight(30);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    private function writeText(
        Worksheet $sheet,
        string $cell,
        string $value
    ): void {

        $sheet->setCellValueExplicit(
            $cell,
            $value,
            DataType::TYPE_STRING
        );
    }

    private function displayDate(
        string $date
    ): string {

        [$year, $month, $day] =
            explode('-', $date);

        return "{$day}/{$month}/{$year}";
    }
}
