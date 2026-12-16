<?php

namespace App\Services;

use Chmereles\MiCatamarca\MiCatamarca as MiCatamarcaPackage;
use Chmereles\MiCatamarca\Socialite\MiCatamarcaProvider;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use LogicException;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Throwable;

/**
 * Application rules on top of the chmereles/laravel-mi-catamarca driver, which
 * handles the protocol: state, PKCE, nonce and ID token validation.
 */
class MiCatamarca
{
    public function portalOrigin(): ?string
    {
        $settings = config()->array('mi-catamarca');

        if (blank($settings['client_id'] ?? null) || blank($settings['client_secret'] ?? null)) {
            return null;
        }

        $portalUrl = filled($settings['portal_url'] ?? null) ? $settings['portal_url'] : $settings['redirect'] ?? null;

        foreach ([$settings['redirect'] ?? null, $settings['base_url'] ?? null, $portalUrl] as $url) {
            if (! is_string($url) || ! filter_var($url, FILTER_VALIDATE_URL)
                || parse_url($url, PHP_URL_SCHEME) !== 'https'
                || parse_url($url, PHP_URL_USER) !== null || parse_url($url, PHP_URL_FRAGMENT) !== null) {
                return null;
            }
        }

        $callback = parse_url($settings['redirect']);

        if (($callback['path'] ?? null) !== route('citizen.callback', absolute: false) || isset($callback['query'])) {
            return null;
        }

        $portal = parse_url($portalUrl);

        return 'https://'.$portal['host'].(isset($portal['port']) && $portal['port'] !== 443 ? ':'.$portal['port'] : '');
    }

    /**
     * Send the user to Mi Catamarca, forwarding the configured "prompt" (for
     * example "login" to always ask for credentials).
     */
    public function redirect(): RedirectResponse
    {
        $prompt = config('mi-catamarca.prompt');

        return $this->driver()
            ->with(is_string($prompt) && trim($prompt) !== '' ? ['prompt' => trim($prompt)] : [])
            ->redirect();
    }

    /**
     * Complete the sign in and return the validated identity, or null when the
     * provider response, the ID token or the citizen data are not acceptable.
     *
     * @return array{dni: string, name: string, id_token: string}|null
     */
    public function identity(): ?array
    {
        try {
            $providerUser = $this->driver()->user();
        } catch (Throwable $exception) {
            report($exception);

            return null;
        }

        $dni = $providerUser->claim('documento_identidad');
        $givenName = $providerUser->claim('given_name');
        $familyName = $providerUser->claim('family_name');

        if (blank($providerUser->getId()) || ! is_string($providerUser->idToken)
            || $dni === null || preg_match('/\A[0-9]{7,8}\z/', $dni) !== 1
            || $givenName === null || $familyName === null) {
            return null;
        }

        return [
            'dni' => $dni,
            'name' => Str::limit(Str::squish($givenName.' '.$familyName), 255, ''),
            'id_token' => $providerUser->idToken,
        ];
    }

    /**
     * Build the RP-initiated logout URL, when provider logout is enabled.
     */
    public function logoutUrl(?string $idToken, string $postLogoutRedirect): ?string
    {
        if ($idToken === null || ! config('mi-catamarca.logout_from_provider') || $this->portalOrigin() === null) {
            return null;
        }

        return $this->driver()->logoutUrl($idToken, $postLogoutRedirect);
    }

    /**
     * Discard the protocol data of an unfinished sign in.
     */
    public function forgetPendingSignIn(): void
    {
        session()->forget(['state', 'code_verifier', 'mi_catamarca.nonce']);
    }

    private function driver(): MiCatamarcaProvider
    {
        $driver = Socialite::driver(MiCatamarcaPackage::DRIVER);

        if (! $driver instanceof MiCatamarcaProvider) {
            throw new LogicException('The Mi Catamarca Socialite driver is not registered.');
        }

        return $driver;
    }
}
