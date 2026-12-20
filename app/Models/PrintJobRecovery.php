<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PrintJobRecovery extends Model
{
    /*
    |--------------------------------------------------------------------------
    | Recovery Actions
    |--------------------------------------------------------------------------
    */

    public const ACTION_RETRY_FAILED = 'retry_failed';

    public const ACTION_RETRY_UNCERTAIN = 'retry_uncertain';

    public const ACTION_CONFIRM_COMPLETED = 'confirm_completed';

    /*
    |--------------------------------------------------------------------------
    | Model Attributes
    |--------------------------------------------------------------------------
    */

    protected $fillable = [

        'print_job_id',

        'print_job_attempt_id',

        'performed_by_user_id',

        'performed_by_username',

        'request_key',

        'attempt_number',

        'action',

        'previous_status',

        'new_status',

        'reason',
    ];

    protected function casts(): array
    {
        return [

            'attempt_number' => 'integer',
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
            PrintJob::class
        );
    }

    public function attempt(): BelongsTo
    {
        return $this->belongsTo(
            PrintJobAttempt::class,
            'print_job_attempt_id'
        );
    }

    public function performedBy(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'performed_by_user_id'
        );
    }
}
