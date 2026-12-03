<?php

namespace App\Http\Controllers;

use App\Models\ColonySeason;
use App\Models\User;
use App\Services\EducationCalendar;
use App\Services\MiCatamarca;
use App\Services\ProcedureCatalog;
use App\Support\CitizenIdentity;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class CitizenAccessController extends Controller
{
    public function portal(Request $request, MiCatamarca $provider, ProcedureCatalog $catalog, EducationCalendar $calendar): Response|HttpResponse
    {
        $origin = $provider->portalOrigin();

        if ($origin !== null && $request->getSchemeAndHttpHost() !== $origin) {
            return Inertia::location($origin.route('citizen.portal', absolute: false));
        }

        $tutor = CitizenIdentity::verifiedTutor($request);

        $procedures = collect($catalog->all())->where('status', '!=', 'draft')->map(function (array $procedure) use ($calendar): array {
            $season = $procedure['key'] === 'colonias' ? ColonySeason::current() : null;

            return [
                'key' => $procedure['key'],
                'label' => $procedure['label'],
                'featured' => $procedure['featured'],
                'status' => $procedure['status'],
                'open' => $procedure['status'] === 'published' && ($season?->isOpen() ?? $calendar->preEnrollmentOpen()),
                'opensOn' => $season ? $season->registration_opens?->toDateString() : substr(EducationCalendar::PRE_ENROLLMENT, 0, 10),
            ];
        })->values();

        return Inertia::render('citizen-portal', [
            'procedures' => $procedures,
            'signInAvailable' => $origin !== null && $request->user() === null,
            'providerConfigured' => $origin !== null,
            'signedIn' => $request->user() !== null,
            'citizenName' => $tutor['name'] ?? null,
            'signInError' => $request->session()->get('mi_catamarca.error'),
        ]);
    }

    public function redirectToProvider(Request $request, MiCatamarca $provider): RedirectResponse
    {
        $origin = $provider->portalOrigin();
        abort_if($origin === null, 404);

        $procedure = $request->query('tramite');
        $destination = match ($procedure) {
            'colonias' => 'colonies.index',
            'escuela' => 'education.enrollment.index',
            default => 'citizen.portal',
        };

        if ($request->getSchemeAndHttpHost() !== $origin) {
            $parameters = $destination === 'citizen.portal' ? [] : ['tramite' => $procedure];

            return redirect()->away($origin.route('citizen.login', $parameters, absolute: false));
        }

        if ($request->user() !== null) {
            return to_route($request->user()->can('use-citizen-identity') ? $destination : 'citizen.portal');
        }

        $state = Str::random(64);
        $verifier = config('services.mi_catamarca.pkce') ? Str::random(64) : null;
        $request->session()->put('mi_catamarca.authorization', [
            'state' => $state,
            'verifier' => $verifier,
            'destination' => $destination,
            'expires' => now()->addMinutes(10)->timestamp,
        ]);

        return redirect()->away($provider->authorizationUrl($state, $verifier));
    }

    public function callback(Request $request, MiCatamarca $provider): RedirectResponse
    {
        abort_unless($request->getSchemeAndHttpHost() === $provider->portalOrigin(), 404);

        $flow = $request->session()->pull('mi_catamarca.authorization');
        $state = $request->query('state');
        $code = $request->query('code');
        $failure = to_route('citizen.portal')->withHeaders(['Referrer-Policy' => 'no-referrer']);

        if ($request->user() !== null) {
            return $failure;
        }

        if (! is_array($flow) || ! is_string($state) || ! hash_equals($flow['state'], $state)
            || $flow['expires'] <= now()->timestamp || $request->query->has('error')
            || ! is_string($code) || blank($code) || strlen($code) > 4096) {
            return $failure->with('mi_catamarca.error', 'No se completó el acceso con Mi Catamarca. Volvé a intentar desde el portal.');
        }

        $identity = $provider->identity($code, $flow['verifier']);

        if ($identity === null) {
            return $failure->with('mi_catamarca.error', 'No pudimos verificar tus datos con Mi Catamarca. Volvé a intentar.');
        }

        $user = User::query()->firstOrCreate(['dni' => $identity['dni']], [
            'name' => $identity['name'],
            'email' => 'mica-'.Str::uuid().'@mi-catamarca.invalid',
            'password' => Str::random(64),
            'role' => 'citizen',
            'active' => true,
        ]);

        if (! $user->active || $user->role !== 'citizen' || array_filter($user->module_permissions ?? [])) {
            return $failure->with('mi_catamarca.error', 'Esta cuenta municipal no está habilitada para ingresar con Mi Catamarca.');
        }

        $this->startCitizenSession($request, $user, $identity['dni']);

        return to_route($flow['destination'])->withHeaders(['Referrer-Policy' => 'no-referrer']);
    }

    public function loginLocally(Request $request): RedirectResponse
    {
        abort_unless(CitizenIdentity::localLoginAvailable($request), 404);

        $dni = (string) config('education.local_tutor_dni');
        abort_unless(preg_match('/^\d{7,8}$/D', $dni) === 1, 404);

        $user = User::query()->where('dni', $dni)->where('role', 'citizen')->where('active', true)->firstOrFail();

        $this->startCitizenSession($request, $user, $dni);

        return to_route($request->routeIs('colonies.local-login') ? 'colonies.index' : 'education.enrollment.index');
    }

    private function startCitizenSession(Request $request, User $user, string $dni): void
    {
        Auth::login($user);
        $request->session()->regenerate(true);
        $request->session()->forget(['colonies.renewal', 'colonies.receipt', 'mi_catamarca.authorization']);
        $request->session()->put('citizen_identity', ['user_id' => $user->getKey(), 'dni' => $dni]);
        Inertia::clearHistory();
    }
}
