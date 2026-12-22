<?php

use App\Http\Controllers\Kitchen\FoodReleaseQueryController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Kitchen Food Release Page
|--------------------------------------------------------------------------
*/

Route::get('/expenditures', function () {

    return Inertia::render(
        'Kitchen/Expenditures'
    );

})->name('expenditures');

/*
|--------------------------------------------------------------------------
| Kitchen Food Release List
|--------------------------------------------------------------------------
*/

Route::get(
    '/food-releases',
    [
        FoodReleaseQueryController::class,
        'index',
    ]
)->name('food-releases.index');

/*
|--------------------------------------------------------------------------
| Kitchen Food Release Filter Options
|--------------------------------------------------------------------------
*/

Route::get(
    '/food-releases/options',
    [
        FoodReleaseQueryController::class,
        'options',
    ]
)->name('food-releases.options');
