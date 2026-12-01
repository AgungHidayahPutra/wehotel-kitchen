<?php

use App\Http\Controllers\Admin\MenuMasterController;
use App\Services\Menus\MenuMasterService;
use Illuminate\Support\Facades\Route;

Route::get(
    '/menu-master/{kind}',
    [MenuMasterController::class, 'index']
)
    ->whereIn('kind', MenuMasterService::KINDS)
    ->name('menu-master.index');

Route::post(
    '/menu-master/{kind}',
    [MenuMasterController::class, 'store']
)
    ->whereIn('kind', MenuMasterService::KINDS)
    ->name('menu-master.store');

Route::put(
    '/menu-master/{kind}/{id}',
    [MenuMasterController::class, 'update']
)
    ->whereIn('kind', MenuMasterService::KINDS)
    ->whereNumber('id')
    ->name('menu-master.update');
