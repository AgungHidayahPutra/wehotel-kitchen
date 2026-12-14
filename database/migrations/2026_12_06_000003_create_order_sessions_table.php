<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_sessions', function (Blueprint $table) {
            $table->id();

            $table->foreignId('current_location_id')
                ->constrained('order_locations')
                ->restrictOnDelete();

            $table->string('guest_name', 150)
                ->nullable();

            $table->string('status', 20)
                ->default('open');

            $table->foreignId('opened_by_user_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->dateTime('opened_at');

            $table->foreignId('closed_by_user_id')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();

            $table->dateTime('closed_at')
                ->nullable();

            $table->timestamps();

            $table->index([
                'current_location_id',
                'status',
            ]);

            $table->index([
                'status',
                'opened_at',
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_sessions');
    }
};
