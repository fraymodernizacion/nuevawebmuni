<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Models\User;
use App\Services\MiCatamarca;
use Illuminate\Auth\Events\Logout;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LogoutResponse;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(LogoutResponse::class, fn (): LogoutResponse => new class implements LogoutResponse
        {
            /**
             * End the Mi Catamarca session too when provider logout is enabled and the user signed in with it.
             */
            public function toResponse($request): Response
            {
                $idToken = $request->attributes->get('mi_catamarca.id_token');
                $logoutUrl = app(MiCatamarca::class)->logoutUrl(is_string($idToken) ? $idToken : null, url('/'));

                if ($request->wantsJson()) {
                    return new JsonResponse('', 204);
                }

                return $logoutUrl !== null
                    ? Inertia::location($logoutUrl)
                    : redirect(Fortify::redirects('logout', '/'));
            }
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
        $this->rememberIdTokenOnLogout();
    }

    /**
     * Keep the Mi Catamarca ID token for the logout response, since Fortify
     * invalidates the session before building it.
     */
    private function rememberIdTokenOnLogout(): void
    {
        Event::listen(Logout::class, function (): void {
            request()->attributes->set('mi_catamarca.id_token', session('mi_catamarca.id_token'));
        });
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);
        Fortify::authenticateUsing(function (Request $request): ?User {
            if (! $this->allowsLocalPasswordLogin()) {
                return null;
            }

            $user = $this->findUserForLogin($request);

            if ($user && $user->isMunicipalStaff() && $user->active && Hash::check((string) $request->input('password'), $user->password)) {
                return $user;
            }

            return null;
        });
    }

    private function allowsLocalPasswordLogin(): bool
    {
        return app()->environment(['local', 'testing']) && app(MiCatamarca::class)->portalOrigin() === null;
    }

    private function findUserForLogin(Request $request): ?User
    {
        $identifier = Str::of((string) $request->input('username'))
            ->squish()
            ->lower()
            ->toString();

        return User::where('username', $identifier)->first()
            ?? User::where('email', $identifier)->first()
            ?? $this->findUserByDni($identifier);
    }

    private function findUserByDni(string $identifier): ?User
    {
        $dni = preg_replace('/\D+/', '', $identifier) ?? '';

        if ($dni === '') {
            return null;
        }

        return User::where('dni', $dni)->first();
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'passwordLogin' => $this->allowsLocalPasswordLogin(),
            'status' => $request->session()->get('status'),
            'miCatamarcaLogin' => app(MiCatamarca::class)->portalOrigin() !== null,
            'miCatamarcaError' => $request->session()->get('mi_catamarca.error'),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn () => ! $this->allowsLocalPasswordLogin() ? to_route('login') : Inertia::render('auth/register', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

    }
}
