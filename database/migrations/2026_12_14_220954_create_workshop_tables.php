<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workshops', function (Blueprint $table): void {
            $table->id();
            $table->string('name')->index();
            $table->text('description')->nullable();
            $table->string('venue');
            $table->string('schedule');
            $table->string('instructor')->nullable();
            $table->unsignedTinyInteger('min_age');
            $table->unsignedTinyInteger('max_age')->nullable();
            $table->unsignedInteger('capacity')->nullable();
            $table->boolean('open');
            $table->timestamps();
        });
        Schema::create('workshop_registrations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('workshop_id')->constrained();
            $table->foreignId('user_id')->index()->constrained();
            $table->uuid('reference')->unique();
            $table->string('participant_key', 64)->nullable();
            $table->unique(['workshop_id', 'participant_key']);
            $table->longText('data');
            $table->timestamps();
        });
        Schema::create('workshop_attendances', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('registration_id')->constrained('workshop_registrations');
            $table->date('attended_on');
            $table->foreignId('recorded_by')->constrained('users');
            $table->unique(['registration_id', 'attended_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workshop_attendances');
        Schema::dropIfExists('workshop_registrations');
        Schema::dropIfExists('workshops');
    }
};
