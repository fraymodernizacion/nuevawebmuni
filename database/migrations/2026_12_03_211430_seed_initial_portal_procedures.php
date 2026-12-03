<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('portal_procedures')->insert([
            ['key' => 'colonias', 'status' => 'published', 'featured' => true, 'position' => 10, 'draft_fields' => '[]', 'published_fields' => '[]'],
            ['key' => 'escuela', 'status' => 'published', 'featured' => true, 'position' => 20, 'draft_fields' => '[]', 'published_fields' => '[]'],
        ]);
    }

    public function down(): void
    {
        DB::table('portal_procedures')->whereIn('key', ['colonias', 'escuela'])->delete();
    }
};
