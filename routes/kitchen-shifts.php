<?php

use App\Http\Controllers\Kitchen\RecordingContextController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Kitchen Recording Context
|--------------------------------------------------------------------------
*/

Route::get(
    '/recording-context',
    RecordingContextController::class
)->name('recording-context.show');
