<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CaptainOrderItem extends Model
{
    public const STATUS_NEW = 'new';

    public const STATUS_PREPARING = 'preparing';

    public const STATUS_READY = 'ready';

    public const STATUS_RELEASED = 'released';

    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'captain_order_id',
        'line_number',
        'menu_item_id',
        'menu_code',
        'menu_name',
        'item_type',
        'preparation_station_id',
        'station_code',
        'station_name',
        'quantity',
        'notes',
        'status',
    ];

    protected $attributes = [
        'status' => self::STATUS_NEW,
    ];

    protected function casts(): array
    {
        return [
            'line_number' => 'integer',
            'quantity' => 'integer',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(
            CaptainOrder::class,
            'captain_order_id'
        );
    }

    public function menuItem(): BelongsTo
    {
        return $this->belongsTo(
            MenuItem::class,
            'menu_item_id'
        );
    }

    public function station(): BelongsTo
    {
        return $this->belongsTo(
            PreparationStation::class,
            'preparation_station_id'
        );
    }

    public function isKitchenItem(): bool
    {
        return $this->station_code === 'KITCHEN';
    }

    public function isRestoItem(): bool
    {
        return $this->station_code === 'RESTO';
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
            'captain_order_item_id'
        );
    }
}
