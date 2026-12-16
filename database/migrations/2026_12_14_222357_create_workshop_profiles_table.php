<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workshop_profiles', function (Blueprint $table): void {
            $table->id();
            $table->string('participant_key', 64)->index();
            $table->string('owner_key', 64)->nullable()->index();
            $table->unique(['owner_key', 'participant_key']);
            $table->string('source', 30);
            $table->longText('data');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workshop_profiles');
    }
};
