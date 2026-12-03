<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function getConnection(): ?string
    {
        return config('colonies.connection');
    }

    public function up(): void
    {
        Schema::connection($this->getConnection())->table('colony_attendances', function (Blueprint $table): void {
            $table->string('location', 10)->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection($this->getConnection())->table('colony_attendances', function (Blueprint $table): void {
            $table->dropColumn('location');
        });
    }
};
