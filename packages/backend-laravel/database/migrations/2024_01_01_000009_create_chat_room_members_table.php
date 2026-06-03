<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chat_room_members', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('chat_room_id', 36);
            $table->string('user_id', 36);
            $table->timestamp('joined_at')->useCurrent();
            
            $table->foreign('chat_room_id')->references('id')->on('chat_rooms')->onDelete('cascade');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->unique(['chat_room_id', 'user_id'], 'unique_chat_room_member');
            
            $table->index('chat_room_id');
            $table->index('user_id');
            $table->index('joined_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chat_room_members');
    }
};
