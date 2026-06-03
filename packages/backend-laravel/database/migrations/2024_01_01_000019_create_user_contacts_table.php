<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_contacts', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('user_id', 36);
            $table->string('hashed_phone_number', 255);
            $table->string('contact_name', 255)->nullable();
            $table->boolean('is_matched')->default(false);
            $table->string('matched_user_id', 36)->nullable();
            $table->timestamp('synced_at')->useCurrent();
            $table->timestamp('last_matched_at')->nullable();
            
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('matched_user_id')->references('id')->on('users')->onDelete('set null');
            $table->unique(['user_id', 'hashed_phone_number'], 'unique_user_contact');
            
            $table->index('user_id');
            $table->index('hashed_phone_number');
            $table->index('matched_user_id');
            $table->index('is_matched');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_contacts');
    }
};
