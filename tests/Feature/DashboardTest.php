<?php

use App\Models\IntakeDepartment;
use App\Models\User;

test('guests are redirected to the login page', function () {
    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('login'));
});

test('authenticated users with crew access are redirected to their work', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('crew.work.index'));
});

test('intake department users are redirected to their department panel', function () {
    $user = User::factory()->intakeDepartment()->create([
        'intake_department_id' => IntakeDepartment::factory()->create(['slug' => 'sonido', 'name' => 'Sonido', 'secretariat' => 'Cultura']),
    ]);
    $this->actingAs($user);

    $this->get(route('dashboard'))->assertRedirect(route('intake.department.index'));
    $this->get(route('intake.department.index'))->assertOk();
});

test('intake managers are redirected to the intake inbox', function () {
    $user = User::factory()->create(['role' => 'citizen', 'module_permissions' => ['intake_management' => true]]);
    $this->actingAs($user);

    $this->get(route('dashboard'))->assertRedirect(route('admin.intake.index'));
});
