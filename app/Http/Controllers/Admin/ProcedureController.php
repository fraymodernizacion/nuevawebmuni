<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateIntakeCatalogEntryRequest;
use App\Models\IntakeRequestSubtype;
use App\Models\IntakeRequestType;
use App\Services\ProcedureCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProcedureController extends Controller
{
    public function index(ProcedureCatalog $catalog): Response
    {
        $intake = IntakeRequestType::query()
            ->with(['subtypes' => fn ($query) => $query->orderBy('sort_order')->orderBy('name')])
            ->orderBy('name')
            ->get()
            ->map(fn (IntakeRequestType $type): array => [
                ...$this->intakeEntry($type),
                'subtypes' => $type->subtypes->map(fn (IntakeRequestSubtype $subtype): array => $this->intakeEntry($subtype))->all(),
            ]);

        return Inertia::render('admin/procedures', ['procedures' => $catalog->all(), 'intake' => $intake]);
    }

    public function update(Request $request, string $procedure, ProcedureCatalog $catalog): RedirectResponse
    {
        $input = $request->validate([
            'revision' => ['required', 'integer', 'min:1'],
            'status' => ['required', Rule::in(['draft', 'published', 'paused'])],
            'featured' => ['required', 'boolean'],
            'position' => ['required', 'integer', 'between:0,999'],
            'publish_fields' => ['required', 'boolean'],
            'fields' => ['present', 'array', 'list', 'max:12'],
            'fields.*' => ['array:id,label,help,kind,required'],
            'fields.*.id' => ['required', 'uuid', 'distinct:ignore_case'],
            'fields.*.label' => ['required', 'string', 'max:100'],
            'fields.*.help' => ['nullable', 'string', 'max:300'],
            'fields.*.kind' => ['required', Rule::in(['text', 'textarea'])],
            'fields.*.required' => ['required', 'boolean'],
        ]);

        $catalog->update($procedure, $input);

        return to_route('admin.procedures.index');
    }

    public function updateIntakeType(UpdateIntakeCatalogEntryRequest $request, IntakeRequestType $type): RedirectResponse
    {
        return $this->saveIntakeEntry($request, $type);
    }

    public function updateIntakeSubtype(UpdateIntakeCatalogEntryRequest $request, IntakeRequestSubtype $subtype): RedirectResponse
    {
        return $this->saveIntakeEntry($request, $subtype);
    }

    /** @return array{id: int, name: string, status: string, revision: string, fields: array<mixed>} */
    private function intakeEntry(IntakeRequestType|IntakeRequestSubtype $entry): array
    {
        $publication = $entry instanceof IntakeRequestSubtype ? $entry->publication_status : 'published';
        $status = $entry->active || $publication === 'draft' ? $publication : 'paused';

        return [
            'id' => $entry->id,
            'name' => $entry->name,
            'status' => $status,
            'revision' => hash('sha256', json_encode([$entry->active, $publication, $entry->schema], JSON_THROW_ON_ERROR)),
            'fields' => $entry->schema ?? [],
        ];
    }

    private function saveIntakeEntry(UpdateIntakeCatalogEntryRequest $request, IntakeRequestType|IntakeRequestSubtype $entry): RedirectResponse
    {
        $input = $request->validated();

        DB::transaction(function () use ($entry, $input): void {
            $current = $entry->newQuery()->whereKey($entry->getKey())->lockForUpdate()->firstOrFail();
            if ($this->intakeEntry($current)['revision'] !== $input['revision']) {
                throw ValidationException::withMessages(['revision' => 'Otra persona actualizó el trámite. Recargá la página y volvé a editar.']);
            }

            $current->active = $input['status'] === 'published';
            if ($current instanceof IntakeRequestSubtype) {
                $current->publication_status = $input['status'];
            }
            $current->schema = $input['fields'];
            $current->save();
        }, attempts: 3);

        return to_route('admin.procedures.index');
    }
}
