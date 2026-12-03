<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enrollments', function (Blueprint $table): void {
            $table->id();
            $table->uuid('reference')->unique();
            $table->unsignedSmallInteger('cycle');
            $table->string('student_dni', 8);
            $table->string('student_name', 160);
            $table->string('guardian_dni', 8);
            $table->string('alternate_guardian_dni', 8)->nullable();
            $table->string('guardian_phone', 35)->nullable();
            $table->string('level', 12)->nullable();
            $table->unsignedTinyInteger('grade')->nullable();
            $table->string('modality', 8)->nullable();
            $table->string('source', 12);
            $table->string('prior_reference', 100)->nullable();
            $table->string('debt_path')->nullable();
            $table->string('payment_path')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('modality_chosen_at')->nullable();
            $table->timestamps();
            $table->unique(['cycle', 'student_dni']);
            $table->index(['cycle', 'guardian_dni']);
            $table->index(['cycle', 'alternate_guardian_dni']);
        });

        Schema::create('modality_quotas', function (Blueprint $table): void {
            $table->unsignedSmallInteger('cycle');
            $table->string('modality', 8);
            $table->unsignedTinyInteger('reserved')->default(0);
            $table->primary(['cycle', 'modality']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('modality_quotas');
        Schema::dropIfExists('enrollments');
    }
};
