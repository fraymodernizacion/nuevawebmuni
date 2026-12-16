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
            $table->string('legacy_id')->nullable()->unique();
            $table->boolean('forced_full')->default(false);
        });
        Schema::table('workshop_registrations', function (Blueprint $table): void {
            $table->unsignedBigInteger('user_id')->nullable()->change();
            $table->string('legacy_key', 64)->nullable()->unique();
        });
        Schema::table('workshop_attendances', function (Blueprint $table): void {
            $table->unsignedBigInteger('recorded_by')->nullable()->change();
        });
    }

    public function down(): void
    {
        if (DB::table('workshops')->whereNotNull('legacy_id')->orWhere('forced_full', true)->exists()) {
            throw new RuntimeException('Hay talleres importados o cupos cerrados manualmente. La reversión perdería información.');
        }
        Schema::table('workshop_attendances', function (Blueprint $table): void {
            $table->unsignedBigInteger('recorded_by')->nullable(false)->change();
        });
        Schema::table('workshop_registrations', function (Blueprint $table): void {
            $table->dropUnique(['legacy_key']);
            $table->dropColumn('legacy_key');
            $table->unsignedBigInteger('user_id')->nullable(false)->change();
        });
        Schema::table('workshops', function (Blueprint $table): void {
            $table->dropUnique(['legacy_id']);
            $table->dropColumn(['legacy_id', 'forced_full']);
        });
    }
};
