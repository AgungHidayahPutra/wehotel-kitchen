<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        /*
        |--------------------------------------------------------------------------
        | Print Jobs
        |--------------------------------------------------------------------------
        */

        Schema::create('print_jobs', function (Blueprint $table) {

            $table->id();

            $table->foreignId('captain_order_id')
                ->constrained('captain_orders')
                ->restrictOnDelete();

            $table->foreignId('requested_by_user_id')
                ->constrained('users')
                ->restrictOnDelete();

            /*
             * Logical print destination:
             * resto / kitchen
             */

            $table->string('destination', 20);

            /*
             * 1 = Original print
             * 2 and above = Manual reprint
             */

            $table->unsignedInteger('copy_number')
                ->default(1);

            /*
             * Idempotency protection.
             */

            $table->uuid('request_key')
                ->unique();

            /*
 * Manual reprint information.
 */

            $table->foreignId('reprint_of_job_id')
                ->nullable()
                ->constrained('print_jobs')
                ->restrictOnDelete();

            $table->string('reprint_reason', 500)
                ->nullable();

            /*
             * Print Job lifecycle.
             */

            $table->string('status', 24)
                ->default('queued');

            /*
             * Immutable receipt snapshot.
             */

            $table->unsignedSmallInteger('payload_version')
                ->default(1);

            $table->json('payload');

            /*
             * Attempt management.
             */

            $table->unsignedInteger('attempt_count')
                ->default(0);

            $table->timestamp('available_at')
                ->useCurrent();

            $table->timestamp('claim_expires_at')
                ->nullable();

            $table->timestamp('finished_at')
                ->nullable();

            $table->text('last_error')
                ->nullable();

            $table->timestamps();

            /*
             * Prevent duplicate original print
             * or duplicate reprint sequence.
             */

            $table->unique(
                [
                    'captain_order_id',
                    'destination',
                    'copy_number',
                ],
                'print_jobs_order_destination_copy_unique'
            );

            /*
             * Gateway queue lookup.
             */

            $table->index(
                [
                    'destination',
                    'status',
                    'available_at',
                    'id',
                ],
                'print_jobs_queue_index'
            );

            /*
             * Expired claim lookup.
             */

            $table->index(
                [
                    'status',
                    'claim_expires_at',
                ],
                'print_jobs_claim_index'
            );
        });

        /*
        |--------------------------------------------------------------------------
        | Print Job Attempts
        |--------------------------------------------------------------------------
        */

        Schema::create('print_job_attempts', function (Blueprint $table) {

            $table->id();

            $table->foreignId('print_job_id')
                ->constrained('print_jobs')
                ->restrictOnDelete();

            $table->unsignedInteger('attempt_number');

            /*
             * Gateway identity and claim reference.
             */

            $table->string('gateway_id', 100);

            $table->uuid('claim_token')
                ->unique();

            /*
             * simulation
             * windows
             * escpos_usb
             * escpos_lan
             */

            $table->string('driver_mode', 30);

            $table->string('printer_name', 191)
                ->nullable();

            $table->string('status', 24)
                ->default('claimed');

            /*
             * Operating system spooler reference,
             * when available.
             */

            $table->string('spooler_job_id', 100)
                ->nullable();

            $table->string('error_code', 100)
                ->nullable();

            $table->text('error_message')
                ->nullable();

            $table->timestamp('started_at');

            $table->timestamp('dispatch_started_at')
                ->nullable();

            $table->timestamp('finished_at')
                ->nullable();

            $table->timestamps();

            $table->unique(
                [
                    'print_job_id',
                    'attempt_number',
                ],
                'print_attempts_job_number_unique'
            );

            $table->index(
                [
                    'gateway_id',
                    'status',
                ],
                'print_attempts_gateway_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('print_job_attempts');

        Schema::dropIfExists('print_jobs');
    }
};
