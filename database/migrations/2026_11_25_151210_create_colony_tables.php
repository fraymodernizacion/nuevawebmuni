<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function getConnection(): ?string
    {
        return config('colonies.connection');
    }

    public function up(): void
    {
        Schema::connection($this->getConnection())->create('colony_seasons', function (Blueprint $table): void {
            $table->id();
            $table->unsignedSmallInteger('year')->unique();
            $table->boolean('enabled')->default(false);
            $table->date('registration_opens')->nullable();
            $table->date('registration_closes')->nullable();
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->unsignedInteger('evita_capacity')->default(0);
            $table->unsignedInteger('campo_capacity')->default(0);
            $table->timestamps();
        });

        Schema::connection($this->getConnection())->create('colony_registrations', function (Blueprint $table): void {
            $table->id();
            $table->unsignedSmallInteger('year');
            $table->string('location', 10);
            $table->char('child_key', 64);
            $table->char('guardian_key', 64)->nullable();
            $table->char('email_key', 64)->nullable();
            $table->string('reference', 20);
            $table->unsignedSmallInteger('age')->nullable();
            $table->string('assigned_days', 10)->nullable();
            $table->string('source', 10);
            $table->text('data');
            $table->timestamps();
            $table->unique(['year', 'child_key']);
            $table->index(['year', 'guardian_key', 'email_key']);
            $table->index(['year', 'location']);
        });

        Schema::connection($this->getConnection())->create('colony_attendances', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('colony_registration_id')->constrained()->cascadeOnDelete();
            $table->date('attended_on')->index();
            $table->unsignedBigInteger('recorded_by')->nullable();
            $table->timestamps();
            $table->unique(['colony_registration_id', 'attended_on']);
        });
    }

    public function down(): void
    {
        Schema::connection($this->getConnection())->dropIfExists('colony_attendances');
        Schema::connection($this->getConnection())->dropIfExists('colony_registrations');
        Schema::connection($this->getConnection())->dropIfExists('colony_seasons');
    }
};
