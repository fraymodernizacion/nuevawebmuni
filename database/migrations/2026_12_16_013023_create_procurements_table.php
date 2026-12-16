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
        Schema::create('procurements', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 60);
            $table->string('number', 60);
            $table->unique(['kind', 'number']);
            $table->text('subject');
            $table->string('status', 40);
            $table->date('issued_on');
            $table->string('opening', 16)->nullable();
            $table->string('budget')->nullable();
            $table->string('record')->nullable();
            $table->string('reference')->nullable();
            $table->string('authority')->nullable();
            $table->string('department')->nullable();
            $table->text('visit')->nullable();
            $table->text('submission')->nullable();
            $table->text('result')->nullable();
            $table->json('documents')->nullable();
            $table->boolean('published')->default(false);
            $table->index(['published', 'issued_on']);
            $table->timestamps();
        });
        DB::table('procurements')->insert([
            'kind' => 'Licitación pública', 'number' => '02/2026', 'status' => 'Recepción de ofertas', 'issued_on' => '2026-08-10', 'opening' => '2026-08-18T10:00',
            'subject' => 'Concesión del kiosco/cantina del Parque Botánico - San Antonio - Fray Mamerto Esquiú',
            'reference' => 'IF-2026-00029998-MUNIFMESQ-DC%SH',
            'record' => 'EX-2026-00029498-MUNIFMESQ-DA#SH',
            'department' => 'Secretaría de Producción y Ambiente',
            'visit' => 'Del 10 al 14 de agosto de 2026',
            'documents' => json_encode(['terms' => '/assets/contrataciones/pliego-licitacion-publica-02-2026-kiosco-cantina-parque-botanico.pdf'], JSON_THROW_ON_ERROR),
            'published' => true,
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('procurements');
    }
};
