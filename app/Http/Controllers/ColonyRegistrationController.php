<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreColonyRegistrationRequest;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Services\ColonyEnrollment;
use App\Services\ColonyRenewalProfiles;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ColonyRegistrationController extends Controller
{
    public function index(Request $request, ColonyRenewalProfiles $profiles): Response
    {
        Inertia::encryptHistory();

        $season = ColonySeason::current();
        $counts = ColonyRegistration::query()->where('year', $season->year)
            ->selectRaw('location, count(*) as total')->groupBy('location')->pluck('total', 'location');
        $canRenew = $season->isOpen() && ColonyRegistration::query()->where('year', config('colonies.previous_year'))->exists();

        $renewal = $request->session()->get('colonies.renewal');
        $verified = $season->isOpen() && ($renewal['expires'] ?? 0) >= now()->timestamp;
        $profile = $verified ? ColonyRegistration::query()
            ->where('year', config('colonies.previous_year'))->find($renewal['id']) : null;
        $draft = $profile ? $profiles->formData($profile, $request->user()?->can('manage-colonies') ?? false) : null;

        return Inertia::render('colonies/public', [
            'year' => $season->year,
            'previousYear' => config('colonies.previous_year'),
            'open' => $season->isOpen(),
            'dates' => collect($season->only(['registration_opens', 'registration_closes', 'starts_on', 'ends_on']))
                ->map(fn ($date) => $date?->toDateString()),
            'ageRange' => [config('colonies.age_min'), config('colonies.age_max')],
            'locations' => collect(config('colonies.locations'))->map(fn (string $name, string $code) => [
                'name' => $name,
                'remaining' => max(0, $season->capacity($code) - ($counts[$code] ?? 0)),
            ]),
            'localities' => config('colonies.localities'),
            'canRenew' => $canRenew,
            'renewalDraft' => $draft,
            'receipt' => $request->session()->get('colonies.receipt'),
        ]);
    }

    public function store(StoreColonyRegistrationRequest $request, ColonyEnrollment $enrollment): RedirectResponse
    {
        $registrations = $enrollment->save($request->validated());
        $request->session()->forget('colonies.renewal');
        Inertia::clearHistory();

        return to_route('colonies.index')->with('colonies.receipt', [
            'reference' => $registrations[0]->reference,
            'location' => config('colonies.locations')[$registrations[0]->location],
            'children' => array_map(fn (ColonyRegistration $record): string => $record->data['child']['childName'], $registrations),
        ]);
    }
}
