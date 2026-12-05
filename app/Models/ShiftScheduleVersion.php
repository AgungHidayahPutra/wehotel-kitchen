<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ShiftScheduleVersion extends Model
{
    protected $fillable = [
        'name',
        'effective_from',
        'day_start_minutes',
        'notes',
        'created_by',
        'published_by',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'effective_from' => 'immutable_date',

            'day_start_minutes' => 'integer',

            'published_at' => 'immutable_datetime',
        ];
    }

    public function windows(): HasMany
    {
        return $this->hasMany(
            ShiftScheduleWindow::class
        );
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'created_by'
        );
    }

    public function publisher(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'published_by'
        );
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null;
    }
}
