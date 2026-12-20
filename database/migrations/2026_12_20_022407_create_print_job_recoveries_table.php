<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'print_job_recoveries',
            function (Blueprint $table) {

                $table->id();

                /*
                 * Related print job and attempt.
                 */

                $table->foreignId('print_job_id')
                    ->constrained('print_jobs')
                    ->restrictOnDelete();

                $table->foreignId('print_job_attempt_id')
                    ->constrained('print_job_attempts')
                    ->restrictOnDelete();

                /*
                 * Administrator responsible for recovery.
                 */

                $table->foreignId('performed_by_user_id')
                    ->constrained('users')
                    ->restrictOnDelete();

                $table->string(
                    'performed_by_username',
                    191
                );

                /*
                 * Idempotency and recovery information.
                 */

                $table->uuid('request_key')
                    ->unique();

                $table->unsignedInteger('attempt_number');

                $table->string('action', 32);

                $table->string('previous_status', 32);

                $table->string('new_status', 32);

                $table->string('reason', 500);

                $table->timestamps();

                /*
                 * One manual recovery per print attempt.
                 */

                $table->unique(
                    'print_job_attempt_id'
                );

                $table->index([
                    'print_job_id',
                    'created_at',
                ]);
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(
            'print_job_recoveries'
        );
    }
};
