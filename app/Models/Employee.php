<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Employee extends Model
{
    protected $fillable = [
        'employee_code',
        'name',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function departmentAssignment(): HasOne
    {
        return $this->hasOne(
            EmployeeDepartment::class
        );
    }

    public function linkedAccounts(): HasMany
    {
        return $this->hasMany(
            User::class
        );
    }
}
