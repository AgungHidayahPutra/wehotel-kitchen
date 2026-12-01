<?php

use App\Http\Controllers\Admin\LocationController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Resto\WorkspaceController;
use App\Support\WorkspaceAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return redirect()->route('dashboard');
});

Route::middleware('guest')->group(function () {
    Route::get(
        '/login',
        [LoginController::class, 'create']
    )->name('login');

    Route::post(
        '/login',
        [LoginController::class, 'store']
    )
        ->middleware('throttle:kitchen-login')
        ->name('login.store');
});

Route::middleware(['auth', 'active'])->group(function () {
    Route::post(
        '/logout',
        [LoginController::class, 'destroy']
    )->name('logout');

    Route::get('/dashboard', function (Request $request) {
        return match ($request->user()->role) {
            WorkspaceAccess::ADMIN,
            WorkspaceAccess::KITCHEN => Inertia::render('Dashboard'),

            WorkspaceAccess::RESTO => app(WorkspaceController::class)->home(),

            default => abort(403),
        };
    })->name('dashboard');

    /*
    |--------------------------------------------------------------------------
    | Admin Workspace
    |--------------------------------------------------------------------------
    */

    Route::prefix('admin')
        ->name('admin.')
        ->middleware('role:admin')
        ->group(function () {

            require __DIR__.'/admin-menu.php';

            Route::get('/foundation', function () {
                return Inertia::render('Admin/Foundation');
            })->name('foundation');

            // Location Categories

            Route::get(
                '/location-categories',
                [LocationController::class, 'categories']
            )->name('location-categories.index');

            Route::post(
                '/location-categories',
                [LocationController::class, 'storeCategory']
            )->name('location-categories.store');

            Route::put(
                '/location-categories/{category}',
                [LocationController::class, 'updateCategory']
            )->name('location-categories.update');

            // Order Locations

            Route::get(
                '/locations',
                [LocationController::class, 'locations']
            )->name('locations.index');

            Route::post(
                '/locations',
                [LocationController::class, 'storeLocation']
            )->name('locations.store');

            Route::put(
                '/locations/{location}',
                [LocationController::class, 'updateLocation']
            )->name('locations.update');
        });

    /*
    |--------------------------------------------------------------------------
    | Resto Workspace
    |--------------------------------------------------------------------------
    */

    Route::prefix('resto')
        ->name('resto.')
        ->middleware('role:resto_staff')
        ->group(function () {
            Route::get(
                '/orders',
                [WorkspaceController::class, 'orders']
            )->name('orders');

            Route::get(
                '/history',
                [WorkspaceController::class, 'history']
            )->name('history');

            Route::get(
                '/profile',
                [WorkspaceController::class, 'profile']
            )->name('profile');
        });

    /*
    |--------------------------------------------------------------------------
    | Kitchen Workspace
    |--------------------------------------------------------------------------
    */

    Route::prefix('kitchen')
        ->name('kitchen.')
        ->middleware('role:kitchen_staff')
        ->group(function () {
            Route::get('/display', function () {
                return Inertia::render('Kitchen/Display');
            })->name('display');
        });
});
