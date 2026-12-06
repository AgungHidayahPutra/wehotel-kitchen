<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kitchen_shift_rosters', function (Blueprint $table) {
            $table->id();

            $table->date('operational_date')
                ->unique();

            $table->foreignId('shift_schedule_version_id')
                ->constrained('shift_schedule_versions')
                ->restrictOnDelete();

            $table->unsignedInteger('revision')
                ->default(1);

            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->foreignId('updated_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kitchen_shift_rosters');
    }
};
