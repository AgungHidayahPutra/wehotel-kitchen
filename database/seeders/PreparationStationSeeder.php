<?php

namespace Database\Seeders;

use App\Models\PreparationStation;
use Illuminate\Database\Seeder;

class PreparationStationSeeder extends Seeder
{
    public function run(): void
    {
        $stations = [
            [
                'code' => 'KITCHEN',
                'name' => 'Kitchen',
            ],
            [
                'code' => 'RESTO',
                'name' => 'Resto',
            ],
        ];

        foreach ($stations as $station) {
            PreparationStation::firstOrCreate(
                [
                    'code' => $station['code'],
                ],
                [
                    'name' => $station['name'],
                    'is_active' => true,
                ]
            );
        }
    }
}
