<?php

namespace App\Console\Commands;

use App\Models\ColonyRegistration;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Throwable;

#[Signature('municipio:importar-padrones {archivo? : Paquete cifrado de los tres módulos}')]
#[Description('Respalda SQLite y carga Escuela 2027, Colonias y Talleres 2026 en una transacción.')]
class ImportMunicipalRecords extends Command
{
    private const array IMPORTS = [
        'escuela-2027.csv' => ['educacion:importar-padron', 'csv'],
        'colonias-inscriptos.csv' => ['colonias:importar-2026', 'csv'],
        'colonias-asistencias.csv' => ['colonias:importar-asistencias-2026', 'csv'],
        'talleres-2026.xlsx' => ['talleres:importar-2026', 'archivo'],
    ];

    public function handle(): int
    {
        $path = $this->argument('archivo') ?: storage_path('app/private/padrones-2027.fme');
        if (! is_file($path) || ! is_readable($path) || ! extension_loaded('sodium') || ! extension_loaded('zip')) {
            $this->error('Verificá el paquete cifrado y las extensiones sodium y zip.');

            return self::FAILURE;
        }
        $db = DB::connection();
        if ($db->getDriverName() !== 'sqlite' || (new ColonyRegistration)->getConnection() !== $db) {
            $this->error('Se requiere una única conexión SQLite para los tres módulos.');

            return self::FAILURE;
        }

        $key = trim((string) $this->secret('Clave de importación', false));
        $payload = file_get_contents($path);
        $offset = SODIUM_CRYPTO_SECRETBOX_NONCEBYTES;
        $plain = strlen($key) === 64 && ctype_xdigit($key) && strlen($payload) > $offset
            ? sodium_crypto_secretbox_open(substr($payload, $offset), substr($payload, 0, $offset), hex2bin($key))
            : false;
        if ($plain === false) {
            $this->error('Clave incorrecta o paquete dañado.');

            return self::FAILURE;
        }

        $folder = storage_path('app/private/import-'.bin2hex(random_bytes(10)));
        if (! mkdir($folder, 0700)) {
            return self::FAILURE;
        }
        $stage = 'preparar archivos';
        try {
            $files = json_decode($plain, true, 4, JSON_THROW_ON_ERROR);
            foreach (array_keys(self::IMPORTS) as $name) {
                $bytes = base64_decode($files[$name] ?? '', true);
                if (! $bytes || file_put_contents($folder.'/'.$name, $bytes) !== strlen($bytes)) {
                    throw new RuntimeException;
                }
            }

            $stage = 'respaldar SQLite';
            if ($db->getDatabaseName() !== ':memory:') {
                $backup = storage_path('app/private/respaldo-'.now()->format('Ymd-His').'-'.bin2hex(random_bytes(5)));
                if (! mkdir($backup, 0700)) {
                    throw new RuntimeException;
                }
                $db->statement('VACUUM INTO ?', [$backup.'/database.sqlite']);
                $this->info('Respaldo previo: '.$backup.'/database.sqlite');
            }

            $db->transaction(function () use ($folder, &$stage): void {
                foreach (self::IMPORTS as $name => [$command, $argument]) {
                    $stage = $command;
                    $params = [$argument => $folder.'/'.$name];
                    if ($command === 'educacion:importar-padron') {
                        $params['--solo-nuevos'] = true;
                    }
                    if ($this->call($command, $params) !== self::SUCCESS) {
                        throw new RuntimeException;
                    }
                }
            });
        } catch (Throwable) {
            $this->error("Falló la carga en {$stage}. No se confirmaron cambios.");

            return self::FAILURE;
        } finally {
            foreach (array_keys(self::IMPORTS) as $name) {
                if (is_file($folder.'/'.$name)) {
                    unlink($folder.'/'.$name);
                }
            }
            rmdir($folder);
        }

        $this->info('Importación completada.');

        return self::SUCCESS;
    }
}
