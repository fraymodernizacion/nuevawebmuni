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
        Schema::create('official_bulletins', function (Blueprint $table) {
            $table->id();
            $table->string('number', 50)->unique();
            $table->date('issued_on')->index();
            $table->string('title')->nullable();
            $table->string('path');
            $table->boolean('published')->default(false);
            $table->timestamps();
        });
        $issues = [];
        for ($year = 2016; $year <= 2026; $year++) {
            for ($month = 1; $month <= ($year === 2026 ? 8 : 12); $month++) {
                $issues[] = ['number' => sprintf('%02d-%d', $month, $year), 'issued_on' => sprintf('%d-%02d-01', $year, $month), 'path' => sprintf('/assets/boletin-oficial/boletin-oficial-%d-%02d.pdf', $year, $month), 'published' => true];
            }
        }
        DB::table('official_bulletins')->insert($issues);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('official_bulletins');
    }
};
