<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ticket_purchases', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('user_id', 36);
            $table->string('event_id', 36);
            $table->string('ticket_id', 36);
            $table->integer('quantity');
            $table->decimal('total_amount', 10, 2);
            $table->enum('status', ['pending', 'paid', 'cancelled', 'refunded'])->default('pending');
            $table->text('qr_code')->nullable();
            $table->timestamp('qr_code_expiry')->nullable();
            $table->string('transaction_id', 255)->nullable();
            $table->timestamps();
            
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('event_id')->references('id')->on('events')->onDelete('cascade');
            $table->foreign('ticket_id')->references('id')->on('tickets')->onDelete('cascade');
            
            $table->index('user_id');
            $table->index('event_id');
            $table->index('transaction_id');
            $table->index('status');
            $table->index('qr_code_expiry');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_purchases');
    }
};
