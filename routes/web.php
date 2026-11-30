<?php

use App\Http\Controllers\Auth\LoginController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return redirect()->route('dashboard');
});

Route::middleware('guest')->group(function () {

    Route::get('/login', [
        LoginController::class,
        'create',
    ])->name('login');

    Route::post('/login', [
        LoginController::class,
        'store',
    ])
        ->middleware('throttle:kitchen-login')
        ->name('login.store');

});

Route::middleware(['auth', 'active'])->group(function () {

    Route::post('/logout', [
        LoginController::class,
        'destroy',
    ])->name('logout');

    Route::get('/dashboard', function () {
        return Inertia::render('Dashboard');
    })->name('dashboard');

    Route::middleware('role:admin')
        ->prefix('admin')
        ->group(function () {

            Route::get('/foundation', function () {
                return Inertia::render('Admin/Foundation');
            })->name('admin.foundation');

        });

});
