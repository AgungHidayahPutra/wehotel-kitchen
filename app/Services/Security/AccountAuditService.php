<?php

namespace App\Services\Security;

use App\Models\AccountAuditLog;
use App\Models\User;
use InvalidArgumentException;

class AccountAuditService
{
    private const ALLOWED_FIELDS = [
        'name',
        'username',
        'email',
        'role',
        'employee_id',
        'is_active',
        'password',
    ];

    public static function record(
        User $actor,
        User $target,
        string $event,
        array $fields = []
    ): void {
        if (! in_array(
            $event,
            AccountAuditLog::EVENTS,
            true
        )) {
            throw new InvalidArgumentException(
                'Unsupported account audit event.'
            );
        }

        $safeFields = array_values(
            array_unique(
                array_intersect(
                    self::ALLOWED_FIELDS,
                    $fields
                )
            )
        );

        AccountAuditLog::create([
            'actor_user_id' => $actor->id,

            'target_user_id' => $target->id,

            'actor_username' => $actor->username,

            'target_username' => $target->username,

            'event' => $event,

            'changed_fields' => $safeFields,
        ]);
    }
}
