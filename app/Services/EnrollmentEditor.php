<?php

namespace App\Services;

use App\Models\Enrollment;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

final class EnrollmentEditor
{
    /** @param array<string, mixed> $input */
    public function update(Enrollment $entry, array $input): void
    {
        try {
            DB::transaction(function () use ($entry, $input): void {
                $record = Enrollment::query()->lockForUpdate()->findOrFail($entry->id);
                Gate::authorize('manage', $record);
                if ($record->editVersion() !== $input['version']) {
                    throw ValidationException::withMessages(['version' => 'La ficha cambió. Actualizá la página antes de editar.']);
                }
                $before = $this->snapshot($record);
                $reserved = $record->modality_chosen_at !== null ? $record->modality : null;
                $wasFirstYear = $record->isFirstYear();
                $record->fill(Arr::only($input, ['student_dni', 'guardian_dni', 'alternate_guardian_dni', 'level', 'grade', 'division', 'modality']));
                if ($record->submitted_at && ! $record->course()) {
                    throw ValidationException::withMessages(['grade' => 'Una ficha enviada debe conservar un curso.']);
                }
                if ($record->isFirstYear() && ! $wasFirstYear) {
                    $record->division = null;
                    $record->modality = null;
                }
                if ($record->level !== 'secundario') {
                    $record->modality = null;
                }
                $next = $record->isFirstYear() && ! $record->awaitingFirstYearPlacement() ? $record->modality : null;
                if ($next && ! $reserved && (! $record->submitted_at || ! $record->payment_path || ! app(EducationCalendar::class)->paymentOpen())) {
                    throw ValidationException::withMessages(['modality' => 'Para reservar en primer año se requiere la etapa de pago abierta y el comprobante.']);
                }
                if ($reserved !== $next) {
                    $this->moveQuota($record, $reserved, $next);
                }
                $profile = EnrollmentContactProfile::reviewed($record, $input['contact']);
                $record->fill(Arr::except($profile, ['contact_changes']));
                if ($record->portal_form !== null) {
                    $record->portal_form = [...$record->portal_form, 'answers' => $input['answers'] ?? []];
                }
                $changes = [];
                foreach ($this->snapshot($record) + array_fill_keys(array_keys($before), null) as $key => $value) {
                    if (($before[$key] ?? null) !== $value) {
                        $changes[$key] = [$before[$key] ?? null, $value];
                    }
                }
                if ($changes !== []) {
                    $record->save();
                    EnrollmentHistory::record($record, 'Ficha editada', ['changes' => $changes]);
                }
            }, attempts: 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['student_dni' => 'Ya existe una ficha con ese DNI.']);
        }
    }

    /** @return array<string, mixed> */
    private function snapshot(Enrollment $entry): array
    {
        $data = $entry->only(['student_dni', 'guardian_dni', 'alternate_guardian_dni', 'level', 'grade', 'division', 'modality']);
        $data['contact'] = EnrollmentContactProfile::current($entry);
        foreach ($entry->portal_form['fields'] ?? [] as $field) {
            $data['answers'][$field['label'].' ('.$field['id'].')'] = $entry->portal_form['answers'][$field['id']] ?? null;
        }

        return Arr::dot($data);
    }

    private function moveQuota(Enrollment $entry, ?string $previous, ?string $next): void
    {
        $quotas = DB::table('modality_quotas')->where('cycle', $entry->cycle);
        if ($next !== null) {
            DB::table('modality_quotas')->insertOrIgnore(['cycle' => $entry->cycle, 'modality' => $next]);
            if ((clone $quotas)->where('modality', $next)->where('reserved', '<', Enrollment::CAPACITY)->increment('reserved') !== 1) {
                throw ValidationException::withMessages(['modality' => 'No quedan cupos en esa modalidad.']);
            }
        }
        if ($previous !== null && (clone $quotas)->where('modality', $previous)->where('reserved', '>', 0)->decrement('reserved') !== 1) {
            throw ValidationException::withMessages(['modality' => 'Revisá los cupos antes de modificar esta reserva.']);
        }
        $entry->modality_chosen_at = $next ? now() : null;
    }
}
