<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('captain_orders', function (Blueprint $table) {
            $table->id();

            $table->foreignId('order_session_id')
                ->constrained('order_sessions')
                ->restrictOnDelete();

            $table->string('co_number', 32)
                ->unique();

            $table->date('co_date');

            $table->unsignedInteger('sequence');

            /*
             * Idempotency protection.
             * Mencegah satu request membuat
             * lebih dari satu Captain Order.
             */

            $table->uuid('request_key')
                ->unique();

            $table->char('request_hash', 64);

            /*
             * Location snapshot.
             */

            $table->foreignId('order_location_id')
                ->constrained('order_locations')
                ->restrictOnDelete();

            $table->string('location_code', 30);

            $table->string('location_name', 150);

            /*
             * Guest snapshot.
             */

            $table->string('guest_name', 150)
                ->nullable();

            /*
             * Captain Order writer.
             */

            $table->foreignId('created_by_user_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->foreignId('created_by_employee_id')
                ->constrained('employees')
                ->restrictOnDelete();

            $table->string('writer_name', 150);

            $table->string('writer_username', 100);

            $table->string('writer_employee_code', 30);

            /*
             * Order information.
             */

            $table->string('status', 20)
                ->default('submitted');

            $table->string('notes', 500)
                ->nullable();

            $table->dateTime('ordered_at');

            $table->timestamps();

            $table->unique([
                'co_date',
                'sequence',
            ], 'captain_order_date_sequence_unique');

            $table->index([
                'order_session_id',
                'ordered_at',
            ]);

            $table->index([
                'status',
                'ordered_at',
            ]);

            $table->index([
                'order_location_id',
                'ordered_at',
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('captain_orders');
    }
};
