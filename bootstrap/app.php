<?php

use App\Http\Middleware\AuthenticatePrintGateway;
use App\Http\Middleware\EnsureActiveUser;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/printing-gateway.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up'
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            HandleInertiaRequests::class,
        ]);

        $middleware->alias([
            'active' => EnsureActiveUser::class,
            'role' => EnsureRole::class,

            'print.gateway' => AuthenticatePrintGateway::class,
        ]);

        $middleware->redirectGuestsTo(
            fn () => route('login')
        );

        $middleware->redirectUsersTo(
            fn () => route('dashboard')
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })
    ->create();
