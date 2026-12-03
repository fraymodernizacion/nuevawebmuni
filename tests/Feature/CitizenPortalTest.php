<?php

use App\Models\ColonySeason;
use App\Models\User;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();

    config([
        'services.mi_catamarca.client_id' => 'municipal-test-client',
        'services.mi_catamarca.client_secret' => 'test-secret',
        'services.mi_catamarca.redirect_uri' => 'https://auth.example.test/callback',
        'services.mi_catamarca.authorize_url' => 'https://identity.example.test/authorize',
        'services.mi_catamarca.token_url' => 'https://identity.example.test/token',
        'services.mi_catamarca.userinfo_url' => 'https://identity.example.test/userinfo',
        'services.mi_catamarca.scopes' => 'openid profile',
        'services.mi_catamarca.token_auth_method' => 'client_secret_post',
        'services.mi_catamarca.pkce' => true,
    ]);

    Http::preventStrayRequests();
});

test('the municipal portal opens on the callback host when Mi Catamarca is configured', function () {
    $this->get('https://municipio.example.test/tramites')
        ->assertRedirect('https://auth.example.test/tramites');

    $this->get('https://municipio.example.test/tramites/ingresar?tramite=escuela')
        ->assertRedirect('https://auth.example.test/tramites/ingresar?tramite=escuela');

    $this->get('https://auth.example.test/tramites')->assertInertia(fn (Assert $page) => $page
        ->component('citizen-portal')
        ->where('signInAvailable', true)
        ->where('citizenName', null));
});

test('the portal remains available without provider settings', function () {
    config(['services.mi_catamarca.client_secret' => null]);

    $this->get(route('citizen.portal'))->assertInertia(fn (Assert $page) => $page
        ->component('citizen-portal')
        ->where('signInAvailable', false));

    $this->get(route('citizen.login'))->assertNotFound();
    Http::assertNothingSent();
});

test('colonies can be browsed publicly and requires a citizen session for submissions', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $this->get('https://auth.example.test/colonias')->assertInertia(fn (Assert $page) => $page
        ->where('canRegister', false)
        ->where('miCatamarcaLogin', true));

    $this->post(route('colonies.store'))->assertForbidden();
    $this->post(route('colonies.verify-renewal'))->assertForbidden();
});

test('one Mi Catamarca session unlocks the school and colony procedures', function (string $procedure, string $destination) {
    Http::fake([
        'https://identity.example.test/token' => Http::response(['access_token' => 'test-token', 'refresh_token' => 'unused-token']),
        'https://identity.example.test/userinfo' => Http::response(['user' => [
            'sub' => '101',
            'given_name' => 'Ana',
            'family_name' => 'Pérez',
            'documento_identidad' => '99123456',
            'email' => 'ana@example.test',
        ]]),
    ]);

    $authorize = $this->get('https://auth.example.test/tramites/ingresar?tramite='.$procedure);
    parse_str(parse_url($authorize->headers->get('Location'), PHP_URL_QUERY), $query);
    expect($query)->toMatchArray([
        'client_id' => 'municipal-test-client',
        'redirect_uri' => 'https://auth.example.test/callback',
        'response_type' => 'code',
        'scope' => 'openid profile',
        'code_challenge_method' => 'S256',
    ]);

    $this->get('https://auth.example.test/callback?'.http_build_query(['state' => $query['state'], 'code' => 'test-code']))
        ->assertRedirect('https://auth.example.test'.$destination)
        ->assertSessionHas('citizen_identity.dni', '99123456')
        ->assertSessionMissing('mi_catamarca.authorization');

    $citizen = User::query()->where('dni', '99123456')->sole();
    expect($citizen->role)->toBe('citizen')
        ->and($citizen->email)->toEndWith('@mi-catamarca.invalid');
    $this->assertAuthenticatedAs($citizen);

    $this->get('https://auth.example.test/escuela-municipal/inscripciones')->assertOk();
    $this->get('https://auth.example.test/colonias')->assertInertia(fn (Assert $page) => $page
        ->where('canRegister', true)
        ->where('verifiedTutor.guardianName', 'Ana Pérez'));
    $this->get('https://auth.example.test/tramites')->assertInertia(fn (Assert $page) => $page
        ->where('signInAvailable', false)
        ->where('citizenName', 'Ana Pérez'));

    Http::assertSent(fn (Request $request): bool => $request->url() === 'https://identity.example.test/token'
        && $request['code'] === 'test-code'
        && rtrim(strtr(base64_encode(hash('sha256', $request['code_verifier'], true)), '+/', '-_'), '=') === $query['code_challenge']);
    Http::assertSent(fn (Request $request): bool => $request->url() === 'https://identity.example.test/userinfo'
        && $request->hasHeader('Authorization', 'Bearer test-token'));
})->with([
    'Escuela Municipal' => ['escuela', '/escuela-municipal/inscripciones'],
    'Colonias de Verano' => ['colonias', '/colonias'],
]);

test('an invalid OAuth state is consumed without calling the provider', function () {
    $this->get('https://auth.example.test/tramites/ingresar');

    $this->get('https://auth.example.test/callback?state=invalid&code=test-code')
        ->assertRedirect('https://auth.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error')
        ->assertSessionMissing('mi_catamarca.authorization');

    $this->assertGuest();
    Http::assertNothingSent();
});

test('Mi Catamarca cannot sign in to a municipal staff account by DNI', function () {
    $staff = User::factory()->create(['dni' => '99123456', 'role' => 'citizen', 'module_permissions' => ['education_management' => true]]);
    Http::fake([
        'https://identity.example.test/token' => Http::response(['access_token' => 'test-token']),
        'https://identity.example.test/userinfo' => Http::response([
            'sub' => '101',
            'given_name' => 'Ana',
            'family_name' => 'Pérez',
            'documento_identidad' => $staff->dni,
        ]),
    ]);

    $authorize = $this->get('https://auth.example.test/tramites/ingresar');
    parse_str(parse_url($authorize->headers->get('Location'), PHP_URL_QUERY), $query);

    $this->get('https://auth.example.test/callback?'.http_build_query(['state' => $query['state'], 'code' => 'test-code']))
        ->assertRedirect('https://auth.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error')
        ->assertSessionMissing('citizen_identity');

    $this->assertGuest();
});
