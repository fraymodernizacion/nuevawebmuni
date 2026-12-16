<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('website_sections', function (Blueprint $table): void {
            $table->string('key')->primary();
            $table->json('items')->nullable();
            $table->unsignedInteger('revision')->default(0);
            $table->timestamps();
        });
        foreach (array_keys(json_decode(file_get_contents(database_path('seeders/website.json')), true, flags: JSON_THROW_ON_ERROR)) as $key) {
            DB::table('website_sections')->insert(['key' => $key, 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('website_sections');
    }
};
