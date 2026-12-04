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
use Laravel\Fortify\Contracts\LogoutResponse;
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

    public function redirectToProvider(Request $request, MiCatamarca $provider): HttpResponse
    {
        $procedure = $request->query('tramite');
        $destination = match ($procedure) {
            'colonias' => 'colonies.index',
            'escuela' => 'education.enrollment.index',
            default => 'citizen.portal',
        };

        if ($request->user() !== null && $provider->portalOrigin() !== null
            && $request->getSchemeAndHttpHost() === $provider->portalOrigin()) {
            return to_route($request->user()->can('use-citizen-identity') ? $destination : 'citizen.portal');
        }

        $parameters = $destination === 'citizen.portal' ? [] : ['tramite' => $procedure];

        return $this->startSignIn($request, $provider, 'citizen', $destination, route('citizen.login', $parameters, absolute: false));
    }

    /**
     * Start a Mi Catamarca sign in for municipal staff, matched by the DNI on their account.
     */
    public function redirectStaffToProvider(Request $request, MiCatamarca $provider): HttpResponse
    {
        if ($request->user() !== null && $provider->portalOrigin() !== null
            && $request->getSchemeAndHttpHost() === $provider->portalOrigin()) {
            return redirect(config()->string('fortify.home'));
        }

        return $this->startSignIn($request, $provider, 'staff', null, route('login.mi-catamarca', absolute: false));
    }

    public function callback(Request $request, MiCatamarca $provider): RedirectResponse
    {
        abort_unless($request->getSchemeAndHttpHost() === $provider->portalOrigin(), 404);

        $flow = $request->session()->pull('mi_catamarca.authorization');
        $isStaff = is_array($flow) && ($flow['audience'] ?? null) === 'staff';
        $failure = to_route($isStaff ? 'login' : 'citizen.portal')->withHeaders(['Referrer-Policy' => 'no-referrer']);

        if ($request->user() !== null) {
            $provider->forgetPendingSignIn();

            return $failure;
        }

        $code = $request->query('code');

        if (! is_array($flow) || $flow['expires'] <= now()->timestamp || $request->query->has('error')
            || ! is_string($code) || blank($code) || strlen($code) > 4096) {
            $provider->forgetPendingSignIn();

            return $failure->with('mi_catamarca.error', 'No se completó el acceso con Mi Catamarca. Volvé a intentar desde el portal.');
        }

        $identity = $provider->identity();

        if ($identity === null) {
            return $failure->with('mi_catamarca.error', 'No pudimos verificar tus datos con Mi Catamarca. Volvé a intentar.');
        }

        if ($isStaff) {
            return $this->signInStaff($request, $identity, $failure);
        }

        $user = User::query()->firstOrCreate(['dni' => $identity['dni']], [
            'name' => $identity['name'],
            'email' => 'mica-'.Str::uuid().'@mi-catamarca.invalid',
            'password' => Str::random(64),
            'role' => 'citizen',
            'active' => true,
        ]);

        if (! $user->active) {
            return $failure->with('mi_catamarca.error', 'Tu cuenta está inactiva. Consultá con la Municipalidad.');
        }

        $this->startCitizenSession($request, $user, $identity['dni']);
        $request->session()->put('mi_catamarca.id_token', $identity['id_token']);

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

    public function logout(Request $request, LogoutResponse $response): HttpResponse
    {
        if (Auth::getDefaultDriver() === 'citizen') {
            Auth::guard('citizen')->logoutCurrentDevice();
        } else {
            Auth::logout();
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $response->toResponse($request);
    }

    /**
     * Send the browser to the callback host, then to Mi Catamarca, remembering who started the sign in.
     */
    private function startSignIn(Request $request, MiCatamarca $provider, string $audience, ?string $destination, string $startPath): HttpResponse
    {
        $origin = $provider->portalOrigin();
        abort_if($origin === null, 404);

        if (! app()->isLocal() && $request->getSchemeAndHttpHost() !== $origin) {
            return redirect()->away($origin.$startPath);
        }

        $request->session()->put('mi_catamarca.authorization', [
            'audience' => $audience,
            'destination' => $destination,
            'expires' => now()->addMinutes(10)->timestamp,
        ]);

        return $provider->redirect();
    }

    /**
     * Sign in the active municipal account that holds the verified DNI. Never creates accounts.
     *
     * @param  array{dni: string, name: string, id_token: string}  $identity
     */
    private function signInStaff(Request $request, array $identity, RedirectResponse $failure): RedirectResponse
    {
        $user = User::query()->where('dni', $identity['dni'])->first();

        if ($user === null || ! $user->active || ! $user->isMunicipalStaff()) {
            return $failure->with('mi_catamarca.error', 'Tu DNI no está asociado a una cuenta municipal activa. Pedí al administrador que lo cargue en tu usuario.');
        }

        Auth::guard('citizen')->logoutCurrentDevice();
        Auth::guard('web')->login($user);
        $request->session()->regenerate(true);
        $request->session()->forget(['citizen_identity', 'mi_catamarca.authorization']);
        $request->session()->put('mi_catamarca.id_token', $identity['id_token']);

        return redirect()->intended(config()->string('fortify.home'))->withHeaders(['Referrer-Policy' => 'no-referrer']);
    }

    private function startCitizenSession(Request $request, User $user, string $dni): void
    {
        Auth::guard('citizen')->login($user);
        $request->session()->regenerate(true);
        $request->session()->forget(['colonies.renewal', 'colonies.receipt', 'mi_catamarca.authorization']);
        $request->session()->put('citizen_identity', ['user_id' => $user->getKey(), 'dni' => $dni]);
        Inertia::clearHistory();
    }
}
