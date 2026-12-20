<?php

use App\Http\Controllers\Printing\GatewayHeartbeatController;
use App\Http\Controllers\Printing\PrintGatewayController;
use Illuminate\Support\Facades\Route;

Route::prefix('printing/gateway')
    ->name('printing.gateway.')
    ->middleware([
        'throttle:print-gateway',
        'print.gateway',
    ])
    ->group(function () {

        Route::get(
            '/ping',
            [PrintGatewayController::class, 'ping']
        )->name('ping');

        Route::post(
            '/heartbeat',
            GatewayHeartbeatController::class
        )->name('heartbeat');

        Route::post(
            '/claim',
            [PrintGatewayController::class, 'claim']
        )->name('claim');

        Route::post(
            '/jobs/{id}/start-dispatch',
            [PrintGatewayController::class, 'startDispatch']
        )
            ->whereNumber('id')
            ->name('jobs.start-dispatch');

        Route::post(
            '/jobs/{id}/complete',
            [PrintGatewayController::class, 'complete']
        )
            ->whereNumber('id')
            ->name('jobs.complete');

        Route::post(
            '/jobs/{id}/fail',
            [PrintGatewayController::class, 'fail']
        )
            ->whereNumber('id')
            ->name('jobs.fail');

    });
