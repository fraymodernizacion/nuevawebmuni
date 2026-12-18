<?php

use App\Models\User;
use App\Services\MiCatamarca;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('auth/login')
            ->where('passwordLogin', true));
});

test('users can authenticate using the login screen', function () {
    $user = User::factory()->create();

    $response = $this->post(route('login.store'), [
        'username' => $user->username,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('dashboard sends users with crew work access to their work', function () {
    $user = User::factory()->crewMember()->create();

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertRedirect(route('crew.work.index'));
});

test('users can authenticate with email', function () {
    $user = User::factory()->create();

    $response = $this->post(route('login.store'), [
        'username' => strtoupper($user->email),
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('users can authenticate with dni', function () {
    $user = User::factory()->create([
        'dni' => '30123456',
    ]);

    $response = $this->post(route('login.store'), [
        'username' => '30.123.456',
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = User::factory()->withTwoFactor()->create();

    $response = $this->post(route('login'), [
        'username' => $user->username,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('two-factor.login'));
    $response->assertSessionHas('login.id', $user->id);
    $this->assertGuest();
});

test('users can not authenticate with invalid password', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'username' => $user->username,
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('users can logout', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('home'));

    $this->assertGuest();
});

test('inactive users can not authenticate', function () {
    $user = User::factory()->create(['active' => false]);

    $this->post(route('login.store'), [
        'username' => $user->username,
        'password' => 'password',
    ]);

    $this->assertGuest();
});

test('users are rate limited', function () {
    $user = User::factory()->create();

    RateLimiter::increment(md5('login'.implode('|', [$user->username, '127.0.0.1'])), amount: 5);

    $response = $this->post(route('login.store'), [
        'username' => $user->username,
        'password' => 'wrong-password',
    ]);

    $response->assertTooManyRequests();
});

test('municipal password login stays disabled outside local development and testing', function () {
    $staff = User::factory()->superAdmin()->create();
    $this->app->instance('env', 'production');
    $this->withoutMiddleware(PreventRequestForgery::class);
    $provider = Mockery::mock(MiCatamarca::class);
    $provider->shouldReceive('portalOrigin')->andReturn('http://localhost');
    $this->app->instance(MiCatamarca::class, $provider);

    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page
        ->where('miCatamarcaLogin', true)->where('passwordLogin', false));
    $this->post(route('login.store'), ['username' => $staff->username, 'password' => 'password'])
        ->assertSessionHasErrors('username');
    $this->assertGuest('web');
});
