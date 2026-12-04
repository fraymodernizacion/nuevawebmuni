<?php

use Chmereles\MiCatamarca\Actions\ResolveUser;

return [

    /*
    |--------------------------------------------------------------------------
    | Client credentials
    |--------------------------------------------------------------------------
    |
    | Issued by Mi Catamarca for each application. The redirect URI must match
    | exactly the callback URL registered for the client. Its path is used as
    | the callback route of this package.
    |
    */

    'client_id' => env('MI_CATAMARCA_CLIENT_ID'),

    'client_secret' => env('MI_CATAMARCA_CLIENT_SECRET'),

    'redirect' => env('MI_CATAMARCA_REDIRECT_URI', 'https://auth.fraymunicipalidad.gob.ar/callback'),

    /*
    | Origin that serves the sign in flow and receives the callback. Set it when
    | the registered redirect host only relays the callback to this application
    | (for example auth.* forwarding /callback to educacion.*). Defaults to the
    | redirect URI host.
    */

    'portal_url' => env('MI_CATAMARCA_PORTAL_URL'),

    /*
    |--------------------------------------------------------------------------
    | Provider
    |--------------------------------------------------------------------------
    |
    | Development: https://develop-api-mi.catamarca.gob.ar/openid
    | Production:  https://api-mi.catamarca.gob.ar/openid
    |
    */

    'base_url' => env('MI_CATAMARCA_BASE_URL', 'https://api-mi.catamarca.gob.ar/openid'),

    'scopes' => ['openid', 'profile', 'email'],

    /*
    | Guzzle options for every request to the provider. Without timeouts a slow
    | provider would keep the sign in request (and a PHP worker) hanging.
    */

    'http' => [
        'connect_timeout' => (float) env('MI_CATAMARCA_CONNECT_TIMEOUT', 3),
        'timeout' => (float) env('MI_CATAMARCA_TIMEOUT', 8),
    ],

    /*
    | Sent as the "prompt" parameter. "login" forces the provider to ask for
    | credentials on every sign in, even if a provider session exists.
    */

    'prompt' => env('MI_CATAMARCA_PROMPT'),

    /*
    |--------------------------------------------------------------------------
    | Users
    |--------------------------------------------------------------------------
    |
    | Users are matched by the provider subject stored in "subject_column".
    | An existing account is linked by email only when the provider asserts
    | the email is verified, unless "link_unverified_email" is enabled.
    | Replace "user_resolver" with your own ResolvesUsers implementation to
    | customize matching, creation or attribute syncing.
    |
    */

    'user_model' => null,

    'subject_column' => 'oidc_id',

    /*
    | Claims validated by Mi Catamarca used to find accounts that existed before
    | the integration, mapped to their column, checked in order. Values are
    | compared as sent (digits only for the DNI and CUIL). They are also stored
    | on users created by the provider. Example: ['documento_identidad' => 'dni'].
    */

    'identity_claims' => [],

    'link_unverified_email' => (bool) env('MI_CATAMARCA_LINK_UNVERIFIED_EMAIL', false),

    'user_resolver' => ResolveUser::class,

    'guard' => null,

    /*
    |--------------------------------------------------------------------------
    | Redirects
    |--------------------------------------------------------------------------
    */

    'home' => env('MI_CATAMARCA_HOME', '/dashboard'),

    'failure_redirect' => env('MI_CATAMARCA_FAILURE_REDIRECT', '/login'),

    /*
    | When enabled, logging out also ends the session at Mi Catamarca. The
    | post logout redirect URI must be registered for the client, otherwise
    | the user stays on the provider page after confirming.
    */

    'logout_from_provider' => (bool) env('MI_CATAMARCA_LOGOUT_FROM_PROVIDER', false),

    'post_logout_redirect' => env('MI_CATAMARCA_POST_LOGOUT_REDIRECT_URI', env('APP_URL')),

    /*
    |--------------------------------------------------------------------------
    | Routes
    |--------------------------------------------------------------------------
    */

    'routes' => [
        // This application runs its own flow (CitizenAccessController) and owns /callback.
        'enabled' => false,
        'middleware' => ['web'],
        'redirect' => 'auth/mi-catamarca/redirect',
        'logout' => 'auth/mi-catamarca/logout',
    ],

    /*
    |--------------------------------------------------------------------------
    | Migrations
    |--------------------------------------------------------------------------
    |
    | Adds the subject column and makes the password nullable on the users
    | table. Disable it if you publish and adapt the migration yourself.
    |
    */

    // Accounts are matched by users.dni; the subject column is not used here.
    'run_migrations' => false,

];
