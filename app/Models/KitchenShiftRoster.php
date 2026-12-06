<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class KitchenShiftRoster extends Model
{
    protected $fillable = [
        'operational_date',
        'shift_schedule_version_id',
        'revision',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'operational_date' => 'date:Y-m-d',
            'revision' => 'integer',
        ];
    }

    public function scheduleVersion(): BelongsTo
    {
        return $this->belongsTo(
            ShiftScheduleVersion::class,
            'shift_schedule_version_id'
        );
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(
            KitchenShiftAssignment::class
        );
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'created_by'
        );
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'updated_by'
        );
    }
}
