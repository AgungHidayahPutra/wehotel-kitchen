<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MenuItem extends Model
{
    protected $fillable = [
        'menu_category_id',
        'menu_group_id',
        'preparation_station_id',
        'code',
        'name',
        'item_type',
        'is_available',
        'is_favorite',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_available' => 'boolean',
            'is_favorite' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(
            MenuCategory::class,
            'menu_category_id'
        );
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(
            MenuGroup::class,
            'menu_group_id'
        );
    }

    public function station(): BelongsTo
    {
        return $this->belongsTo(
            PreparationStation::class,
            'preparation_station_id'
        );
    }

    public function aliases(): HasMany
    {
        return $this->hasMany(MenuAlias::class);
    }
}
