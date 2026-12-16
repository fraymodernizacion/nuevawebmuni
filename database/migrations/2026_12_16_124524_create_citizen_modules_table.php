<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('citizen_modules', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->boolean('enabled')->default(true);
            $table->timestamps();
        });
        foreach (['intake', 'lighting', 'tracking'] as $key) {
            DB::table('citizen_modules')->insert(['key' => $key, 'enabled' => true, 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('citizen_modules');
    }
};
