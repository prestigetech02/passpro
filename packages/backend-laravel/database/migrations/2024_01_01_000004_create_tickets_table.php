<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tickets', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('event_id', 36);
            $table->string('type_name', 100);
            $table->decimal('price', 10, 2);
            $table->integer('quantity')->nullable()->comment('NULL means unlimited');
            $table->integer('available')->nullable()->comment('NULL means unlimited');
            $table->boolean('is_group_ticket')->default(false);
            $table->integer('group_size')->nullable();
            $table->text('description')->nullable();
            $table->dateTime('sale_start_date');
            $table->dateTime('sale_end_date');
            $table->timestamps();
            
            $table->foreign('event_id')->references('id')->on('events')->onDelete('cascade');
            $table->index('event_id');
            $table->index(['sale_start_date', 'sale_end_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tickets');
    }
};
