<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_locations', function (Blueprint $table) {
            $table->id();

            $table->foreignId('location_category_id')
                ->constrained('location_categories')
                ->restrictOnDelete();

            $table->string('code', 30)->unique();

            $table->string('name', 150);

            $table->boolean('is_active')
                ->default(true)
                ->index();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_locations');
    }
};
