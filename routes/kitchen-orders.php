<?php

use App\Http\Controllers\Kitchen\CaptainOrderController;
use App\Http\Controllers\Kitchen\FoodReleaseController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Kitchen Captain Orders
|--------------------------------------------------------------------------
*/

Route::get(
    '/captain-orders',
    [CaptainOrderController::class, 'index']
)->name('captain-orders.index');

Route::get(
    '/captain-orders/{id}',
    [CaptainOrderController::class, 'show']
)
    ->whereNumber('id')
    ->name('captain-orders.show');

/*
|--------------------------------------------------------------------------
| Kitchen Food Release
|--------------------------------------------------------------------------
*/

Route::post(
    '/captain-orders/{id}/items/{item}/release',
    FoodReleaseController::class
)
    ->whereNumber('id')
    ->whereNumber('item')
    ->name('captain-orders.items.release');
