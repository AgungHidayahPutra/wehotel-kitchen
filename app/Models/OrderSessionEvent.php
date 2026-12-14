<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderSessionEvent extends Model
{
    /*
    |--------------------------------------------------------------------------
    | Event Types
    |--------------------------------------------------------------------------
    */

    public const TYPE_OPENED = 'opened';

    public const TYPE_TRANSFERRED = 'transferred';

    public const TYPE_GUEST_RENAMED = 'guest_renamed';

    public const TYPE_EMPTY_CANCELLED = 'empty_cancelled';

    public const TYPE_CLOSED = 'closed';

    /*
    |--------------------------------------------------------------------------
    | Mass Assignment
    |--------------------------------------------------------------------------
    */

    protected $fillable = [
        'order_session_id',
        'event_type',

        'previous_guest_name',
        'new_guest_name',

        'from_location_id',
        'from_location_code',
        'from_location_name',

        'to_location_id',
        'to_location_code',
        'to_location_name',

        'actor_user_id',
        'actor_employee_id',
        'actor_name',
        'actor_username',

        'request_key',
        'request_hash',

        'occurred_at',
    ];

    /*
    |--------------------------------------------------------------------------
    | Hidden Attributes
    |--------------------------------------------------------------------------
    */

    protected $hidden = [
        'request_key',
        'request_hash',
    ];

    /*
    |--------------------------------------------------------------------------
    | Attribute Casting
    |--------------------------------------------------------------------------
    */

    protected function casts(): array
    {
        return [
            'occurred_at' => 'datetime',
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Relationships
    |--------------------------------------------------------------------------
    */

    public function session(): BelongsTo
    {
        return $this->belongsTo(
            OrderSession::class,
            'order_session_id'
        );
    }

    public function fromLocation(): BelongsTo
    {
        return $this->belongsTo(
            OrderLocation::class,
            'from_location_id'
        );
    }

    public function toLocation(): BelongsTo
    {
        return $this->belongsTo(
            OrderLocation::class,
            'to_location_id'
        );
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'actor_user_id'
        );
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(
            Employee::class,
            'actor_employee_id'
        );
    }
}
