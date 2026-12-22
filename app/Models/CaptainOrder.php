<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CaptainOrder extends Model
{
    public const STATUS_SUBMITTED = 'submitted';

    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'order_session_id',
        'co_number',
        'co_date',
        'sequence',
        'request_key',
        'request_hash',
        'order_location_id',
        'location_code',
        'location_name',
        'guest_name',
        'created_by_user_id',
        'created_by_employee_id',
        'writer_name',
        'writer_username',
        'writer_employee_code',
        'status',
        'notes',
        'ordered_at',
    ];

    protected $hidden = [
        'request_key',
        'request_hash',
    ];

    protected $attributes = [
        'status' => self::STATUS_SUBMITTED,
    ];

    protected function casts(): array
    {
        return [
            'co_date' => 'date:Y-m-d',
            'sequence' => 'integer',
            'ordered_at' => 'datetime',
        ];
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(
            OrderSession::class,
            'order_session_id'
        );
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(
            OrderLocation::class,
            'order_location_id'
        );
    }

    public function writer(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'created_by_user_id'
        );
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(
            Employee::class,
            'created_by_employee_id'
        );
    }

    public function items(): HasMany
    {
        return $this->hasMany(
            CaptainOrderItem::class,
            'captain_order_id'
        );
    }

    public function kitchenItems(): HasMany
    {
        return $this->items()->where(
            'station_code',
            'KITCHEN'
        );
    }

    public function restoItems(): HasMany
    {
        return $this->items()->where(
            'station_code',
            'RESTO'
        );
    }

    public function isCancelled(): bool
    {
        return $this->status
            === self::STATUS_CANCELLED;
    }

    public function foodReleases(): HasMany
    {
        return $this->hasMany(
            KitchenFoodRelease::class,
            'captain_order_id'
        );
    }
}
