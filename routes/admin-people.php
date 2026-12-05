<?php

use App\Http\Controllers\Admin\PeopleMasterController;
use App\Services\People\PeopleMasterService;
use Illuminate\Support\Facades\Route;

Route::get(
    '/people/{kind}',
    [PeopleMasterController::class, 'index']
)
    ->whereIn(
        'kind',
        PeopleMasterService::KINDS
    )
    ->name('people.index');

Route::post(
    '/people/{kind}',
    [PeopleMasterController::class, 'store']
)
    ->whereIn(
        'kind',
        PeopleMasterService::KINDS
    )
    ->name('people.store');

Route::put(
    '/people/{kind}/{id}',
    [PeopleMasterController::class, 'update']
)
    ->whereIn(
        'kind',
        PeopleMasterService::KINDS
    )
    ->whereNumber('id')
    ->name('people.update');
