<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_fees', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('country_code', 3)->unique();
            $table->string('country_name', 100);
            $table->decimal('percentage', 5, 2)->default(0.00);
            $table->decimal('flat_amount', 10, 2)->default(0.00);
            $table->string('currency', 3)->default('NGN');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            
            $table->index('country_code');
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_fees');
    }
};
