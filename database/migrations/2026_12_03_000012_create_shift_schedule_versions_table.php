<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'shift_schedule_versions',
            function (Blueprint $table) {
                $table->id();

                $table->string('name', 150);

                $table->date('effective_from')
                    ->unique();

                $table->unsignedSmallInteger(
                    'day_start_minutes'
                );

                $table->string('notes', 500)
                    ->nullable();

                $table->foreignId('created_by')
                    ->constrained('users')
                    ->restrictOnDelete();

                $table->foreignId('published_by')
                    ->nullable()
                    ->constrained('users')
                    ->restrictOnDelete();

                $table->timestamp('published_at')
                    ->nullable()
                    ->index();

                $table->timestamps();
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(
            'shift_schedule_versions'
        );
    }
};
