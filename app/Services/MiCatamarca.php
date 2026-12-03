<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class MiCatamarca
{
    public function portalOrigin(): ?string
    {
        $settings = config()->array('services.mi_catamarca');

        if (blank($settings['client_id']) || blank($settings['client_secret'])
            || ! in_array($settings['token_auth_method'], ['client_secret_post', 'client_secret_basic'], true)) {
            return null;
        }

        foreach (['redirect_uri', 'authorize_url', 'token_url', 'userinfo_url'] as $key) {
            $url = $settings[$key];

            if (! is_string($url) || ! filter_var($url, FILTER_VALIDATE_URL)
                || parse_url($url, PHP_URL_SCHEME) !== 'https'
                || parse_url($url, PHP_URL_USER) !== null || parse_url($url, PHP_URL_FRAGMENT) !== null) {
                return null;
            }
        }

        $callback = parse_url($settings['redirect_uri']);

        if (($callback['path'] ?? null) !== route('citizen.callback', absolute: false) || isset($callback['query'])) {
            return null;
        }

        return 'https://'.$callback['host'].(isset($callback['port']) && $callback['port'] !== 443 ? ':'.$callback['port'] : '');
    }

    public function authorizationUrl(string $state, ?string $verifier): string
    {
        $params = [
            'response_type' => 'code',
            'client_id' => config('services.mi_catamarca.client_id'),
            'redirect_uri' => config('services.mi_catamarca.redirect_uri'),
            'state' => $state,
        ];

        if (filled(config('services.mi_catamarca.scopes'))) {
            $params['scope'] = config('services.mi_catamarca.scopes');
        }

        if ($verifier !== null) {
            $params['code_challenge'] = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
            $params['code_challenge_method'] = 'S256';
        }

        $url = config()->string('services.mi_catamarca.authorize_url');

        return $url.(str_contains($url, '?') ? '&' : '?').Arr::query($params);
    }

    /** @return array{dni: string, name: string}|null */
    public function identity(string $code, ?string $verifier): ?array
    {
        $settings = config()->array('services.mi_catamarca');
        $http = Http::acceptJson()->connectTimeout(3)->timeout(8)->withoutRedirecting();
        $tokenRequest = (clone $http)->asForm();
        $params = [
            'grant_type' => 'authorization_code',
            'code' => $code,
            'redirect_uri' => $settings['redirect_uri'],
        ];

        if ($settings['token_auth_method'] === 'client_secret_basic') {
            $tokenRequest->withBasicAuth(urlencode($settings['client_id']), urlencode($settings['client_secret']));
        } else {
            $params['client_id'] = $settings['client_id'];
            $params['client_secret'] = $settings['client_secret'];
        }

        if ($verifier !== null) {
            $params['code_verifier'] = $verifier;
        }

        try {
            $token = $tokenRequest->post($settings['token_url'], $params);
            $accessToken = $token->json('access_token');

            if (! $token->successful() || ! is_string($accessToken) || preg_match('/\A[A-Za-z0-9._~+\/=\-]+\z/', $accessToken) !== 1) {
                return null;
            }

            $response = $http->withToken($accessToken)->get($settings['userinfo_url']);
        } catch (ConnectionException) {
            return null;
        }

        if (! $response->successful()) {
            return null;
        }

        $claims = $response->json('user') ?? $response->json();
        $subject = $claims['sub'] ?? null;
        $dni = $claims['documento_identidad'] ?? null;
        $givenName = $claims['given_name'] ?? null;
        $familyName = $claims['family_name'] ?? null;

        if ((! is_string($subject) && ! is_int($subject)) || blank($subject)
            || (! is_string($dni) && ! is_int($dni)) || preg_match('/\A[0-9]{7,8}\z/', (string) $dni) !== 1
            || ! is_string($givenName) || ! is_string($familyName) || blank($givenName) || blank($familyName)) {
            return null;
        }

        return ['dni' => (string) $dni, 'name' => Str::limit(Str::squish($givenName.' '.$familyName), 255, '')];
    }
}
