<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KitchenFoodRelease extends Model
{
    /*
    |--------------------------------------------------------------------------
    | Model Attributes
    |--------------------------------------------------------------------------
    */

    protected $fillable = [
        'captain_order_id',
        'captain_order_item_id',

        'request_key',
        'request_hash',

        'co_number',

        'menu_item_id',
        'menu_code',
        'menu_name',

        'quantity',
        'released_at',

        'operational_date',

        'shift_id',
        'shift_schedule_version_id',
        'shift_schedule_window_id',

        'shift_code',
        'shift_name',

        'recorded_by_user_id',
        'recorded_by_employee_id',

        'context_snapshot',
    ];

    protected $hidden = [
        'request_key',
        'request_hash',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',

            'released_at' => 'datetime',

            'operational_date' => 'date:Y-m-d',

            'context_snapshot' => 'array',
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Captain Order Relationships
    |--------------------------------------------------------------------------
    */

    public function captainOrder(): BelongsTo
    {
        return $this->belongsTo(
            CaptainOrder::class,
            'captain_order_id'
        );
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(
            CaptainOrderItem::class,
            'captain_order_item_id'
        );
    }

    public function menuItem(): BelongsTo
    {
        return $this->belongsTo(
            MenuItem::class,
            'menu_item_id'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Shift Relationships
    |--------------------------------------------------------------------------
    */

    public function shift(): BelongsTo
    {
        return $this->belongsTo(
            Shift::class,
            'shift_id'
        );
    }

    public function scheduleVersion(): BelongsTo
    {
        return $this->belongsTo(
            ShiftScheduleVersion::class,
            'shift_schedule_version_id'
        );
    }

    public function scheduleWindow(): BelongsTo
    {
        return $this->belongsTo(
            ShiftScheduleWindow::class,
            'shift_schedule_window_id'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Recording Employee Relationships
    |--------------------------------------------------------------------------
    */

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'recorded_by_user_id'
        );
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(
            Employee::class,
            'recorded_by_employee_id'
        );
    }
}
