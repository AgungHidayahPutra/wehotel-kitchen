<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(
            'captain_order_items',
            function (Blueprint $table) {
                $table->id();

                $table->foreignId('captain_order_id')
                    ->constrained('captain_orders')
                    ->restrictOnDelete();

                $table->unsignedSmallInteger('line_number');

                /*
                 * Menu snapshot.
                 */

                $table->foreignId('menu_item_id')
                    ->constrained('menu_items')
                    ->restrictOnDelete();

                $table->string('menu_code', 50);

                $table->string('menu_name', 150);

                $table->string('item_type', 20);

                /*
                 * Preparation station snapshot.
                 */

                $table->foreignId('preparation_station_id')
                    ->constrained('preparation_stations')
                    ->restrictOnDelete();

                $table->string('station_code', 30);

                $table->string('station_name', 100);

                /*
                 * Ordered quantity and instructions.
                 */

                $table->unsignedSmallInteger('quantity');

                $table->string('notes', 500)
                    ->nullable();

                /*
                 * Preparation workflow.
                 */

                $table->string('status', 20)
                    ->default('new');

                $table->timestamps();

                $table->unique([
                    'captain_order_id',
                    'line_number',
                ], 'captain_order_line_unique');

                $table->index([
                    'preparation_station_id',
                    'status',
                ], 'captain_item_station_status_index');
            }
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(
            'captain_order_items'
        );
    }
};
