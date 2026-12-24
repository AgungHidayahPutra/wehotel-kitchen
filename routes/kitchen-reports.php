<?php

use App\Http\Controllers\Kitchen\KitchenReportController;
use App\Http\Controllers\Kitchen\KitchenReportExportController;
use App\Services\Shifts\ReportingShiftResolver;
use App\Services\Shifts\ShiftClock;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Kitchen Report Data
|--------------------------------------------------------------------------
*/

Route::get(
    '/reports/data',
    [KitchenReportController::class, 'index']
)->name('reports.data');

/*
|--------------------------------------------------------------------------
| Kitchen Report Excel Export
|--------------------------------------------------------------------------
*/

Route::get(
    '/reports/export',
    KitchenReportExportController::class
)->name('reports.export');

/*
|--------------------------------------------------------------------------
| Kitchen Report Page
|--------------------------------------------------------------------------
*/

Route::get('/reports', function (
    ReportingShiftResolver $resolver
) {

    $now = now();

    $reporting = $resolver->resolve($now);

    $initialDate = $reporting['operational_date']
        ?? ShiftClock::local($now)->format('Y-m-d');

    return Inertia::render(
        'Kitchen/Reports',
        [
            'initialDate' => $initialDate,

            'initialDateSource' => $reporting
                ? 'operational'
                : 'calendar',
        ]
    );

})->name('reports');
