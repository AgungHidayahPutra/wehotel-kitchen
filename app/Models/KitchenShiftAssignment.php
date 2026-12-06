<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KitchenShiftAssignment extends Model
{
    protected $fillable = [
        'kitchen_shift_roster_id',
        'shift_schedule_window_id',
        'employee_id',
        'employee_code',
        'employee_name',
    ];

    public function roster(): BelongsTo
    {
        return $this->belongsTo(
            KitchenShiftRoster::class,
            'kitchen_shift_roster_id'
        );
    }

    public function scheduleWindow(): BelongsTo
    {
        return $this->belongsTo(
            ShiftScheduleWindow::class,
            'shift_schedule_window_id'
        );
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(
            Employee::class
        );
    }
}
