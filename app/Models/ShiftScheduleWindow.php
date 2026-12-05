<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShiftScheduleWindow extends Model
{
    protected $fillable = [
        'shift_schedule_version_id',
        'shift_id',
        'shift_code',
        'shift_name',
        'start_offset_minutes',
        'duration_minutes',
        'is_reporting',
    ];

    protected function casts(): array
    {
        return [
            'start_offset_minutes' => 'integer',

            'duration_minutes' => 'integer',

            'is_reporting' => 'boolean',
        ];
    }

    public function version(): BelongsTo
    {
        return $this->belongsTo(
            ShiftScheduleVersion::class,
            'shift_schedule_version_id'
        );
    }

    public function shift(): BelongsTo
    {
        return $this->belongsTo(
            Shift::class
        );
    }

    public function endOffsetMinutes(): int
    {
        return $this->start_offset_minutes
            + $this->duration_minutes;
    }
}
