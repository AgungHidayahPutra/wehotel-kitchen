<?php

use App\Http\Controllers\Kitchen\KitchenDashboardController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Kitchen Dashboard Data
|--------------------------------------------------------------------------
*/

Route::get(
    '/dashboard-data',
    KitchenDashboardController::class
)->name('dashboard-data');
