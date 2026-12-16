<?php

namespace App\Services\Inventory;

use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Services\ExcelReader;
use App\Support\InventoryItemCategories;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class InventoryExcelImporter
{
    public function __construct(private ExcelReader $reader) {}

    /**
     * @return array{items:int,movements:int}
     */
    public function import(string $path): array
    {
        $this->ensureFileExists($path);

        $rows = $this->reader->sheets($path, 'CONTROL DE INVENTARIO')['CONTROL DE INVENTARIO'];

        $itemsImported = 0;
        $movementsImported = 0;

        DB::transaction(function () use ($rows, $path, &$itemsImported, &$movementsImported): void {
            foreach ($rows as $rowNumber => $row) {
                if ($rowNumber < 6) {
                    continue;
                }

                $code = $this->normalizeText($row['A'] ?? null);
                $name = $this->normalizeText($row['B'] ?? null);

                if ($code === '' && $name === '') {
                    continue;
                }

                if ($code === '' || $name === '') {
                    continue;
                }

                $currentStock = $this->number($row['F'] ?? $row['C'] ?? null);
                $minimumStock = $this->number($row['G'] ?? null);

                $item = InventoryItem::query()->firstOrNew(['code' => $code]);
                $previousStock = (float) ($item->current_stock ?? 0);

                $item->fill([
                    'category_code' => $this->categoryCode($code),
                    'name' => $name,
                    'description' => null,
                    'unit' => 'unidad',
                    'current_stock' => $currentStock,
                    'minimum_stock' => $minimumStock,
                    'qr_value' => $code,
                    'source_sheet' => 'CONTROL DE INVENTARIO',
                    'source_row' => $rowNumber,
                    'active' => true,
                ]);

                $item->save();
                $itemsImported++;

                if (abs($currentStock - $previousStock) < 0.0001) {
                    continue;
                }

                InventoryMovement::create([
                    'inventory_item_id' => $item->id,
                    'movement_type' => $item->wasRecentlyCreated ? 'initial_import' : 'import_adjustment',
                    'quantity' => abs($currentStock - $previousStock),
                    'stock_before' => $previousStock,
                    'stock_after' => $currentStock,
                    'description' => 'Importado desde Excel',
                    'metadata' => [
                        'source_file' => basename($path),
                        'sheet' => 'CONTROL DE INVENTARIO',
                        'row' => $rowNumber,
                    ],
                ]);
                $movementsImported++;
            }
        });

        return [
            'items' => $itemsImported,
            'movements' => $movementsImported,
        ];
    }

    private function ensureFileExists(string $path): void
    {
        if (! is_file($path)) {
            throw new RuntimeException("No se encontro el archivo: {$path}");
        }
    }

    private function categoryCode(string $code): ?string
    {
        return InventoryItemCategories::codes()
            ->first(fn (string $categoryCode): bool => str_starts_with($code, "{$categoryCode}-"));
    }

    private function normalizeText(mixed $value): string
    {
        return trim((string) $value);
    }

    private function number(mixed $value): float
    {
        $text = trim(str_replace(',', '.', (string) $value));

        if ($text === '') {
            return 0.0;
        }

        return (float) $text;
    }
}
