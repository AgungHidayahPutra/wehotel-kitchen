<?php

use App\Http\Controllers\Admin\PrintManagementController;
use App\Http\Controllers\Admin\PrintRecoveryController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Print Management Dashboard
|--------------------------------------------------------------------------
*/

Route::get('/printing', function () {

    return Inertia::render(
        'Admin/Printing/Index'
    );

})->name('printing.index');

/*
|--------------------------------------------------------------------------
| Print Management Data
|--------------------------------------------------------------------------
*/

Route::get(
    '/printing/data',
    [PrintManagementController::class, 'data']
)->name('printing.data');

/*
|--------------------------------------------------------------------------
| Print Job Detail
|--------------------------------------------------------------------------
*/

Route::get(
    '/printing/{printJob}',
    [PrintManagementController::class, 'show']
)
    ->whereNumber('printJob')
    ->name('printing.show');

/*
|--------------------------------------------------------------------------
| Manual Print Recovery
|--------------------------------------------------------------------------
*/

Route::post(
    '/printing/{printJob}/recovery',
    PrintRecoveryController::class
)
    ->whereNumber('printJob')
    ->middleware('throttle:10,1')
    ->name('printing.recovery');
