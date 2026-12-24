<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Http\Requests\Kitchen\KitchenReportRequest;
use App\Services\Reports\KitchenReportExcelService;
use App\Services\Reports\KitchenReportService;
use Illuminate\Support\Facades\File;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class KitchenReportExportController extends Controller
{
    public function __construct(
        private readonly KitchenReportService $reportService,

        private readonly KitchenReportExcelService $excelService
    ) {}

    public function __invoke(
        KitchenReportRequest $request
    ): BinaryFileResponse {

        /*
        |--------------------------------------------------------------------------
        | 1. Generate Report with Applied Filters
        |--------------------------------------------------------------------------
        */

        $filters = $request->filters();

        $report = $this->reportService->generate(
            $filters
        );

        /*
        |--------------------------------------------------------------------------
        | 2. Prepare Private Temporary File
        |--------------------------------------------------------------------------
        */

        $directory = storage_path(
            'app/private/kitchen-reports'
        );

        File::ensureDirectoryExists(
            $directory,
            0700
        );

        $path = tempnam(
            $directory,
            'report-'
        );

        if ($path === false) {

            throw new RuntimeException(
                'Tidak dapat membuat file laporan sementara.'
            );
        }

        try {

            /*
            |--------------------------------------------------------------------------
            | 3. Generate XLSX File
            |--------------------------------------------------------------------------
            */

            $spreadsheet = $this->excelService->build(
                $report
            );

            try {

                $writer = new Xlsx(
                    $spreadsheet
                );

                $writer->save($path);

            } finally {

                $spreadsheet->disconnectWorksheets();
            }

            clearstatcache(
                true,
                $path
            );

            /*
            |--------------------------------------------------------------------------
            | 4. Download File
            |--------------------------------------------------------------------------
            */

            $filename = sprintf(
                'laporan-kitchen-%s_%s.xlsx',

                $filters['date_from'],

                $filters['date_to']
            );

            return response()
                ->download(
                    $path,
                    $filename,
                    [
                        'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',

                        'Cache-Control' => 'private, no-store',
                    ]
                )
                ->deleteFileAfterSend(true);

        } catch (Throwable $exception) {

            if (is_file($path)) {

                File::delete($path);
            }

            throw $exception;
        }
    }
}
