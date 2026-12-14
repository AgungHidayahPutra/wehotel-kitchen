<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OrderSession extends Model
{
    public const STATUS_OPEN = 'open';

    public const STATUS_CLOSED = 'closed';

    protected $fillable = [
        'current_location_id',
        'guest_name',
        'status',
        'opened_by_user_id',
        'opened_at',
        'closed_by_user_id',
        'closed_at',
    ];

    protected $attributes = [
        'status' => self::STATUS_OPEN,
    ];

    protected function casts(): array
    {
        return [
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(
            OrderLocation::class,
            'current_location_id'
        );
    }

    public function orders(): HasMany
    {
        return $this->hasMany(
            CaptainOrder::class,
            'order_session_id'
        );
    }

    public function events(): HasMany
    {
        return $this->hasMany(
            OrderSessionEvent::class,
            'order_session_id'
        );
    }

    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'opened_by_user_id'
        );
    }

    public function closedBy(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'closed_by_user_id'
        );
    }

    public function sessionNumber(): string
    {
        return sprintf(
            'SES-%06d',
            $this->id
        );
    }

    public function isOpen(): bool
    {
        return $this->status
            === self::STATUS_OPEN;
    }

    public function isClosed(): bool
    {
        return $this->status
            === self::STATUS_CLOSED;
    }
}
