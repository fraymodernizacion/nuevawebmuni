<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('portal_procedures', function (Blueprint $table): void {
            $table->string('key', 32)->primary();
            $table->string('status', 12);
            $table->boolean('featured');
            $table->unsignedSmallInteger('position');
            $table->unsignedInteger('revision')->default(1);
            $table->unsignedInteger('form_version')->default(1);
            $table->json('draft_fields');
            $table->json('published_fields');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('portal_procedures');
    }
};
