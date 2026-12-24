<?php

use App\Http\Controllers\AccountSecurityController;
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

Route::middleware([
    'auth',
    'auth.session',
    'active',
])->group(function () {
    Route::post(
        '/logout',
        [LoginController::class, 'destroy']
    )->name('logout');

    Route::get('/dashboard', function (Request $request) {
        return match ($request->user()->role) {

            WorkspaceAccess::ADMIN => Inertia::render(
                'Admin/Dashboard'
            ),

            WorkspaceAccess::KITCHEN => Inertia::render(
                'Kitchen/Dashboard'
            ),

            WorkspaceAccess::RESTO => app(
                WorkspaceController::class
            )->home(),

            default => abort(403),
        };
    })->name('dashboard');

    Route::get(
        '/account/security',
        [AccountSecurityController::class, 'show']
    )->name('account.security');

    Route::put(
        '/account/security/password',
        [AccountSecurityController::class, 'update']
    )
        ->middleware('throttle:5,1')
        ->name('account.password.update');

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

            require __DIR__.'/admin-people.php';

            require __DIR__.'/admin-users.php';

            require __DIR__.'/admin-shifts.php';

            require __DIR__.'/admin-printing.php';

            require __DIR__.'/print-reprints.php';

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

            require __DIR__.'/resto-orders.php';

            require __DIR__.'/print-reprints.php';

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

            require __DIR__.'/kitchen-orders.php';

            require __DIR__.'/print-reprints.php';

            require __DIR__.'/kitchen-shifts.php';

            require __DIR__.'/kitchen-releases.php';

            require __DIR__.'/kitchen-production.php';

            require __DIR__.'/kitchen-dashboard.php';

            require __DIR__.'/kitchen-reports.php';

            Route::get('/display', function () {
                return Inertia::render('Kitchen/Display');
            })->name('display');
        });
});
