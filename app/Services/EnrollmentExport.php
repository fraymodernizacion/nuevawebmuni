<?php

namespace App\Services;

use App\Models\Enrollment;
use Illuminate\Database\Eloquent\Builder;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use ZipArchive;

final class EnrollmentExport
{
    /** @param Builder<Enrollment> $query */
    public function download(Builder $query, bool $hidePlacement): StreamedResponse
    {
        return response()->streamDownload(function () use ($query, $hidePlacement): void {
            $file = tmpfile();
            if (! $file) {
                throw new RuntimeException('No se pudo iniciar la exportación.');
            }
            try {
                $path = stream_get_meta_data($file)['uri'];
                $zip = new ZipArchive;
                if ($zip->open($path, ZipArchive::OVERWRITE) !== true) {
                    throw new RuntimeException('No se pudo crear la planilla.');
                }
                $ns = 'http://schemas.openxmlformats.org';
                $sheet = "$ns/spreadsheetml/2006/main";
                $relations = "$ns/officeDocument/2006/relationships";
                $package = "$ns/package/2006/relationships";
                $type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
                $zip->addFromString('[Content_Types].xml', "<Types xmlns=\"$ns/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"$type.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"$type.worksheet+xml\"/></Types>");
                $zip->addFromString('_rels/.rels', "<Relationships xmlns=\"$package\"><Relationship Id=\"rId1\" Type=\"$relations/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
                $zip->addFromString('xl/workbook.xml', "<workbook xmlns=\"$sheet\" xmlns:r=\"$relations\"><sheets><sheet name=\"Padrón\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>");
                $zip->addFromString('xl/_rels/workbook.xml.rels', "<Relationships xmlns=\"$package\"><Relationship Id=\"rId1\" Type=\"$relations/worksheet\" Target=\"worksheets/sheet1.xml\"/></Relationships>");
                $xml = "<worksheet xmlns=\"$sheet\"><sheetViews><sheetView workbookViewId=\"0\"><pane ySplit=\"1\" topLeftCell=\"A2\" state=\"frozen\"/></sheetView></sheetViews><cols><col min=\"1\" max=\"9\" width=\"26\" customWidth=\"1\"/></cols><sheetData>";
                $xml .= $this->row(['Alumno', 'DNI', 'Curso', ...($hidePlacement ? [] : ['Modalidad']), 'DNI tutor', 'Teléfono', 'Pre inscripción', 'Libre Deuda', 'Pago']);
                $lastColumn = $hidePlacement ? 'H' : 'I';
                $count = 1;
                foreach ($query->lazy(250) as $entry) {
                    $count++;
                    $xml .= $this->row([$entry->student_name, $entry->student_dni, $entry->course(), ...($hidePlacement ? [] : [$entry->awaitingFirstYearPlacement() ? null : (Enrollment::MODALITIES[$entry->modality] ?? null)]), $entry->guardian_dni, $entry->guardian_phone, $entry->submitted_at ? 'Recibida' : 'Pendiente', $this->status($entry->debt_review_status, $entry->debt_path), $this->status($entry->payment_review_status, $entry->payment_path)]);
                }
                $zip->addFromString('xl/worksheets/sheet1.xml', $xml."</sheetData><autoFilter ref=\"A1:{$lastColumn}{$count}\"/></worksheet>");
                if (! $zip->close()) {
                    throw new RuntimeException('No se pudo completar la planilla.');
                }
                readfile($path);
            } finally {
                fclose($file);
                if (isset($path) && is_file($path)) {
                    unlink($path);
                }
            }
        }, 'padron-'.EducationCalendar::CYCLE.'.xlsx', ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }

    private function status(?string $status, ?string $path): string
    {
        return match ($status) {
            Enrollment::PAYMENT_APPROVED => 'Aprobado',
            Enrollment::PAYMENT_CORRECTION => 'A corregir',
            default => $path ? 'Por revisar' : 'Sin archivo',
        };
    }

    /** @param list<string|null> $values */
    private function row(array $values): string
    {
        $xml = '<row>';
        foreach ($values as $value) {
            $xml .= '<c t="inlineStr"><is><t>'.htmlspecialchars($value ?? '', ENT_XML1 | ENT_DISALLOWED | ENT_SUBSTITUTE, 'UTF-8').'</t></is></c>';
        }

        return $xml.'</row>';
    }
}
