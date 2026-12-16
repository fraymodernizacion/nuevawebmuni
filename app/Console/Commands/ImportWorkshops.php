<?php

namespace App\Console\Commands;

use App\Services\WorkshopImporter;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('talleres:importar-2026 {archivo : Planilla XLSX original} {--dry-run : Validar sin guardar} {--solo-portadas : Cargar fotos e íconos pendientes sin tocar las inscripciones}')]
#[Description('Importa talleres, fichas, inscripciones y asistencias de 2026 sin reemplazar cambios municipales.')]
class ImportWorkshops extends Command
{
    public function handle(WorkshopImporter $importer): int
    {
        try {
            $stats = $importer->import($this->argument('archivo'), $this->option('dry-run'), $this->option('solo-portadas'));
        } catch (\Throwable $error) {
            $this->error($error instanceof \RuntimeException && $error::class === \RuntimeException::class ? $error->getMessage() : 'No se pudo completar la importación. Revisá el formato del archivo y la base de datos. Línea '.$error->getLine().' de '.class_basename($error));

            return self::FAILURE;
        }
        $this->table(['Resultado', 'Cantidad'], collect($stats)->map(fn (int $value, string $label): array => [$label, $value])->values()->all());

        return self::SUCCESS;
    }
}
