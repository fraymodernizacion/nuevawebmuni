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
        $schema = Schema::connection($this->getConnection());
        $schema->table('colony_seasons', function (Blueprint $table): void {
            $table->json('venue_options')->nullable();
        });
        $schema->table('colony_registrations', function (Blueprint $table): void {
            $table->string('status', 12)->default('confirmed');
            $table->string('team', 60)->nullable();
            $table->unsignedBigInteger('teacher_id')->nullable();
            $table->index(['year', 'status', 'location'], 'colony_queue');
        });
        $schema->create('colony_events', function (Blueprint $table): void {
            $table->id();
            $table->integer('year')->index();
            $table->unsignedBigInteger('registration_id')->nullable();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('action');
            $table->text('details')->nullable();
            $table->timestamp('created_at');
        });
    }

    public function down(): void
    {
        $schema = Schema::connection($this->getConnection());
        $schema->dropIfExists('colony_events');
        $schema->table('colony_registrations', function (Blueprint $table): void {
            $table->dropIndex('colony_queue');
            $table->dropColumn(['status', 'team', 'teacher_id']);
        });
        $schema->table('colony_seasons', fn (Blueprint $table) => $table->dropColumn('venue_options'));
    }
};
