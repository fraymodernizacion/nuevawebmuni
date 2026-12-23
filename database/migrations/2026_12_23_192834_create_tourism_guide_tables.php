<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tourism_revisions', function (Blueprint $table): void {
            $table->id();
            $table->string('section', 20);
            $table->json('payload');
            $table->unsignedBigInteger('recorded_at');
            $table->index(['section', 'id']);
        });

        Schema::create('tourism_visits', function (Blueprint $table): void {
            $table->id();
            $table->string('type', 12);
            $table->string('device', 7);
            $table->string('target', 80)->nullable();
            $table->string('label', 120)->nullable();
            $table->timestamp('created_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tourism_visits');
        Schema::dropIfExists('tourism_revisions');
    }
};
