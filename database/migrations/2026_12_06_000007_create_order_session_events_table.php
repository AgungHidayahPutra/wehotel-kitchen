<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'order_session_events',
            function (Blueprint $table) {
                $table->id();

                $table->foreignId('order_session_id')
                    ->constrained('order_sessions')
                    ->restrictOnDelete();

                $table->string('event_type', 50);

                /*
                 * Guest identity snapshot.
                 */

                $table->string('previous_guest_name', 150)
                    ->nullable();

                $table->string('new_guest_name', 150)
                    ->nullable();

                /*
                 * Previous location snapshot.
                 */

                $table->foreignId('from_location_id')
                    ->nullable()
                    ->constrained('order_locations')
                    ->restrictOnDelete();

                $table->string('from_location_code', 30)
                    ->nullable();

                $table->string('from_location_name', 150)
                    ->nullable();

                /*
                 * Destination location snapshot.
                 */

                $table->foreignId('to_location_id')
                    ->constrained('order_locations')
                    ->restrictOnDelete();

                $table->string('to_location_code', 30);

                $table->string('to_location_name', 150);

                /*
                 * Actor snapshot.
                 */

                $table->foreignId('actor_user_id')
                    ->constrained('users')
                    ->restrictOnDelete();

                $table->foreignId('actor_employee_id')
                    ->constrained('employees')
                    ->restrictOnDelete();

                $table->string('actor_name', 150);

                $table->string('actor_username', 100);

                /*
                 * Idempotency protection.
                 */

                $table->uuid('request_key');

                $table->char('request_hash', 64);

                $table->dateTime('occurred_at');

                $table->timestamps();

                $table->unique([
                    'actor_user_id',
                    'request_key',
                ], 'session_event_request_unique');

                $table->index([
                    'order_session_id',
                    'occurred_at',
                ], 'session_event_history_index');
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('order_session_events');
    }
};
