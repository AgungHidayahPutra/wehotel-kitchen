<?php

use App\Http\Controllers\Admin\KitchenRosterController;
use App\Http\Controllers\Admin\ShiftManagementController;
use App\Http\Controllers\Admin\ShiftSettingsController;
use Illuminate\Support\Facades\Route;

Route::prefix('shifts')
    ->name('shifts.')
    ->group(function () {

        Route::controller(
            ShiftManagementController::class
        )->group(function () {

            Route::get('/', 'index')
                ->name('index');

            Route::get('/data', 'data')
                ->name('data');

            Route::get('/resolve', 'resolve')
                ->name('resolve');

            Route::post('/master', 'storeShift')
                ->name('master.store');

            Route::put('/master/{id}', 'updateShift')
                ->whereNumber('id')
                ->name('master.update');

            Route::post('/schedules', 'storeSchedule')
                ->name('schedules.store');

            Route::put(
                '/schedules/{id}',
                'updateSchedule'
            )
                ->whereNumber('id')
                ->name('schedules.update');

            Route::post(
                '/schedules/{id}/publish',
                'publishSchedule'
            )
                ->whereNumber('id')
                ->name('schedules.publish');
        });

        Route::controller(
            ShiftSettingsController::class
        )->group(function () {

            Route::post('/settings', 'store')
                ->name('settings.store');

            Route::delete('/master/{id}', 'destroyShift')
                ->whereNumber('id')
                ->name('master.destroy');

            Route::delete('/schedules/{id}', 'destroyDraft')
                ->whereNumber('id')
                ->name('schedules.destroy');
        });

        Route::controller(
            KitchenRosterController::class
        )->group(function () {

            Route::get('/roster/data', 'data')
                ->name('roster.data');

            Route::put('/roster', 'update')
                ->name('roster.update');
        });
    });
