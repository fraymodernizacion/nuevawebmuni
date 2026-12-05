<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ProcedureCatalog
{
    public const array LABELS = [
        'colonias' => 'Colonias de Verano',
        'escuela' => 'Inscripción Escuela Municipal 2027',
    ];

    public function all(): array
    {
        return DB::table('portal_procedures')->orderByDesc('featured')->orderBy('position')->orderBy('key')
            ->get()->map(fn (object $row): array => $this->read($row))->all();
    }

    public function get(string $key): array
    {
        return $this->read(DB::table('portal_procedures')->where('key', $key)->firstOrFail());
    }

    public function acceptsRegistrations(string $key): bool
    {
        return DB::table('portal_procedures')->where('key', $key)->value('status') === 'published';
    }

    public function update(string $key, array $input): void
    {
        $procedure = $this->get($key);
        $fields = array_map(fn (array $field): array => [
            'id' => $field['id'],
            'label' => $field['label'],
            'help' => $field['help'] ?? null,
            'kind' => $field['kind'],
            'required' => (bool) $field['required'],
        ], $input['fields']);
        $changes = [
            'status' => $input['status'],
            'featured' => $input['featured'],
            'position' => $input['position'],
            'draft_fields' => json_encode($fields, JSON_THROW_ON_ERROR),
            'revision' => $input['revision'] + 1,
            'updated_at' => now(),
        ];

        if ($input['publish_fields'] && $fields !== $procedure['form']['fields']) {
            $changes['published_fields'] = $changes['draft_fields'];
            $changes['form_version'] = $procedure['form']['version'] + 1;
        }

        if (! DB::table('portal_procedures')->where('key', $key)->where('revision', $input['revision'])->update($changes)) {
            throw ValidationException::withMessages(['revision' => 'Otra persona actualizó el trámite. Recargá la página y volvé a editar.']);
        }
    }

    /** @return array{version: int, fields: list<array>, answers: array<string, string|null>}|null */
    public function submission(string $key, Request $request, bool $requirePublished = true): ?array
    {
        $procedure = $this->get($key);
        abort_if($requirePublished && $procedure['status'] !== 'published', 403);

        $form = $procedure['form'];
        if ($form['fields'] === [] && ! $request->has('procedureFormVersion')) {
            return null;
        }

        if ((string) $form['version'] !== (string) $request->integer('procedureFormVersion')) {
            throw ValidationException::withMessages(['procedureFormVersion' => 'El formulario se actualizó. Recargá la página y completá la versión vigente.']);
        }

        $ids = array_column($form['fields'], 'id');
        $rules = ['answers' => $ids === [] ? ['prohibited'] : ['sometimes', 'array:'.implode(',', $ids)]];
        $attributes = [];
        foreach ($form['fields'] as $field) {
            $path = 'answers.'.$field['id'];
            $rules[$path] = [$field['required'] ? 'required' : 'nullable', 'string', $field['kind'] === 'textarea' ? 'max:2000' : 'max:250'];
            $attributes[$path] = $field['label'];
        }

        return [...$form, 'answers' => $request->validate($rules, attributes: $attributes)['answers'] ?? []];
    }

    private function read(object $row): array
    {
        return [
            'key' => $row->key,
            'label' => self::LABELS[$row->key],
            'status' => $row->status,
            'featured' => (bool) $row->featured,
            'position' => (int) $row->position,
            'revision' => (int) $row->revision,
            'draftFields' => json_decode($row->draft_fields, true, flags: JSON_THROW_ON_ERROR),
            'form' => [
                'version' => (int) $row->form_version,
                'fields' => json_decode($row->published_fields, true, flags: JSON_THROW_ON_ERROR),
            ],
        ];
    }
}
