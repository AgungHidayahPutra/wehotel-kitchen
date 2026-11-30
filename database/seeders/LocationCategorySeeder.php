<?php

namespace Database\Seeders;

use App\Models\LocationCategory;
use Illuminate\Database\Seeder;

class LocationCategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['code' => 'ROOM', 'name' => 'Room'],
            ['code' => 'TABLE', 'name' => 'Table'],
            ['code' => 'BALKON', 'name' => 'Balkon'],
            ['code' => 'SOFA', 'name' => 'Sofa'],
        ];

        foreach ($categories as $category) {
            LocationCategory::firstOrCreate(
                ['code' => $category['code']],
                [
                    'name' => $category['name'],
                    'is_active' => true,
                ]
            );
        }
    }
}
