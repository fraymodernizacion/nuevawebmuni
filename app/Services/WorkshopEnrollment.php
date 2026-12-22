<?php

namespace App\Services;

use App\Models\Workshop;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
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
                $this->ensureEligible($workshop, $age, $key);
                $workshop->registrations()->create([
                    'user_id' => $identity['id'],
                    'season' => WorkshopRegistration::CURRENT_SEASON,
                    'reference' => (string) Str::uuid(),
                    'participant_key' => $key,
                    'data' => [...$data, 'workshop_name' => $workshop->name, 'responsible' => $identity],
                ]);
            }
            $this->sendConfirmation($data, $workshops);
        }, 3);
    }

    /** @param array<string,mixed> $data */
    public function registerByStaff(Workshop $workshop, int $actor, array $data): void
    {
        DB::transaction(function () use ($workshop, $actor, $data): void {
            $workshop = Workshop::query()->lockForUpdate()->findOrFail($workshop->id);
            $age = WorkshopProfile::age($data['birth']);
            $key = WorkshopRegistration::participantKey($data['dni']);
            $this->ensureEligible($workshop, $age, $key);

            $responsible = [
                'name' => $data['responsible_name'] ?? $data['name'],
                'dni' => $data['responsible_dni'] ?? $data['dni'],
            ];
            $workshop->registrations()->create([
                'responsible_key' => WorkshopRegistration::participantKey($responsible['dni']),
                'season' => WorkshopRegistration::CURRENT_SEASON,
                'reference' => (string) Str::uuid(),
                'participant_key' => $key,
                'data' => [
                    ...Arr::except($data, ['responsible_name', 'responsible_dni']),
                    'workshop_name' => $workshop->name,
                    'responsible' => $responsible,
                    'admin_recorded_by' => $actor,
                ],
            ]);
            $this->sendConfirmation($data, collect([$workshop]));
        }, 3);
    }

    private function ensureEligible(Workshop $workshop, int $age, string $key): void
    {
        if ($age < $workshop->min_age || $age > ($workshop->max_age ?? 120)) {
            throw ValidationException::withMessages(['birth' => 'La edad no corresponde a '.$workshop->name.'.']);
        }

        if ($workshop->registrations()->where('participant_key', $key)->exists()) {
            throw ValidationException::withMessages(['dni' => 'Ya existe una inscripción en '.$workshop->name.'.']);
        }
    }

    /**
     * @param  array<string,mixed>  $data
     * @param  Collection<int,Workshop>  $workshops
     */
    private function sendConfirmation(array $data, Collection $workshops): void
    {
        app(MunicipalMail::class)->queue('talleres.recibida', $data['email'] ?? null, [
            'participante' => $data['name'],
            'temporada' => (string) WorkshopRegistration::CURRENT_SEASON,
            'talleres' => $workshops->map(fn (Workshop $workshop): string => implode(' · ', [$workshop->name, $workshop->venue, $workshop->schedule]))->implode("\n"),
        ]);
    }
}
