<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Drop existing users table if it exists (from Laravel default migration)
        Schema::dropIfExists('users');
        
        Schema::create('users', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('email', 255)->unique();
            $table->string('password_hash', 255);
            $table->string('name', 255);
            $table->enum('role', ['attendee', 'organizer', 'admin'])->default('attendee');
            $table->string('avatar', 500)->nullable();
            $table->string('fcm_token', 500)->nullable();
            $table->boolean('email_verified')->default(false);
            $table->boolean('two_factor_enabled')->default(false);
            $table->string('two_factor_secret', 255)->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('street', 255)->nullable();
            $table->string('town', 100)->nullable();
            $table->string('country', 100)->nullable();
            $table->string('state', 100)->nullable();
            $table->json('interests')->nullable();
            $table->boolean('login_alerts_enabled')->default(true);
            $table->decimal('location_latitude', 10, 8)->nullable();
            $table->decimal('location_longitude', 11, 8)->nullable();
            $table->timestamp('location_updated_at')->nullable();
            $table->boolean('location_sharing_enabled')->default(false);
            $table->boolean('contacts_sync_enabled')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            
            $table->index('email');
            $table->index('role');
            $table->index('created_at');
            $table->index('phone');
            $table->index('country');
            $table->index('state');
            $table->index('contacts_sync_enabled');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
