<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workshop_registrations', function (Blueprint $table): void {
            $table->string('responsible_key', 64)->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('workshop_registrations', function (Blueprint $table): void {
            $table->dropIndex(['responsible_key']);
            $table->dropColumn('responsible_key');
        });
    }
};
