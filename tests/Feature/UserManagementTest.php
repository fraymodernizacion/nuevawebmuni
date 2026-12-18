<?php

use App\Models\User;
use App\Support\UserModules;

test('superadmin can open user management', function () {
    $superadmin = User::factory()->superAdmin()->create();

    $this->actingAs($superadmin)
        ->get(route('admin.users.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/users/index')
            ->has('users')
            ->where('options.modules.0.key', 'complaints_management')
            ->where('options.modules.2.key', 'crew_work')
            ->where('options.modules.2.label', 'Mis trabajos'),
        );
});

test('admin without user management permission cannot open user management', function () {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->get(route('admin.users.index'))
        ->assertForbidden();
});

test('user module permissions normalize stored truthy values', function () {
    $permissions = UserModules::normalize([
        'crew_work' => '1',
        'inventory_management' => 1,
        'user_management' => 'true',
        'route_planning' => false,
    ]);

    expect($permissions['crew_work'])->toBeTrue()
        ->and($permissions['inventory_management'])->toBeTrue()
        ->and($permissions['user_management'])->toBeTrue()
        ->and($permissions['route_planning'])->toBeFalse();
});

test('superadmin can create user with module permissions', function () {
    $superadmin = User::factory()->superAdmin()->create();

    $this->actingAs($superadmin)
        ->post(route('admin.users.store'), [
            'name' => 'Jefa de Reclamos',
            'dni' => '30.123.456',
            'role' => 'operator',
            'active' => true,
            'module_permissions' => [
                'complaints_management' => true,
                'complaint_operations' => true,
            ],
        ])
        ->assertRedirect();

    $user = User::where('dni', '30123456')->firstOrFail();

    expect($user->canUseComplaintManagement())->toBeTrue()
        ->and($user->canUseComplaintOperations())->toBeTrue()
        ->and($user->canManageUsers())->toBeFalse()
        ->and($user->dni)->toBe('30123456');
});

test('superadmin can update user permissions without altering old credentials', function () {
    $superadmin = User::factory()->superAdmin()->create();
    $user = User::factory()->warehouseManager()->create([
        'module_permissions' => ['inventory_management' => true],
    ]);
    $password = $user->password;

    $this->actingAs($superadmin)
        ->patch(route('admin.users.update', $user), [
            'name' => 'Operador Mesa',
            'username' => $user->username,
            'dni' => '28 111 222',
            'email' => $user->email,
            'password' => '',
            'role' => 'warehouse_manager',
            'active' => true,
            'module_permissions' => [
                'user_management' => true,
            ],
        ])
        ->assertRedirect();

    $user->refresh();

    expect($user->password)->toBe($password)
        ->and($user->canManageUsers())->toBeTrue()
        ->and($user->canManageInventory())->toBeFalse()
        ->and($user->dni)->toBe('28111222');
});

test('user management creates and revokes the exclusive colony scanner permission', function () {
    $superadmin = User::factory()->superAdmin()->create();
    $data = [
        'name' => 'Tallerista de prueba',
        'username' => 'tallerista.prueba',
        'dni' => '30123456',
        'email' => 'tallerista@example.test',
        'role' => 'colony_instructor',
        'active' => true,
        'module_permissions' => ['colonies_attendance' => true],
    ];
    $this->actingAs($superadmin)
        ->post(route('admin.users.store'), [...$data, 'password' => 'password'])->assertSessionHasNoErrors();
    $instructor = User::query()->where('dni', $data['dni'])->sole();
    expect($instructor->can('scan-colony-attendance'))->toBeTrue()
        ->and($instructor->can('manage-colonies'))->toBeFalse()
        ->and($instructor->canUseComplaintManagement())->toBeFalse();
    $this->patch(route('admin.users.update', $instructor), [...$data, 'module_permissions' => []])
        ->assertSessionHasNoErrors();
    expect($instructor->refresh()->can('scan-colony-attendance'))->toBeFalse();
});

test('example', function () {
    $response = $this->get('/');

    $response->assertStatus(200);
});

test('module-only staff can be granted and then lose an individual management permission', function (string $module, string $gate, string $route) {
    $user = User::factory()->create(['role' => 'staff', 'username' => 'personal.modulos']);
    $data = [...$user->only(['name', 'username', 'email', 'role', 'active']), 'module_permissions' => [$module => true]];
    $admin = User::factory()->superAdmin()->create();
    $this->actingAs($admin)->patch(route('admin.users.update', $user), $data)->assertSessionHasNoErrors();
    expect($user->refresh()->can($gate))->toBeTrue()->and($user->canManageComplaints())->toBeFalse()->and($user->canUseIntakeManagement())->toBeFalse();
    $this->actingAs($user)->get(route('dashboard'))->assertRedirect(route($route));
    $this->actingAs($admin)->patch(route('admin.users.update', $user), [...$data, 'module_permissions' => [$module => false]])->assertSessionHasNoErrors();
    expect($user->refresh()->can($gate))->toBeFalse();
    $this->actingAs($user)->get(route($route))->assertForbidden();
})->with([
    ['workshops_management', 'manage-workshops', 'admin.workshops.index'],
    ['colonies_management', 'manage-colonies', 'admin.colonies.index'],
    ['education_management', 'manage-education', 'education.secretary.index'],
    ['organization_management', 'manage-organization', 'admin.organization.index'],
    ['bulletins_management', 'manage-bulletins', 'admin.bulletins.index'],
    ['procurements_management', 'manage-procurements', 'admin.procurements.index'],
    ['news_management', 'manage-news', 'admin.news.index'],
]);

test('municipal user management omits citizens and can explicitly habilitate the same identity without duplicating records', function () {
    $admin = User::factory()->superAdmin()->create();
    $citizen = User::factory()->create(['role' => 'citizen', 'dni' => '30123458']);
    $this->actingAs($admin)->get(route('admin.users.index'))
        ->assertInertia(fn ($page) => $page->has('users', 1)->where('users.0.id', $admin->id)->missing('users.0.email'));
    $simple = ['name' => 'Laura Gómez', 'dni' => '31.234.567'];
    $this->post(route('admin.users.store'), $simple)->assertSessionHasNoErrors();
    $staff = User::where('dni', '31234567')->sole();
    expect($staff->role)->toBe('staff')->and($staff->active)->toBeTrue()->and($staff->username)->toBeNull();
    $this->post(route('admin.users.store'), $simple)->assertSessionHasErrors('dni');

    $linked = ['name' => 'Carla Gómez', 'dni' => $citizen->dni];
    $this->patch(route('admin.users.update', $citizen), [...$linked, 'role' => 'staff'])->assertNotFound();
    $this->post(route('admin.users.store'), $linked)->assertSessionHasErrors('promote_citizen');
    expect($citizen->refresh()->role)->toBe('citizen');
    $this->post(route('admin.users.store'), [...$linked, 'promote_citizen' => true])->assertSessionHasNoErrors();
    expect($citizen->refresh()->isMunicipalStaff())->toBeTrue()->and(User::count())->toBe(3);
});

test('delegated user management cannot create or modify a superadmin', function () {
    $manager = User::factory()->create(['role' => 'staff', 'module_permissions' => ['user_management' => true]]);
    $root = User::factory()->superAdmin()->create(['dni' => '31234568']);
    $this->actingAs($manager)->post(route('admin.users.store'), ['name' => 'Nuevo usuario', 'dni' => '31234569', 'role' => 'superadmin'])->assertSessionHasErrors('role');
    $this->patch(route('admin.users.update', $root), ['name' => 'Otro nombre', 'dni' => $root->dni, 'role' => 'staff'])->assertForbidden();
});

test('user management can persist several education levels and restore full access', function () {
    $manager = User::factory()->superAdmin()->create();
    $staff = User::factory()->create(['role' => 'staff', 'dni' => '30123457']);
    $route = route('admin.users.update', $staff);
    $payload = ['name' => $staff->name, 'dni' => $staff->dni, 'role' => 'staff', 'module_permissions' => ['education_management' => true]];
    $this->actingAs($manager)->patch($route, [...$payload, 'education_levels' => ['primario', 'secundario']])->assertSessionHasNoErrors();
    expect($staff->refresh()->educationLevelScope())->toBe(['primario', 'secundario']);
    $this->patch($route, [...$payload, 'education_levels' => ['universitario']])->assertSessionHasErrors('education_levels.0');
    $this->patch($route, [...$payload, 'education_levels' => []])->assertSessionHasErrors('education_levels');
    $this->patch($route, [...$payload, 'education_levels' => null])->assertSessionHasNoErrors();
    expect($staff->refresh()->educationLevelScope())->toBeNull();
});

test('a delegated administrator cannot grant broader education access than their own', function () {
    $manager = User::factory()->create(['role' => 'staff', 'dni' => '33123457', 'education_levels' => ['primario'], 'module_permissions' => ['education_management' => true, 'user_management' => true]]);
    $data = ['name' => $manager->name, 'dni' => $manager->dni, 'role' => 'staff', 'module_permissions' => $manager->module_permissions];
    $this->actingAs($manager)->patch(route('admin.users.update', $manager), [...$data, 'education_levels' => null])->assertSessionHasErrors('education_levels');
    $this->post(route('admin.users.store'), [...$data, 'dni' => '33123456', 'education_levels' => ['secundario']])->assertSessionHasErrors('education_levels');
    expect($manager->refresh()->educationLevelScope())->toBe(['primario']);
});
