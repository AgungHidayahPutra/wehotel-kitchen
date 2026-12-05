<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('account_audit_logs', function (Blueprint $table) {
            $table->id();

            $table->foreignId('actor_user_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->foreignId('target_user_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->string('actor_username', 100);

            $table->string('target_username', 100);

            $table->string('event', 50);

            $table->json('changed_fields')
                ->nullable();

            $table->timestamps();

            $table->index([
                'event',
                'created_at',
            ]);

            $table->index([
                'target_user_id',
                'created_at',
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('account_audit_logs');
    }
};
