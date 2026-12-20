<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        RateLimiter::for('kitchen-login', function (Request $request) {
            $username = strtolower(
                trim($request->string('username')->toString())
            );

            return [
                Limit::perMinute(30)
                    ->by('ip:'.$request->ip()),

                Limit::perMinute(5)
                    ->by('login:'.$username.'|'.$request->ip()),
            ];
        });

        /*
        |--------------------------------------------------------------------------
        | Windows Print Gateway Rate Limiter
        |--------------------------------------------------------------------------
        */

        RateLimiter::for('print-gateway', function (Request $request) {
            return Limit::perMinute(240)
                ->by('print-gateway-ip:'.$request->ip());
        });
    }
}
