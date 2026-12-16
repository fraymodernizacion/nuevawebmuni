<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('portal_procedures')->insert(['key' => 'talleres', 'status' => 'published', 'position' => 30, 'featured' => true, 'draft_fields' => '[]', 'published_fields' => '[]']);
    }

    public function down(): void
    {
        DB::table('portal_procedures')->where('key', 'talleres')->delete();
    }
};
