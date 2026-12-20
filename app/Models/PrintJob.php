<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PrintJob extends Model
{
    /*
    |--------------------------------------------------------------------------
    | Print Destinations
    |--------------------------------------------------------------------------
    */

    public const DESTINATION_RESTO = 'resto';

    public const DESTINATION_KITCHEN = 'kitchen';

    /*
    |--------------------------------------------------------------------------
    | Print Job Status
    |--------------------------------------------------------------------------
    */

    public const STATUS_QUEUED = 'queued';

    public const STATUS_CLAIMED = 'claimed';

    public const STATUS_DISPATCHING = 'dispatching';

    public const STATUS_DISPATCHED = 'dispatched';

    public const STATUS_SIMULATED = 'simulated';

    public const STATUS_FAILED = 'failed';

    public const STATUS_UNCERTAIN = 'uncertain';

    public const STATUS_CANCELLED = 'cancelled';

    /*
    |--------------------------------------------------------------------------
    | Model Attributes
    |--------------------------------------------------------------------------
    */

    protected $fillable = [

        'captain_order_id',

        'requested_by_user_id',

        'destination',

        'copy_number',
        'request_key',

        'reprint_of_job_id',
        'reprint_reason',

        'status',

        'payload_version',

        'payload',

        'attempt_count',

        'available_at',

        'claim_expires_at',

        'finished_at',

        'last_error',
    ];

    protected function casts(): array
    {
        return [

            'copy_number' => 'integer',

            'payload_version' => 'integer',

            'payload' => 'array',

            'attempt_count' => 'integer',

            'available_at' => 'datetime',

            'claim_expires_at' => 'datetime',

            'finished_at' => 'datetime',
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Relationships
    |--------------------------------------------------------------------------
    */

    public function captainOrder(): BelongsTo
    {
        return $this->belongsTo(
            CaptainOrder::class,
        );
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'requested_by_user_id',
        );
    }

    public function attempts(): HasMany
    {
        return $this->hasMany(
            PrintJobAttempt::class,
        );
    }

    public function recoveries(): HasMany
    {
        return $this->hasMany(
            PrintJobRecovery::class
        );
    }

    public function reprintOf(): BelongsTo
    {
        return $this->belongsTo(
            PrintJob::class,
            'reprint_of_job_id'
        );
    }

    public function reprints(): HasMany
    {
        return $this->hasMany(
            PrintJob::class,
            'reprint_of_job_id'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | State Helpers
    |--------------------------------------------------------------------------
    */

    public function isOriginal(): bool
    {
        return $this->copy_number === 1;
    }

    public function isReprint(): bool
    {
        return $this->copy_number > 1;
    }

    public function isQueued(): bool
    {
        return $this->status === self::STATUS_QUEUED;
    }

    public function isDispatched(): bool
    {
        return $this->status === self::STATUS_DISPATCHED;
    }

    public function isSimulated(): bool
    {
        return $this->status === self::STATUS_SIMULATED;
    }

    public function isUncertain(): bool
    {
        return $this->status === self::STATUS_UNCERTAIN;
    }
}
