<?php

namespace App\Services;

use App\Models\Workshop;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class WorkshopEnrollment
{
    /** @param list<int|string> $ids
     * @param array{id:int,dni:string,name:string} $identity
     * @param array<string,mixed> $data */
    public function register(array $ids, array $identity, array $data): void
    {
        DB::transaction(function () use ($ids, $identity, $data): void {
            $age = WorkshopProfile::age($data['birth']);
            if (($age >= 18) !== ((string) $data['dni'] === $identity['dni'])) {
                throw ValidationException::withMessages(['birth' => 'Volvé a confirmar los datos del participante.']);
            }
            $key = WorkshopRegistration::participantKey($data['dni']);
            $workshops = Workshop::query()->whereKey($ids)->orderBy('id')->lockForUpdate()->get();
            if ($workshops->count() !== count($ids)) {
                throw ValidationException::withMessages(['workshop' => 'Revisá los talleres seleccionados.']);
            }
            foreach ($workshops as $workshop) {
                if (! $workshop->visible || ! $workshop->open || $workshop->forced_full || ($workshop->capacity !== null && $workshop->registrations()->count() >= $workshop->capacity)) {
                    throw ValidationException::withMessages(['workshop' => $workshop->name.' ya no tiene vacantes. Revisá tu selección.']);
                }
                if ($age < $workshop->min_age || $age > ($workshop->max_age ?? 120)) {
                    throw ValidationException::withMessages(['birth' => 'La edad no corresponde a '.$workshop->name.'.']);
                }
                if ($workshop->registrations()->where('participant_key', $key)->exists()) {
                    throw ValidationException::withMessages(['dni' => 'Ya existe una inscripción en '.$workshop->name.'.']);
                }
                $workshop->registrations()->create([
                    'user_id' => $identity['id'],
                    'season' => WorkshopRegistration::CURRENT_SEASON,
                    'reference' => (string) Str::uuid(),
                    'participant_key' => $key,
                    'data' => [...$data, 'workshop_name' => $workshop->name, 'responsible' => $identity],
                ]);
            }
            app(MunicipalMail::class)->queue('talleres.recibida', $data['email'] ?? null, [
                'participante' => $data['name'],
                'temporada' => (string) WorkshopRegistration::CURRENT_SEASON,
                'talleres' => $workshops->map(fn (Workshop $workshop): string => implode(' · ', [$workshop->name, $workshop->venue, $workshop->schedule]))->implode("\n"),
            ]);
        }, 3);
    }
}
