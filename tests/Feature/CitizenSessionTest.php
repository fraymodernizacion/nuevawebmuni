<?php

use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Models\Enrollment;
use App\Models\User;
use App\Services\MiCatamarca;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config(['colonies.require_citizen_identity' => true, 'mi-catamarca.logout_from_provider' => false]);
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
});

test('a municipal account can use both citizen procedures without opening an internal session', function () {
    $staff = User::factory()->admin()->create([
        'dni' => '99123456',
        'module_permissions' => ['colonies_management' => true, 'education_management' => true],
    ]);
    ColonySeason::factory()->acceptingRegistrations()->create();
    $participant = ColonyRegistration::factory()->create([
        'year' => 2026,
        'guardian_key' => ColonyRegistrationData::identityKey($staff->dni),
    ]);
    ColonyRegistration::factory()->create(['year' => 2026]);
    Storage::fake('local')->put('prueba.pdf', '%PDF-1.7');
    $linked = Enrollment::factory()->create(['guardian_dni' => $staff->dni, 'debt_path' => 'prueba.pdf']);
    $unlinked = Enrollment::factory()->create(['guardian_dni' => '99123457', 'debt_path' => 'prueba.pdf']);

    $provider = Mockery::mock(MiCatamarca::class);
    $provider->shouldReceive('portalOrigin')->andReturn('https://municipio.example.test');
    $provider->shouldReceive('redirect')->twice()->andReturn(redirect()->away('https://identidad.example.test/authorize'));
    $provider->shouldReceive('identity')->twice()->andReturn(['dni' => $staff->dni, 'name' => $staff->name, 'id_token' => 'id-token']);
    $this->instance(MiCatamarca::class, $provider);

    $this->get('https://municipio.example.test/tramites')->assertInertia(fn (Assert $page) => $page
        ->where('citizenName', null));
    $this->get('https://municipio.example.test/tramites/ingresar?tramite=colonias')
        ->assertRedirect('https://identidad.example.test/authorize');
    $this->get('https://municipio.example.test/callback?code=test-code')
        ->assertRedirect('https://municipio.example.test/colonias')
        ->assertSessionHas('citizen_identity.dni', $staff->dni);
    $this->assertAuthenticatedAs($staff, 'citizen');
    $this->assertGuest('web');

    $this->get('https://municipio.example.test/tramites')->assertInertia(fn (Assert $page) => $page
        ->where('citizenName', $staff->name));
    $this->get('https://municipio.example.test/colonias')->assertInertia(fn (Assert $page) => $page
        ->where('auth.user', null)
        ->where('canRegister', true)
        ->where('verifiedTutor.guardianName', $staff->name)
        ->has('previousParticipants', 1)
        ->where('previousParticipants.0.id', $participant->id));
    $this->get('https://municipio.example.test/escuela-municipal/inscripciones')->assertInertia(fn (Assert $page) => $page
        ->where('name', $staff->name)
        ->missing('secretary')
        ->has('enrollments', 1)
        ->where('enrollments.0.reference', $linked->reference));
    $this->get(route('education.enrollment.download', ['enrollment' => $linked, 'kind' => 'debt']))
        ->assertDownload('libre-deuda-2026.pdf');
    $this->get(route('education.enrollment.download', ['enrollment' => $unlinked, 'kind' => 'debt']))
        ->assertForbidden();

    foreach (['dashboard', 'admin.colonies.index', 'education.secretary.index', 'profile.edit'] as $route) {
        $this->getJson(route($route))->assertUnauthorized();
    }

    $this->get('https://municipio.example.test/ingresar/mi-catamarca')
        ->assertRedirect('https://identidad.example.test/authorize');
    $this->get('https://municipio.example.test/callback?code=test-code')
        ->assertRedirect(config('fortify.home'))->assertSessionMissing('citizen_identity');
    $this->assertGuest('citizen');
    $this->assertAuthenticatedAs($staff, 'web');
    $this->get(route('admin.colonies.index'))->assertOk();
    expect($staff->fresh()->role)->toBe('admin')->and(User::query()->count())->toBe(1);
});

test('the citizen login keeps an inactive municipal account signed out', function () {
    $staff = User::factory()->admin()->create(['dni' => '99123456', 'active' => false]);
    $provider = Mockery::mock(MiCatamarca::class);
    $provider->shouldReceive('portalOrigin')->andReturn('https://municipio.example.test');
    $provider->shouldReceive('redirect')->once()->andReturn(redirect()->away('https://identidad.example.test/authorize'));
    $provider->shouldReceive('identity')->once()->andReturn(['dni' => $staff->dni, 'name' => $staff->name, 'id_token' => 'id-token']);
    $this->instance(MiCatamarca::class, $provider);

    $this->get('https://municipio.example.test/tramites/ingresar');
    $this->get('https://municipio.example.test/callback?code=test-code')
        ->assertRedirect('https://municipio.example.test/tramites')
        ->assertSessionHas('mi_catamarca.error')
        ->assertSessionMissing('citizen_identity');

    $this->assertGuest('citizen');
    $this->assertGuest('web');
});

test('a verified citizen DNI only opens the municipal session after access is assigned', function () {
    $citizen = User::factory()->create(['role' => 'citizen', 'dni' => '31000008']);
    $provider = Mockery::mock(MiCatamarca::class);
    $provider->shouldReceive('portalOrigin')->andReturn('https://municipio.example.test');
    $provider->shouldReceive('redirect')->twice()->andReturn(redirect()->away('https://identidad.example.test/authorize'));
    $provider->shouldReceive('identity')->twice()->andReturn(['dni' => $citizen->dni, 'name' => $citizen->name, 'id_token' => 'test-token']);
    $this->instance(MiCatamarca::class, $provider);
    $this->get('https://municipio.example.test/ingresar/mi-catamarca')->assertRedirect('https://identidad.example.test/authorize');
    $this->get('https://municipio.example.test/callback?code=test-code')->assertSessionHas('mi_catamarca.error');
    $this->assertGuest('web');

    $citizen->update(['role' => 'staff', 'module_permissions' => ['workshops_management' => true]]);
    $this->get('https://municipio.example.test/ingresar/mi-catamarca')->assertRedirect('https://identidad.example.test/authorize');
    $this->get('https://municipio.example.test/callback?code=test-code')->assertRedirect(config('fortify.home'));
    $this->assertAuthenticatedAs($citizen, 'web');
    $this->assertGuest('citizen');
    expect(User::query()->where('dni', $citizen->dni)->count())->toBe(1);
});
