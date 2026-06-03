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
        Schema::create('events', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('organizer_id', 36);
            $table->string('title', 255);
            $table->text('description');
            $table->string('venue', 255);
            $table->decimal('location_latitude', 10, 8);
            $table->decimal('location_longitude', 11, 8);
            $table->string('location_address', 500);
            $table->string('location_city', 100);
            $table->string('location_state', 100);
            $table->string('location_country', 100);
            $table->dateTime('start_date');
            $table->dateTime('end_date');
            $table->string('cover_image_url', 500)->nullable();
            $table->string('category_id', 36);
            $table->json('tags')->nullable();
            $table->boolean('is_featured')->default(false);
            $table->enum('commission_paid_by', ['attendee', 'organizer'])->default('attendee');
            $table->enum('status', ['draft', 'published', 'cancelled', 'completed'])->default('draft');
            $table->timestamps();
            
            $table->foreign('organizer_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('category_id')->references('id')->on('categories')->onDelete('restrict');
            
            $table->index('organizer_id');
            $table->index('category_id');
            $table->index('status');
            $table->index('start_date');
            $table->index(['location_latitude', 'location_longitude']);
            $table->index('is_featured');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
