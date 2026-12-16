<?php

namespace App\Http\Controllers;

use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Services\ColonyFormDrafts;
use App\Services\ColonyRenewalProfiles;
use App\Services\ProcedureCatalog;
use App\Support\CitizenIdentity;
use App\Support\ColonyRegistrationData;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class ColonyFormDraftController extends Controller
{
    public function update(Request $request, ColonyFormDrafts $drafts, ColonyRenewalProfiles $profiles, ProcedureCatalog $catalog): JsonResponse
    {
        $tutor = CitizenIdentity::verifiedTutor($request);
        abort_if($tutor === null, 403);
        $season = ColonySeason::current();
        abort_unless($season->isOpen() && $catalog->acceptsRegistrations('colonias'), 403);

        $input = $request->validate([
            'participant' => ['required', 'integer', 'min:0'],
            'id' => ['nullable', 'integer', 'min:1'],
            'revision' => ['required', 'integer', 'min:0', 'max:2147483646'],
            'payload' => ['required', 'array:form,step,editing'],
            'payload.step' => ['required', 'integer', 'min:0', 'max:3'],
            'payload.editing' => ['required', 'boolean'],
            'payload.form' => ['required', 'array'],
            'payload.form.children' => ['required', 'array', 'list', 'min:1', 'max:3'],
            'payload.form.children.*' => ['required', 'array'],
            'payload.form.answers' => ['sometimes', 'array'],
        ]);

        $participant = (int) $input['participant'];
        if ($participant !== 0) {
            $record = $profiles->forGuardian($tutor['dni'])->findOrFail($participant);
            abort_if(ColonyRegistration::query()->where('year', $season->year)->where('child_key', $record->child_key)->exists(), 409);
        }

        return response()->json($drafts->save(
            $tutor['id'],
            $season->year,
            $participant,
            isset($input['id']) ? (int) $input['id'] : null,
            (int) $input['revision'],
            [
                'step' => (int) $input['payload']['step'],
                'editing' => (bool) $input['payload']['editing'],
                'form' => $this->draftFields($request->array('payload.form')),
            ],
        ));
    }

    /** @param array<string, mixed> $form
     * @return array<string, mixed>
     */
    private function draftFields(array $form): array
    {
        $fields = collect(array_keys(ColonyRegistrationData::rules()));
        $familyFields = $fields->reject(fn (string $field): bool => $field === 'children' || str_contains($field, '.'));
        $childFields = $fields->filter(fn (string $field): bool => str_starts_with($field, 'children.*.'))
            ->map(fn (string $field): string => Str::after($field, 'children.*.'));
        $scalars = fn (array $values): array => Arr::where($values, fn (mixed $value): bool => $value === null || is_scalar($value));

        return [
            ...$scalars(Arr::only($form, [...$familyFields, 'emergencyDni', 'procedureFormVersion'])),
            'children' => array_map(fn (array $child): array => $scalars(Arr::only($child, $childFields->all())), $form['children']),
            'answers' => Arr::where($form['answers'] ?? [], fn (mixed $value): bool => is_string($value) || $value === null),
        ];
    }
}
