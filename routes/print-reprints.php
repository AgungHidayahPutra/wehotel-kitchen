<?php

use App\Http\Controllers\Printing\PrintOrderController;
use App\Http\Controllers\Printing\PrintReprintController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Print Job Based Reprint (Compatibility)
|--------------------------------------------------------------------------
*/

Route::post(
    '/printing/{printJob}/reprint',
    PrintReprintController::class
)
    ->whereNumber('printJob')
    ->middleware('throttle:10,1')
    ->name('printing.reprint');

/*
|--------------------------------------------------------------------------
| Captain Order Based Reprint
|--------------------------------------------------------------------------
*/

Route::post(
    '/printing/orders/{captainOrder}/{destination}/reprint',
    [
        PrintReprintController::class,
        'forOrder',
    ]
)
    ->whereNumber('captainOrder')
    ->whereIn('destination', [
        'resto',
        'kitchen',
    ])
    ->middleware('throttle:10,1')
    ->name('printing.orders.reprint');

/*
|--------------------------------------------------------------------------
| Captain Order Printing Information
|--------------------------------------------------------------------------
*/

Route::get(
    '/printing/orders/{captainOrder}/{destination}',
    [
        PrintOrderController::class,
        'show',
    ]
)
    ->whereNumber('captainOrder')
    ->whereIn('destination', [
        'resto',
        'kitchen',
    ])
    ->name('printing.orders.show');
