<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('otps', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('email', 255);
            $table->string('code', 6);
            $table->enum('purpose', ['forgot-password', 'verify-email']);
            $table->timestamp('expires_at');
            $table->boolean('verified')->default(false);
            $table->timestamps();
            
            $table->index(['email', 'purpose']);
            $table->index('expires_at');
            $table->index('verified');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('otps');
    }
};
