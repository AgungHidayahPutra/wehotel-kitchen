<?php

namespace Database\Seeders;

use App\Models\Department;
use Illuminate\Database\Seeder;

class DepartmentSeeder extends Seeder
{
    public function run(): void
    {
        $departments = [
            [
                'code' => 'KITCHEN',
                'name' => 'Kitchen',
            ],
            [
                'code' => 'RESTO',
                'name' => 'Resto',
            ],
        ];

        foreach ($departments as $department) {
            Department::firstOrCreate(
                [
                    'code' => $department['code'],
                ],
                [
                    'name' => $department['name'],
                    'is_active' => true,
                ]
            );
        }
    }
}
