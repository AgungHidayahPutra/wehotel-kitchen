<?php

use App\Http\Controllers\Kitchen\ProductionHistoryController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Kitchen Production History Page
|--------------------------------------------------------------------------
*/

Route::get('/production-history', function () {
    return Inertia::render(
        'Kitchen/ProductionHistory'
    );
})->name('production-history');

/*
|--------------------------------------------------------------------------
| Kitchen Production History Data
|--------------------------------------------------------------------------
*/

Route::prefix('production-orders')
    ->name('production-orders.')
    ->controller(
        ProductionHistoryController::class
    )
    ->group(function () {

        Route::get('/', 'index')
            ->name('index');

        Route::get('/{id}', 'show')
            ->whereNumber('id')
            ->name('show');

        Route::get('/{id}/releases', 'releases')
            ->whereNumber('id')
            ->name('releases');
    });
