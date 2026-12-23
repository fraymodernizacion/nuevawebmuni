<?php

namespace App\Providers;

use App\Contracts\WhatsAppNotificationService;
use App\Models\Enrollment;
use App\Models\User;
use App\Services\Notifications\BuilderBotWhatsAppNotificationService;
use App\Services\Notifications\NullWhatsAppNotificationService;
use App\Services\Website;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(
            WhatsAppNotificationService::class,
            fn () => filled(config('services.builderbot.api_key')) && filled(config('services.builderbot.bot_id'))
                ? app(BuilderBotWhatsAppNotificationService::class)
                : app(NullWhatsAppNotificationService::class),
        );
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Gate::before(function (User $user, string $ability, array $arguments): ?bool {
            if (Auth::getDefaultDriver() !== 'citizen' || $ability === 'use-citizen-identity') {
                return null;
            }

            return in_array($ability, ['view', 'update'], true) && ($arguments[0] ?? null) instanceof Enrollment
                ? null
                : false;
        });

        Gate::define('manage-procedure-catalog', fn (User $user): bool => $user->active && $user->role !== 'citizen' && ($user->role === 'admin' || $user->hasAnyModulePermission(['procedures_management'])));

        Gate::define('manage-colonies', fn (User $user): bool => $user->active && $user->hasAnyModulePermission(['colonies_management']));
        Gate::define('teach-colonies', fn (User $user): bool => $user->active && $user->role !== 'citizen' && ($user->hasAnyModulePermission(['colonies_teacher']) || ($user->role === 'colony_instructor' && $user->hasAnyModulePermission(['colonies_attendance']))));
        Gate::define('view-colony-roster', fn (User $user): bool => $user->active && $user->role !== 'citizen' && ($user->can('teach-colonies') || $user->hasAnyModulePermission(['colonies_management', 'colonies_health', 'colonies_evita', 'colonies_campo'])));
        Gate::define('scan-colony-attendance', fn (User $user): bool => $user->active
            && $user->role !== 'citizen'
            && $user->hasAnyModulePermission(['colonies_attendance', 'colonies_management', 'colonies_teacher', 'colonies_evita', 'colonies_campo']));

        Gate::define('manage-tourism', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['tourism_management']));
        Gate::define('manage-workshops', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['workshops_management']));
        Gate::define('scan-workshop-attendance', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['workshops_attendance', 'workshops_management']));
        Gate::define('manage-organization', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['organization_management']));
        Gate::define('manage-bulletins', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['bulletins_management']));
        Gate::define('manage-procurements', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['procurements_management']));
        Gate::define('manage-website', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(array_map(fn (string $key): string => $key.'_management', Website::AREAS)));
        Gate::define('manage-news', fn (User $user): bool => $user->active && $user->role !== 'citizen' && $user->hasAnyModulePermission(['news_management']));
        Gate::define('manage-education', fn (User $user): bool => $user->active && $user->hasAnyModulePermission(['education_management']));
        Gate::define('use-citizen-identity', fn (User $user): bool => $user->active
            && $user->dni !== null
            && session('citizen_identity.user_id') === $user->getKey()
            && session('citizen_identity.dni') === $user->dni);

        Inertia::disableSsr(fn (): bool => ! config('inertia.ssr.enabled'));
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            config('app.env') === 'production',
        );

        Password::defaults(fn (): ?Password => config('app.env') === 'production'
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
