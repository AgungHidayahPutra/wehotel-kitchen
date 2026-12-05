<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'shift_schedule_windows',
            function (Blueprint $table) {
                $table->id();

                $table->foreignId(
                    'shift_schedule_version_id'
                )
                    ->constrained(
                        'shift_schedule_versions'
                    )
                    ->restrictOnDelete();

                $table->foreignId('shift_id')
                    ->constrained('shifts')
                    ->restrictOnDelete();

                $table->string('shift_code', 30);

                $table->string('shift_name', 100);

                $table->unsignedSmallInteger(
                    'start_offset_minutes'
                );

                $table->unsignedSmallInteger(
                    'duration_minutes'
                );

                $table->boolean('is_reporting')
                    ->default(false);

                $table->timestamps();

                $table->unique(
                    [
                        'shift_schedule_version_id',
                        'shift_id',
                    ],
                    'shift_window_version_shift_unique'
                );

                $table->index(
                    [
                        'shift_schedule_version_id',
                        'is_reporting',
                    ],
                    'shift_window_reporting_index'
                );
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(
            'shift_schedule_windows'
        );
    }
};
