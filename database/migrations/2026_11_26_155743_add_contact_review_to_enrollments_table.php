<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('enrollments', function (Blueprint $table): void {
            $table->text('contact_profile')->nullable();
            $table->json('contact_changes')->nullable();
            $table->timestamp('contact_reviewed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('enrollments', function (Blueprint $table): void {
            $table->dropColumn(['contact_profile', 'contact_changes', 'contact_reviewed_at']);
        });
    }
};
