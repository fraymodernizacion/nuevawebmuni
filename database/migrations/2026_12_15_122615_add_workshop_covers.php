<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workshops', function (Blueprint $table): void {
            $table->string('icon', 40)->nullable();
            $table->string('cover_hash', 64)->nullable();
        });
        Schema::create('workshop_covers', function (Blueprint $table): void {
            $table->foreignId('workshop_id')->primary()->constrained()->cascadeOnDelete();
            $table->string('mime', 32);
            $table->longText('content');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workshop_covers');
        Schema::table('workshops', function (Blueprint $table): void {
            $table->dropColumn(['icon', 'cover_hash']);
        });
    }
};
