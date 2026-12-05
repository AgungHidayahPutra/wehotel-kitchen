<?php

use App\Http\Controllers\Admin\AccountAuditController;
use App\Http\Controllers\Admin\UserManagementController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Account Audit Log
|--------------------------------------------------------------------------
*/

Route::get(
    '/users/audit',
    [AccountAuditController::class, 'index']
)->name('users.audit');

/*
|--------------------------------------------------------------------------
| User Management
|--------------------------------------------------------------------------
*/

Route::prefix('users')
    ->name('users.')
    ->controller(UserManagementController::class)
    ->group(function () {

        Route::get('/', 'index')
            ->name('index');

        Route::post('/', 'store')
            ->name('store');

        Route::put('/{id}', 'update')
            ->whereNumber('id')
            ->name('update');

        Route::put('/{id}/password', 'resetPassword')
            ->whereNumber('id')
            ->middleware('throttle:10,1')
            ->name('password');
    });
