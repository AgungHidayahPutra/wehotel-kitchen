<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kitchen_shift_assignments', function (Blueprint $table) {
            $table->id();

            $table->foreignId('kitchen_shift_roster_id')
                ->constrained('kitchen_shift_rosters')
                ->cascadeOnDelete();

            $table->foreignId('shift_schedule_window_id')
                ->constrained('shift_schedule_windows')
                ->restrictOnDelete();

            $table->foreignId('employee_id')
                ->constrained('employees')
                ->restrictOnDelete();

            $table->string('employee_code', 30);

            $table->string('employee_name', 150);

            $table->unique([
                'kitchen_shift_roster_id',
                'shift_schedule_window_id',
                'employee_id',
            ], 'kitchen_roster_assignment_unique');

            $table->index([
                'employee_id',
                'kitchen_shift_roster_id',
            ], 'kitchen_assignment_employee_index');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kitchen_shift_assignments');
    }
};
