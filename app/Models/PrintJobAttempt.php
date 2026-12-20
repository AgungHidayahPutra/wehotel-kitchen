<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PrintJobAttempt extends Model
{
    /*
    |--------------------------------------------------------------------------
    | Driver Modes
    |--------------------------------------------------------------------------
    */

    public const DRIVER_SIMULATION = 'simulation';

    public const DRIVER_WINDOWS = 'windows';

    public const DRIVER_ESCPOS_USB = 'escpos_usb';

    public const DRIVER_ESCPOS_LAN = 'escpos_lan';

    /*
    |--------------------------------------------------------------------------
    | Attempt Status
    |--------------------------------------------------------------------------
    */

    public const STATUS_CLAIMED = 'claimed';

    public const STATUS_DISPATCHING = 'dispatching';

    public const STATUS_DISPATCHED = 'dispatched';

    public const STATUS_SIMULATED = 'simulated';

    public const STATUS_FAILED = 'failed';

    public const STATUS_UNCERTAIN = 'uncertain';

    public const STATUS_EXPIRED = 'expired';

    /*
    |--------------------------------------------------------------------------
    | Model Attributes
    |--------------------------------------------------------------------------
    */

    protected $fillable = [

        'print_job_id',

        'attempt_number',

        'gateway_id',

        'claim_token',

        'driver_mode',

        'printer_name',

        'status',

        'spooler_job_id',

        'error_code',

        'error_message',

        'started_at',

        'dispatch_started_at',

        'finished_at',
    ];

    protected $hidden = [
        'claim_token',
    ];

    protected function casts(): array
    {
        return [

            'attempt_number' => 'integer',

            'started_at' => 'datetime',

            'dispatch_started_at' => 'datetime',

            'finished_at' => 'datetime',
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Relationships
    |--------------------------------------------------------------------------
    */

    public function printJob(): BelongsTo
    {
        return $this->belongsTo(
            PrintJob::class,
        );
    }

    /*
    |--------------------------------------------------------------------------
    | State Helpers
    |--------------------------------------------------------------------------
    */

    public function isSimulation(): bool
    {
        return $this->driver_mode
            === self::DRIVER_SIMULATION;
    }

    public function isDispatched(): bool
    {
        return $this->status
            === self::STATUS_DISPATCHED;
    }

    public function isUncertain(): bool
    {
        return $this->status
            === self::STATUS_UNCERTAIN;
    }
}
