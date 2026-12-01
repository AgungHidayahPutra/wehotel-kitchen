<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('menu_items', function (Blueprint $table) {
            $table->id();

            $table->foreignId('menu_category_id')
                ->constrained('menu_categories')
                ->restrictOnDelete();

            $table->foreignId('menu_group_id')
                ->nullable()
                ->constrained('menu_groups')
                ->restrictOnDelete();

            $table->foreignId('preparation_station_id')
                ->constrained('preparation_stations')
                ->restrictOnDelete();

            $table->string('code', 50)->unique();

            $table->string('name', 150);

            $table->enum('item_type', [
                'food',
                'beverage',
            ])->index();

            $table->boolean('is_available')
                ->default(true)
                ->index();

            $table->boolean('is_favorite')
                ->default(false)
                ->index();

            $table->boolean('is_active')
                ->default(true)
                ->index();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('menu_items');
    }
};
