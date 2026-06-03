<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wallet_transactions', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('wallet_id', 36);
            $table->string('user_id', 36);
            $table->enum('type', ['credit', 'debit']);
            $table->decimal('amount', 10, 2);
            $table->decimal('balance_before', 10, 2);
            $table->decimal('balance_after', 10, 2);
            $table->enum('transaction_type', [
                'deposit', 'withdrawal', 'ticket_purchase', 'airtime_purchase', 
                'data_purchase', 'sms_campaign', 'featured_event', 'subscription', 
                'refund', 'ticket_sale', 'commission'
            ]);
            $table->string('reference_id', 36)->nullable();
            $table->text('description')->nullable();
            $table->enum('status', ['pending', 'completed', 'failed', 'cancelled'])->default('pending');
            $table->string('payment_reference', 255)->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
            
            $table->foreign('wallet_id')->references('id')->on('wallets')->onDelete('cascade');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->index('wallet_id');
            $table->index('user_id');
            $table->index('type');
            $table->index('transaction_type');
            $table->index('status');
            $table->index('created_at');
            $table->index('reference_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wallet_transactions');
    }
};
