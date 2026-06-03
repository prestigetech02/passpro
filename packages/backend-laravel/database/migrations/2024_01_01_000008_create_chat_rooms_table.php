<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chat_rooms', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('event_id', 36);
            $table->string('name', 255);
            $table->enum('type', ['public', 'private'])->default('public');
            $table->string('created_by', 36);
            $table->timestamps();
            
            $table->foreign('event_id')->references('id')->on('events')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('cascade');
            
            $table->index('event_id');
            $table->index('type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chat_rooms');
    }
};
