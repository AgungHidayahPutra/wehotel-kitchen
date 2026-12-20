<?php

use App\Models\PrintJob;
use App\Services\Printing\PrintJobLifecycleService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
|--------------------------------------------------------------------------
| Recover Expired Printing Claims
|--------------------------------------------------------------------------
*/

Artisan::command('printing:recover-expired', function () {

    $service = app(
        PrintJobLifecycleService::class
    );

    $total = 0;

    foreach ([
        PrintJob::DESTINATION_RESTO,
        PrintJob::DESTINATION_KITCHEN,
    ] as $destination) {

        $recovered = $service->recoverExpired(
            $destination
        );

        $total += $recovered;

        $this->info(
            strtoupper($destination)
            .': '.$recovered.' job(s) recovered.'
        );
    }

    $this->info(
        'Total recovered: '.$total
    );

})->purpose('Recover expired print gateway claims');

/*
|--------------------------------------------------------------------------
| Print Recovery Scheduler
|--------------------------------------------------------------------------
*/

Schedule::command('printing:recover-expired')
    ->everyMinute()
    ->withoutOverlapping(5);
