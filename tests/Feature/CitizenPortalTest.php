<?php

use App\Models\ColonySeason;
use App\Models\User;
use Chmereles\MiCatamarca\Socialite\MiCatamarcaProvider;
use Chmereles\MiCatamarca\Socialite\MiCatamarcaUser;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Symfony\Component\HttpFoundation\RedirectResponse;

beforeEach(function () {
    $this->withoutVite();

    config([
        'mi-catamarca.client_id' => 'municipal-test-client',
        'mi-catamarca.client_secret' => 'test-secret',
        'mi-catamarca.redirect' => 'https://auth.example.test/callback',
        'mi-catamarca.base_url' => 'https://identity.example.test/openid',
        'mi-catamarca.logout_from_provider' => false,
    ]);

    Http::preventStrayRequests();
});

/**
 * Replace the Mi Catamarca driver; the protocol itself is covered by the package tests.
 */
function fakeMiCatamarcaDriver(): MiCatamarcaProvider
{
    $provider = Mockery::mock(MiCatamarcaProvider::class);
    $provider->shouldReceive('with')->with([])->andReturnSelf()->byDefault();
    $provider->shouldReceive('redirect')->andReturn(new RedirectResponse('https://identity.example.test/openid/authorize/'))->byDefault();

    Socialite::shouldReceive('driver')->with('mi-catamarca')->andReturn($provider);

    return $provider;
}

/**
 * @param  array<string, mixed>  $claims
 */
function miCatamarcaUser(array $claims = []): MiCatamarcaUser
{
    $claims = array_merge([
        'sub' => '101',
        'given_name' => 'Ana',
        'family_name' => 'Pérez',
        'documento_identidad' => '99123456',
        'email' => 'ana@example.test',
    ], $claims);

    $user = (new MiCatamarcaUser)->setRaw($claims)->map(['id' => $claims['sub'], 'email' => $claims['email']]);

    return $user->setIdToken('id-token-value', ['sub' => $claims['sub']]);
}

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
    config(['mi-catamarca.client_secret' => null]);

    $this->get(route('citizen.portal'))->assertInertia(fn (Assert $page) => $page
        ->component('citizen-portal')
        ->where('signInAvailable', false));

    $this->get(route('citizen.login'))->assertNotFound();
    $this->get(route('login.mi-catamarca'))->assertNotFound();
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

test('one Mi Catamarca session unlocks the citizen procedures', function (string $procedure, string $destination) {
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('user')->once()->andReturn(miCatamarcaUser());

    $this->get('https://auth.example.test/tramites/ingresar?tramite='.$procedure)
        ->assertRedirect('https://identity.example.test/openid/authorize/')
        ->assertSessionHas('mi_catamarca.authorization.audience', 'citizen');

    $this->get('https://auth.example.test/callback?code=test-code&state=test-state')
        ->assertRedirect('https://auth.example.test'.$destination)
        ->assertSessionHas('citizen_identity.dni', '99123456')
        ->assertSessionHas('mi_catamarca.id_token', 'id-token-value')
        ->assertSessionMissing('mi_catamarca.authorization');

    $citizen = User::query()->where('dni', '99123456')->sole();
    expect($citizen->role)->toBe('citizen')
        ->and($citizen->name)->toBe('Ana Pérez')
        ->and($citizen->email)->toEndWith('@mi-catamarca.invalid');
    $this->assertAuthenticatedAs($citizen, 'citizen');
    $this->assertGuest('web');

    $this->get('https://auth.example.test/escuela-municipal/inscripciones')->assertOk();
    $this->get('https://auth.example.test/colonias')->assertInertia(fn (Assert $page) => $page
        ->where('canRegister', true)
        ->where('verifiedTutor.guardianName', 'Ana Pérez'));
    $this->get('https://auth.example.test/tramites')->assertInertia(fn (Assert $page) => $page
        ->where('signInAvailable', false)
        ->where('citizenName', 'Ana Pérez'));
})->with([
    'Escuela Municipal' => ['escuela', '/escuela-municipal/inscripciones'],
    'Talleres Municipales' => ['talleres', '/talleres'],
    'Colonias de Verano' => ['colonias', '/colonias'],
]);

test('an invalid OAuth state is consumed without signing in', function () {
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('user')->once()->andThrow(new InvalidStateException);

    $this->get('https://auth.example.test/tramites/ingresar');

    $this->get('https://auth.example.test/callback?state=invalid&code=test-code')
        ->assertRedirect('https://auth.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error')
        ->assertSessionMissing('mi_catamarca.authorization');

    $this->assertGuest();
    Http::assertNothingSent();
});

test('a callback without a pending sign in never reaches the provider', function () {
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldNotReceive('user');

    $this->get('https://auth.example.test/callback?state=test-state&code=test-code')
        ->assertRedirect('https://auth.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error');

    $this->assertGuest();
});

test('an expired sign in is rejected before reaching the provider', function () {
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldNotReceive('user');

    $this->get('https://auth.example.test/tramites/ingresar');
    $this->travel(11)->minutes();

    $this->get('https://auth.example.test/callback?state=test-state&code=test-code')
        ->assertRedirect('https://auth.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error');

    $this->assertGuest();
});

test('identities without a valid DNI or full name are rejected', function (array $claims) {
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('user')->once()->andReturn(miCatamarcaUser($claims));

    $this->get('https://auth.example.test/tramites/ingresar');

    $this->get('https://auth.example.test/callback?state=test-state&code=test-code')
        ->assertRedirect('https://auth.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error');

    $this->assertGuest();
    expect(User::query()->count())->toBe(0);
})->with([
    'missing DNI' => [['documento_identidad' => null]],
    'malformed DNI' => [['documento_identidad' => '99.123.456']],
    'missing family name' => [['family_name' => '']],
]);

test('Mi Catamarca rejects inactive municipal accounts in the citizen portal', function () {
    $staff = User::factory()->admin()->create(['dni' => '99123456', 'active' => false]);
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('user')->once()->andReturn(miCatamarcaUser(['documento_identidad' => $staff->dni]));

    $this->get('https://auth.example.test/tramites/ingresar');

    $this->get('https://auth.example.test/callback?state=test-state&code=test-code')
        ->assertRedirect('https://auth.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error')
        ->assertSessionMissing('citizen_identity');

    $this->assertGuest();
    $this->assertGuest('citizen');
});

test('the staff login page offers Mi Catamarca only when it is configured', function () {
    $this->get('https://auth.example.test/login')->assertInertia(fn (Assert $page) => $page
        ->component('auth/login')
        ->where('miCatamarcaLogin', true));

    config(['mi-catamarca.client_secret' => null]);

    $this->get('https://auth.example.test/login')->assertInertia(fn (Assert $page) => $page
        ->where('miCatamarcaLogin', false));
});

test('staff sign in with Mi Catamarca starts on the callback host', function () {
    fakeMiCatamarcaDriver();

    $this->get('https://municipio.example.test/ingresar/mi-catamarca')
        ->assertRedirect('https://auth.example.test/ingresar/mi-catamarca');

    $this->get('https://auth.example.test/ingresar/mi-catamarca')
        ->assertRedirect('https://identity.example.test/openid/authorize/')
        ->assertSessionHas('mi_catamarca.authorization.audience', 'staff');
});

test('staff sign in runs on the portal host when the callback host only relays it', function () {
    config(['mi-catamarca.portal_url' => 'https://municipio.example.test']);
    $staff = User::factory()->admin()->create(['dni' => '99123456']);
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('user')->once()->andReturn(miCatamarcaUser());

    $this->get('https://auth.example.test/ingresar/mi-catamarca')
        ->assertRedirect('https://municipio.example.test/ingresar/mi-catamarca');

    $this->get('https://municipio.example.test/ingresar/mi-catamarca')
        ->assertRedirect('https://identity.example.test/openid/authorize/')
        ->assertSessionHas('mi_catamarca.authorization.audience', 'staff');

    $this->get('https://auth.example.test/callback?state=test-state&code=test-code')->assertNotFound();

    $this->get('https://municipio.example.test/callback?state=test-state&code=test-code')
        ->assertRedirect(config('fortify.home'));

    $this->assertAuthenticatedAs($staff);
});

test('the configured prompt is sent to Mi Catamarca so it asks for credentials again', function () {
    config(['mi-catamarca.prompt' => 'login']);
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('with')->once()->with(['prompt' => 'login'])->andReturnSelf();

    $this->get('https://auth.example.test/ingresar/mi-catamarca')
        ->assertRedirect('https://identity.example.test/openid/authorize/');
});

test('locally the sign in goes straight to the provider without changing host', function () {
    fakeMiCatamarcaDriver();
    app()['env'] = 'local';

    $this->get('http://localhost:8000/ingresar/mi-catamarca')
        ->assertRedirect('https://identity.example.test/openid/authorize/')
        ->assertSessionHas('mi_catamarca.authorization.audience', 'staff');
});

test('municipal staff sign in with Mi Catamarca through the DNI on their account', function () {
    $staff = User::factory()->admin()->create(['dni' => '99123456']);
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('user')->once()->andReturn(miCatamarcaUser(['email' => 'personal@example.test']));

    $this->get('https://auth.example.test/ingresar/mi-catamarca');

    $this->get('https://auth.example.test/callback?state=test-state&code=test-code')
        ->assertRedirect(config('fortify.home'))
        ->assertSessionHas('mi_catamarca.id_token', 'id-token-value')
        ->assertSessionMissing('citizen_identity');

    $this->assertAuthenticatedAs($staff);
    expect($staff->fresh()->email)->not->toBe('personal@example.test')
        ->and(User::query()->count())->toBe(1);
});

test('staff sign in with Mi Catamarca is rejected without an active municipal account for the DNI', function (?Closure $makeUser) {
    $makeUser?->__invoke();
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('user')->once()->andReturn(miCatamarcaUser());
    $usersBefore = User::query()->count();

    $this->get('https://auth.example.test/ingresar/mi-catamarca');

    $this->get('https://auth.example.test/callback?state=test-state&code=test-code')
        ->assertRedirect('https://auth.example.test/login')
        ->assertSessionHas('mi_catamarca.error');

    $this->assertGuest();
    expect(User::query()->count())->toBe($usersBefore);
})->with([
    'unknown DNI' => [null],
    'citizen account' => [fn () => User::factory()->create(['dni' => '99123456', 'role' => 'citizen'])],
    'inactive staff account' => [fn () => User::factory()->admin()->create(['dni' => '99123456', 'active' => false])],
]);

test('logout stays local unless provider logout is enabled', function () {
    $staff = User::factory()->admin()->create();

    $this->actingAs($staff)
        ->withSession(['mi_catamarca.id_token' => 'id-token-value'])
        ->post(route('logout'))
        ->assertRedirect('/');

    $this->assertGuest();
});

test('logout also ends the Mi Catamarca session when enabled', function () {
    config(['mi-catamarca.logout_from_provider' => true]);
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldReceive('logoutUrl')
        ->once()
        ->with('id-token-value', url('/'))
        ->andReturn('https://identity.example.test/openid/end-session/?id_token_hint=id-token-value');

    $this->actingAs(User::factory()->admin()->create())
        ->withSession(['mi_catamarca.id_token' => 'id-token-value'])
        ->post(route('logout'))
        ->assertRedirect('https://identity.example.test/openid/end-session/?id_token_hint=id-token-value');

    $this->assertGuest();
});

test('password sessions log out locally even when provider logout is enabled', function () {
    config(['mi-catamarca.logout_from_provider' => true]);
    $provider = fakeMiCatamarcaDriver();
    $provider->shouldNotReceive('logoutUrl');

    $this->actingAs(User::factory()->admin()->create())
        ->post(route('logout'))
        ->assertRedirect('/');
});
