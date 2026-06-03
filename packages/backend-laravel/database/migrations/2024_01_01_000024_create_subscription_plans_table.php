<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subscription_plans', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('name', 100)->unique();
            $table->enum('plan_type', ['free', 'premium'])->default('free');
            $table->enum('billing_period', ['monthly', 'biannually', 'annually', 'lifetime'])->nullable();
            $table->decimal('amount', 10, 2)->default(0.00);
            $table->text('description')->nullable();
            $table->json('features')->nullable();
            $table->json('restrictions')->nullable();
            $table->boolean('is_active')->default(true);
            $table->boolean('is_default')->default(false);
            $table->integer('display_order')->default(0);
            $table->timestamps();
            
            $table->index('plan_type');
            $table->index('billing_period');
            $table->index('is_active');
            $table->index('is_default');
            $table->index('display_order');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subscription_plans');
    }
};
