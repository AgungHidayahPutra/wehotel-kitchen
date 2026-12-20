<?php

use App\Http\Controllers\Kitchen\CaptainOrderController;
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
