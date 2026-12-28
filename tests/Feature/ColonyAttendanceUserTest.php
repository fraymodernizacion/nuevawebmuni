<?php

use App\Models\User;
use App\Services\MiCatamarca;
use Illuminate\Support\Facades\Auth;

beforeEach(function () {
    $this->withoutVite();
});

test('colony managers can grant only the selected attendance permissions', function (bool $colonies, bool $workshops) {
    $manager = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_management' => true]]);

    $this->actingAs($manager)->post(route('admin.colonies.attendance-users.store'), [
        'first_name' => 'Ana',
        'last_name' => 'Pérez',
        'dni' => '12345678',
        'colonies' => $colonies,
        'workshops' => $workshops,
        'role' => 'superadmin',
        'module_permissions' => ['user_management' => true],
    ])->assertRedirect(route('admin.colonies.index'))->assertSessionHasNoErrors();

    $account = User::where('dni', '12345678')->sole();

    expect($account->name)->toBe('Ana Pérez')
        ->and($account->role)->toBe('staff')
        ->and($account->can('scan-colony-attendance'))->toBe($colonies)
        ->and($account->can('scan-workshop-attendance'))->toBe($workshops)
        ->and($account->can('manage-colonies'))->toBeFalse()
        ->and($account->can('manage-workshops'))->toBeFalse()
        ->and($account->canManageUsers())->toBeFalse();

    $this->actingAs($account)->get(route('dashboard'))
        ->assertRedirect(route($colonies ? 'admin.colonies.scanner.index' : 'admin.workshops.scanner.index'));
})->with([[true, false], [false, true], [true, true]]);

test('attendance access reuses existing accounts and preserves existing municipal permissions', function () {
    $manager = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_management' => true]]);
    $account = User::factory()->create(['role' => 'citizen', 'dni' => '12345678']);

    $input = ['first_name' => 'Ana', 'last_name' => 'Pérez', 'dni' => $account->dni];

    $this->actingAs($manager)->post(route('admin.colonies.attendance-users.store'), $input + ['colonies' => true, 'workshops' => false])
        ->assertSessionHasNoErrors();

    expect($account->refresh()->role)->toBe('staff')
        ->and($account->module_permissions)->toBe(['colonies_attendance' => true]);

    $this->post(route('admin.colonies.attendance-users.store'), $input + ['colonies' => false, 'workshops' => true])
        ->assertSessionHasNoErrors();

    expect($account->refresh()->name)->not->toBe('Ana Pérez')
        ->and($account->can('scan-colony-attendance'))->toBeTrue()
        ->and($account->can('scan-workshop-attendance'))->toBeTrue()
        ->and(User::where('dni', $account->dni)->count())->toBe(1);
});

test('attendance managers require a plain DNI and a selection and cannot reactivate accounts', function () {
    $manager = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_management' => true]]);
    $account = User::factory()->create(['role' => 'staff', 'dni' => '12345678', 'active' => false]);
    $input = ['first_name' => 'Ana', 'last_name' => 'Pérez'];
    $url = route('admin.colonies.attendance-users.store');

    $this->actingAs($manager)->post($url, $input + ['dni' => '12.345.678', 'colonies' => true, 'workshops' => false])
        ->assertSessionHasErrors('dni');
    $this->post($url, $input + ['dni' => '22345678', 'colonies' => false, 'workshops' => false])
        ->assertSessionHasErrors('colonies');
    $this->post($url, $input + ['dni' => $account->dni, 'colonies' => true, 'workshops' => false])
        ->assertSessionHasErrors('dni');

    expect($account->refresh()->active)->toBeFalse()
        ->and(User::where('dni', '22345678')->exists())->toBeFalse();
});

test('operators with scanner access cannot create other attendance users', function () {
    $operator = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_attendance' => true]]);

    $this->actingAs($operator)->post(route('admin.colonies.attendance-users.store'), [
        'first_name' => 'Ana',
        'last_name' => 'Pérez',
        'dni' => '12345678',
        'colonies' => true,
        'workshops' => true,
    ])->assertForbidden();
});

test('a new attendance user signs in through the staff callback for the verified DNI', function () {
    $manager = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_management' => true]]);
    $dni = '12345678';
    $this->actingAs($manager)->post(route('admin.colonies.attendance-users.store'), [
        'first_name' => 'Ana',
        'last_name' => 'Pérez',
        'dni' => $dni,
        'colonies' => false,
        'workshops' => true,
    ])->assertSessionHasNoErrors();

    Auth::guard('web')->logout();

    $this->mock(MiCatamarca::class, function ($provider) use ($dni): void {
        $provider->shouldReceive('portalOrigin')->andReturn('https://auth.example.test');
        $provider->shouldReceive('identity')->once()->andReturn([
            'dni' => $dni,
            'name' => 'Ana Pérez',
            'id_token' => 'test-token',
        ]);
    });

    $this->withSession(['mi_catamarca.authorization' => [
        'audience' => 'staff',
        'expires' => now()->addMinute()->timestamp,
    ]])->get('https://auth.example.test/callback?code=test-code')
        ->assertRedirect(config('fortify.home'));

    $this->assertAuthenticatedAs(User::where('dni', $dni)->sole());
    $this->get(route('dashboard'))->assertRedirect(route('admin.workshops.scanner.index'));
});
