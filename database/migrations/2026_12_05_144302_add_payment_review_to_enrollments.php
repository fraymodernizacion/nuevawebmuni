<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('enrollments', function (Blueprint $table): void {
            $table->string('payment_review_status', 24)->nullable();
            $table->string('payment_review_reason', 500)->nullable();
            $table->index(['cycle', 'payment_review_status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('enrollments', function (Blueprint $table): void {
            $table->dropIndex(['cycle', 'payment_review_status']);
            $table->dropColumn(['payment_review_status', 'payment_review_reason']);
        });
    }
};
