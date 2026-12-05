<?php

namespace Database\Seeders;

use App\Models\Shift;
use Illuminate\Database\Seeder;

class ShiftSeeder extends Seeder
{
    public function run(): void
    {
        $shifts = [
            [
                'code' => Shift::MORNING,
                'name' => 'Morning',
            ],

            [
                'code' => Shift::EVENING,
                'name' => 'Evening',
            ],

            [
                'code' => Shift::MIDDLE,
                'name' => 'Middle',
            ],

            [
                'code' => Shift::NIGHT,
                'name' => 'Night',
            ],
        ];

        foreach ($shifts as $shift) {
            Shift::firstOrCreate(
                [
                    'code' => $shift['code'],
                ],
                [
                    'name' => $shift['name'],
                    'is_active' => true,
                ]
            );
        }
    }
}
