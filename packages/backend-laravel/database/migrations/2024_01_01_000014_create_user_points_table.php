<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_points', function (Blueprint $table) {
            $table->string('user_id', 36)->primary();
            $table->integer('points')->default(0);
            $table->integer('level')->default(1);
            $table->integer('lifetime_points')->default(0);
            $table->integer('points_expiring_soon')->default(0);
            $table->timestamp('last_updated')->useCurrent();
            $table->timestamps();
            
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->index('points');
            $table->index('level');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_points');
    }
};
