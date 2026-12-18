<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workshops', function (Blueprint $table): void {
            $table->boolean('visible')->default(true);
        });
        Schema::table('workshop_registrations', function (Blueprint $table): void {
            $table->unsignedSmallInteger('season')->default(2027);
            $table->unique(['workshop_id', 'season', 'participant_key'], 'workshop_season_participant_unique');
            $table->index(['participant_key', 'season']);
        });
        DB::table('workshop_registrations')->whereNotNull('legacy_key')->update(['season' => 2026]);
        Schema::table('workshop_registrations', function (Blueprint $table): void {
            $table->dropUnique(['workshop_id', 'participant_key']);
        });
    }

    public function down(): void
    {
        if (DB::table('workshop_registrations')->select(['workshop_id', 'participant_key'])->whereNotNull('participant_key')->groupBy('workshop_id', 'participant_key')->havingRaw('COUNT(*) > 1')->exists()) {
            throw new RuntimeException('Hay participantes en más de una temporada. La restricción anterior impediría conservar sus inscripciones.');
        }
        Schema::table('workshop_registrations', function (Blueprint $table): void {
            $table->unique(['workshop_id', 'participant_key']);
            $table->dropUnique('workshop_season_participant_unique');
            $table->dropIndex(['participant_key', 'season']);
            $table->dropColumn('season');
        });
        Schema::table('workshops', fn (Blueprint $table) => $table->dropColumn('visible'));
    }
};
