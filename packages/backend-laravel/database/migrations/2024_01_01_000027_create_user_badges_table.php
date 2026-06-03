<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_badges', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('user_id', 36);
            $table->string('badge_type', 100);
            $table->timestamp('earned_at')->useCurrent();
            
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->unique(['user_id', 'badge_type'], 'unique_user_badge');
            $table->index('user_id');
            $table->index('badge_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_badges');
    }
};
