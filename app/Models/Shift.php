<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Shift extends Model
{
    public const MORNING = 'MORNING';

    public const EVENING = 'EVENING';

    public const MIDDLE = 'MIDDLE';

    public const NIGHT = 'NIGHT';

    protected $fillable = [
        'code',
        'name',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function scheduleWindows(): HasMany
    {
        return $this->hasMany(
            ShiftScheduleWindow::class
        );
    }
}
