<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ticket_scans', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('purchase_id', 36);
            $table->string('scanner_id', 36);
            $table->timestamp('scanned_at')->useCurrent();
            $table->enum('status', ['valid', 'invalid', 'duplicate'])->default('valid');
            $table->decimal('location_latitude', 10, 8)->nullable();
            $table->decimal('location_longitude', 11, 8)->nullable();
            $table->text('notes')->nullable();
            
            $table->foreign('purchase_id')->references('id')->on('ticket_purchases')->onDelete('cascade');
            $table->foreign('scanner_id')->references('id')->on('users')->onDelete('cascade');
            $table->index('purchase_id');
            $table->index('scanned_at');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_scans');
    }
};
