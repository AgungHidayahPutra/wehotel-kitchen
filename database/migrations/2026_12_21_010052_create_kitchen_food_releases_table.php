<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'kitchen_food_releases',
            function (Blueprint $table) {
                $table->id();

                /*
                |--------------------------------------------------------------------------
                | Captain Order References
                |--------------------------------------------------------------------------
                */

                $table->foreignId('captain_order_id')
                    ->constrained('captain_orders')
                    ->restrictOnDelete();

                $table->foreignId('captain_order_item_id')
                    ->constrained('captain_order_items')
                    ->restrictOnDelete();

                /*
                |--------------------------------------------------------------------------
                | Idempotency Protection
                |--------------------------------------------------------------------------
                */

                $table->uuid('request_key')
                    ->unique();

                $table->char('request_hash', 64);

                /*
                |--------------------------------------------------------------------------
                | Order and Menu Snapshot
                |--------------------------------------------------------------------------
                */

                $table->string('co_number', 32);

                $table->foreignId('menu_item_id')
                    ->constrained('menu_items')
                    ->restrictOnDelete();

                $table->string('menu_code', 50);

                $table->string('menu_name', 150);

                /*
                |--------------------------------------------------------------------------
                | Actual Released Quantity
                |--------------------------------------------------------------------------
                */

                $table->unsignedSmallInteger('quantity');

                $table->dateTime('released_at');

                /*
                |--------------------------------------------------------------------------
                | Reporting Shift
                |--------------------------------------------------------------------------
                */

                $table->date('operational_date');

                $table->foreignId('shift_id')
                    ->constrained('shifts')
                    ->restrictOnDelete();

                $table->foreignId('shift_schedule_version_id')
                    ->constrained('shift_schedule_versions')
                    ->restrictOnDelete();

                $table->foreignId('shift_schedule_window_id')
                    ->constrained('shift_schedule_windows')
                    ->restrictOnDelete();

                $table->string('shift_code', 50);

                $table->string('shift_name', 150);

                /*
                |--------------------------------------------------------------------------
                | Recording Employee
                |--------------------------------------------------------------------------
                */

                $table->foreignId('recorded_by_user_id')
                    ->constrained('users')
                    ->restrictOnDelete();

                $table->foreignId('recorded_by_employee_id')
                    ->constrained('employees')
                    ->restrictOnDelete();

                /*
                |--------------------------------------------------------------------------
                | Recording Context Snapshot
                |--------------------------------------------------------------------------
                |
                | Preserve the reporting shift, working shifts,
                | roster revision, scheduled employees,
                | recording employee, and warnings at the
                | time the food was released.
                |
                */

                $table->json('context_snapshot');

                $table->timestamps();

                /*
                |--------------------------------------------------------------------------
                | Reporting and Query Indexes
                |--------------------------------------------------------------------------
                */

                $table->index([
                    'operational_date',
                    'shift_id',
                ], 'kitchen_release_date_shift_index');

                $table->index([
                    'menu_item_id',
                    'operational_date',
                ], 'kitchen_release_menu_date_index');

                $table->index([
                    'recorded_by_employee_id',
                    'operational_date',
                ], 'kitchen_release_employee_date_index');

                $table->index([
                    'captain_order_id',
                    'released_at',
                ], 'kitchen_release_order_time_index');

                $table->index([
                    'captain_order_item_id',
                    'released_at',
                ], 'kitchen_release_item_time_index');
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(
            'kitchen_food_releases'
        );
    }
};
