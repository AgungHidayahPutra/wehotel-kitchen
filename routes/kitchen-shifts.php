<?php

use App\Http\Controllers\Kitchen\RecordingContextController;
use App\Http\Controllers\Kitchen\ShiftOverviewController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Kitchen Recording Context
|--------------------------------------------------------------------------
*/

Route::get(
    '/recording-context',
    RecordingContextController::class
)->name('recording-context.show');

/*
|--------------------------------------------------------------------------
| Kitchen Shift Overview Data
|--------------------------------------------------------------------------
*/

Route::get(
    '/shift-overview',
    ShiftOverviewController::class
)->name('shift-overview');

/*
|--------------------------------------------------------------------------
| Kitchen Shift Session Page
|--------------------------------------------------------------------------
*/

Route::get('/shift-sessions', function () {

    return Inertia::render(
        'Kitchen/ShiftOverview'
    );

})->name('shift-sessions');
