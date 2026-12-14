<?php

use App\Http\Controllers\Resto\CaptainOrderController;
use App\Http\Controllers\Resto\OrderMenuController;
use App\Http\Controllers\Resto\OrderSessionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Location Overview
|--------------------------------------------------------------------------
*/

Route::get(
    '/order-locations/overview',
    [OrderSessionController::class, 'locationOverview']
)->name('order-locations.overview');

/*
|--------------------------------------------------------------------------
| Order Menu Catalog
|--------------------------------------------------------------------------
*/

Route::get(
    '/order-menu',
    [OrderMenuController::class, 'index']
)->name('order-menu.index');

/*
|--------------------------------------------------------------------------
| Order Sessions
|--------------------------------------------------------------------------
*/

Route::prefix('order-sessions')
    ->name('order-sessions.')
    ->group(function () {

        Route::get(
            '/',
            [OrderSessionController::class, 'index']
        )->name('index');

        Route::post(
            '/',
            [OrderSessionController::class, 'store']
        )
            ->middleware('throttle:60,1')
            ->name('store');

        Route::get(
            '/{id}',
            [OrderSessionController::class, 'show']
        )
            ->whereNumber('id')
            ->name('show');

        /*
        |--------------------------------------------------------------------------
        | Transfer Location
        |--------------------------------------------------------------------------
        */

        Route::put(
            '/{id}/location',
            [OrderSessionController::class, 'transfer']
        )
            ->whereNumber('id')
            ->middleware('throttle:60,1')
            ->name('transfer');

        /*
        |--------------------------------------------------------------------------
        | Update Guest Identity
        |--------------------------------------------------------------------------
        */

        Route::put(
            '/{id}/guest',
            [OrderSessionController::class, 'updateGuest']
        )
            ->whereNumber('id')
            ->middleware('throttle:60,1')
            ->name('guest');

        /*
        |--------------------------------------------------------------------------
        | Cancel Empty Session
        |--------------------------------------------------------------------------
        */

        Route::put(
            '/{id}/cancel',
            [OrderSessionController::class, 'cancelEmpty']
        )
            ->whereNumber('id')
            ->middleware('throttle:60,1')
            ->name('cancel');

        Route::put(
            '/{id}/close',
            [OrderSessionController::class, 'close']
        )->whereNumber('id');

        /*
        |--------------------------------------------------------------------------
        | Submit Captain Order
        |--------------------------------------------------------------------------
        */

        Route::post(
            '/{id}/orders',
            [CaptainOrderController::class, 'store']
        )
            ->whereNumber('id')
            ->middleware('throttle:60,1')
            ->name('orders.store');
    });

/*
|--------------------------------------------------------------------------
| Resto Session History
|--------------------------------------------------------------------------
*/

Route::get(
    '/order-session-history',
    [OrderSessionController::class, 'history']
)->name('order-sessions.history');

/*
|--------------------------------------------------------------------------
| Captain Order History
|--------------------------------------------------------------------------
*/

Route::get(
    '/captain-order-history',
    [CaptainOrderController::class, 'history']
)->name('captain-orders.history');

/*
|--------------------------------------------------------------------------
| Captain Order Detail
|--------------------------------------------------------------------------
*/

Route::get(
    '/captain-orders/{id}',
    [CaptainOrderController::class, 'show']
)
    ->whereNumber('id')
    ->name('captain-orders.show');
