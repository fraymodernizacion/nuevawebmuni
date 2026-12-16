<?php

namespace App\Models;

use Database\Factories\ProcurementFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Procurement extends Model
{
    /** @use HasFactory<ProcurementFactory> */
    use HasFactory;

    public const KINDS = ['Licitación pública', 'Licitación privada', 'Concurso de precios', 'Contratación directa'];

    public const STATUSES = ['Recepción de ofertas', 'En evaluación', 'Finalizada', 'Suspendida', 'Cancelada'];

    public const DOCUMENTS = ['terms' => 'Pliego de bases y condiciones', 'report' => 'Informe técnico', 'act' => 'Acto administrativo', 'annex' => 'Documento complementario'];

    protected $fillable = ['kind', 'number', 'subject', 'issued_on', 'opening', 'budget', 'status', 'record', 'reference', 'authority', 'department', 'visit', 'submission', 'result', 'published', 'documents'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['documents' => 'array', 'published' => 'boolean'];
    }
}
