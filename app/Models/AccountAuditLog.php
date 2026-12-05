<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AccountAuditLog extends Model
{
    public const CREATED = 'account_created';

    public const UPDATED = 'account_updated';

    public const PASSWORD_RESET = 'password_reset';

    public const PASSWORD_CHANGED = 'password_changed';

    public const EVENTS = [
        self::CREATED,
        self::UPDATED,
        self::PASSWORD_RESET,
        self::PASSWORD_CHANGED,
    ];

    protected $fillable = [
        'actor_user_id',
        'target_user_id',
        'actor_username',
        'target_username',
        'event',
        'changed_fields',
    ];

    protected function casts(): array
    {
        return [
            'changed_fields' => 'array',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'actor_user_id'
        );
    }

    public function target(): BelongsTo
    {
        return $this->belongsTo(
            User::class,
            'target_user_id'
        );
    }
}
