<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'builderbot' => [
        'base_url' => env('BUILDERBOT_BASE_URL', 'https://app.builderbot.cloud'),
        'bot_id' => env('BUILDERBOT_BOT_ID'),
        'api_key' => env('BUILDERBOT_API_KEY'),
        'check_if_exists' => env('BUILDERBOT_CHECK_IF_EXISTS', false),
    ],

    'mi_catamarca' => [
        'client_id' => env('MI_CATAMARCA_CLIENT_ID'),
        'client_secret' => env('MI_CATAMARCA_CLIENT_SECRET'),
        'redirect_uri' => env('MI_CATAMARCA_REDIRECT_URI', 'https://auth.fraymunicipalidad.gob.ar/callback'),
        'authorize_url' => env('MI_CATAMARCA_AUTHORIZE_URL'),
        'token_url' => env('MI_CATAMARCA_TOKEN_URL'),
        'userinfo_url' => env('MI_CATAMARCA_USERINFO_URL'),
        'scopes' => env('MI_CATAMARCA_SCOPES', ''),
        'token_auth_method' => env('MI_CATAMARCA_TOKEN_AUTH_METHOD', 'client_secret_post'),
        'pkce' => env('MI_CATAMARCA_PKCE', true),
    ],

];
