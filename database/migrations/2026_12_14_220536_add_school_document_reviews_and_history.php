<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('enrollments', function (Blueprint $table): void {
            $table->string('debt_review_status', 32)->nullable();
            $table->string('debt_review_reason', 500)->nullable();
            $table->index(['cycle', 'debt_review_status']);
        });

        Schema::create('enrollment_history', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('enrollment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor');
            $table->string('action');
            $table->longText('details');
            $table->timestamp('created_at');
            $table->index(['enrollment_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enrollment_history');
        Schema::table('enrollments', function (Blueprint $table): void {
            $table->dropIndex(['cycle', 'debt_review_status']);
            $table->dropColumn(['debt_review_status', 'debt_review_reason']);
        });
    }
};
