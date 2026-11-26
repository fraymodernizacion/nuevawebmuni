<?php

namespace App\Http\Controllers;

use App\Models\ColonySeason;
use App\Services\ColonyRenewalProfiles;
use App\Support\ColonyRegistrationData;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ColonyRenewalController extends Controller
{
    public function verify(Request $request, ColonyRenewalProfiles $profiles): RedirectResponse
    {
        abort_unless(ColonySeason::current()->isOpen(), 404);
        $request->session()->forget('colonies.renewal');

        foreach (['guardianDni', 'participantDni'] as $field) {
            $value = $request->input($field);

            if (is_string($value)) {
                $request->merge([$field => ColonyRegistrationData::dni($value)]);
            }
        }

        $input = $request->validate([
            'guardianDni' => ['required', 'digits_between:7,8'],
            'participantDni' => ['required', 'digits_between:7,8'],
        ], [
            'required' => 'Ingresá el DNI.',
            'digits_between' => 'Ingresá un DNI de 7 u 8 dígitos.',
        ]);

        $limits = array_map(fn (string $dni): string => 'colonies:verify-dni:'.ColonyRegistrationData::identityKey($dni), $input);
        $record = null;

        if (! collect($limits)->contains(fn (string $key): bool => RateLimiter::tooManyAttempts($key, 8))) {
            foreach (array_unique($limits) as $key) {
                RateLimiter::hit($key, 600);
            }

            $record = $profiles->linkedParticipant($input['guardianDni'], $input['participantDni']);
        }

        if (! $record) {
            throw ValidationException::withMessages([
                'pair' => 'No pudimos confirmar la relación con esos DNI. Revisalos o completá la ficha manualmente.',
            ]);
        }

        $request->session()->regenerate(true);
        $request->session()->put('colonies.renewal', ['id' => $record->id, 'expires' => now()->addMinutes(20)->timestamp]);

        return to_route('colonies.index');
    }

    public function clear(Request $request): RedirectResponse
    {
        $request->session()->forget('colonies.renewal');
        Inertia::clearHistory();

        return to_route('colonies.index');
    }
}
