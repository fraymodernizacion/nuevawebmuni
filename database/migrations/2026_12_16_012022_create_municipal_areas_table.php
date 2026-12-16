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
        Schema::create('municipal_areas', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->unsignedInteger('sort_order');
            $table->json('people');
            $table->string('photo')->nullable();
            $table->text('description')->nullable();
            $table->boolean('featured')->default(false);
            $table->boolean('published')->default(false);
            $table->timestamps();
        });
        $areas = json_decode(file_get_contents(database_path('seeders/municipal-areas.json')), true, flags: JSON_THROW_ON_ERROR);
        foreach ($areas as $area) {
            $area['people'] = json_encode($area['people'], JSON_THROW_ON_ERROR);
            DB::table('municipal_areas')->insert($area);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('municipal_areas');
    }
};
