<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_broadcasts', function (Blueprint $table) {
            $table->string('id', 36)->primary();
            $table->string('admin_id', 36);
            $table->string('title', 255);
            $table->text('message');
            $table->enum('broadcast_type', ['all_users', 'organizers', 'event_attendees', 'all_event_attendees', 'custom'])->default('all_users');
            $table->string('target_event_id', 36)->nullable();
            $table->text('target_user_ids')->nullable(); // JSON array
            $table->string('notification_type', 100)->default('admin_broadcast');
            $table->text('data')->nullable(); // JSON
            $table->enum('status', ['sending', 'completed', 'failed'])->default('sending');
            $table->integer('total_recipients')->nullable();
            $table->integer('success_count')->nullable();
            $table->integer('failure_count')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();
            
            $table->foreign('admin_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('target_event_id')->references('id')->on('events')->onDelete('set null');
            $table->index('admin_id');
            $table->index('broadcast_type');
            $table->index('status');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_broadcasts');
    }
};
