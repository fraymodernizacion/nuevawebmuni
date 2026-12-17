<?php

use App\Models\IntakeRequestSubtype;
use App\Models\IntakeRequestType;
use App\Models\User;
use Database\Seeders\ComplaintModuleSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
});

test('only administrators and authorized staff can change public modules', function () {
    $url = route('admin.procedures.visibility', 'tracking');
    $staff = User::factory()->operator()->create(['module_permissions' => ['procedures_management' => true]]);
    foreach ([['role' => 'operator', 'module_permissions' => []], ['role' => 'citizen', 'module_permissions' => ['procedures_management' => true]]] as $attributes) {
        $this->actingAs(User::factory()->create($attributes))->patch($url, ['enabled' => false])->assertForbidden();
        $this->post(route('admin.procedures.store'), [])->assertForbidden();
    }
    $this->actingAs($staff)->patch($url, ['enabled' => 'invalid'])->assertSessionHasErrors('enabled');
    $this->patch(route('admin.procedures.visibility', 'invalid'), ['enabled' => false])->assertNotFound();
    $this->patch($url, ['enabled' => false])->assertRedirectToRoute('admin.procedures.index');
    $this->get(route('admin.procedures.index'))->assertInertia(fn (Assert $page) => $page->where('citizenModules.tracking', false));
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('directory.tracking', false));
    foreach (['intake', 'complaints'] as $prefix) {
        $this->get(route($prefix.'.public.track'))->assertNotFound();
        $this->post(route($prefix.'.public.track.submit'))->assertNotFound();
    }
    $this->get(route('intake.public.index'))->assertOk();
});

test('module switches hide services independently without changing the catalog', function () {
    $this->seed(ComplaintModuleSeeder::class);
    $type = IntakeRequestType::factory()->create();
    $this->actingAs(User::factory()->admin()->create());
    foreach (['intake', 'lighting'] as $key) {
        $this->patch(route('admin.procedures.visibility', $key), ['enabled' => false])->assertSessionHasNoErrors();
    }
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('directory.lighting', false)->where('directory.intake', false)->has('directory.requests', 0));
    $this->get(route('intake.public.index'))->assertNotFound();
    foreach (['intake' => $type->slug, 'complaints' => 'alumbrado-publico'] as $prefix => $slug) {
        $this->get(route($prefix.'.public.create', $slug))->assertNotFound();
        $this->post(route($prefix.'.public.store', $slug))->assertNotFound();
        $this->get(route($prefix.'.public.track'))->assertOk();
    }
    $this->patch(route('admin.procedures.visibility', 'intake'), ['enabled' => true]);
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('directory.lighting', false)->where('directory.requests.0.name', $type->name));
    $this->get(route('intake.public.create', $type->slug))->assertOk();
});

test('staff can create, edit and publish a standalone procedure with requirements and fields', function () {
    $data = ['name' => 'Permiso vecinal', 'description' => 'Solicitá permiso', 'requirements' => ['DNI'], 'cost_information' => 'Gratuito', 'category_id' => null, 'status' => 'paused', 'fields' => [['name' => 'ubicacion', 'label' => 'Lugar', 'type' => 'text', 'required' => true]]];
    $this->actingAs(User::factory()->admin()->create())->post(route('admin.procedures.store'), $data)->assertSessionHasNoErrors()->assertRedirectToRoute('admin.procedures.index');
    $type = IntakeRequestType::sole();
    $url = route('intake.public.create', $type->slug);
    $this->get($url)->assertNotFound();
    $entry = $this->get(route('admin.procedures.index'))->inertiaProps('intake.0');
    $edit = route('admin.procedures.intake-types.update', $type);
    unset($data['category_id']);
    $changes = [...$data, 'revision' => $entry['revision'], 'details_revision' => $entry['details_revision'], 'name' => 'Permiso municipal'];
    $this->patch($edit, $changes)->assertSessionHasNoErrors();
    $this->patch($edit, $changes)->assertSessionHasErrors('revision');
    $entry = $this->get(route('admin.procedures.index'))->inertiaProps('intake.0');
    $this->patch($edit, [...$changes, 'details_revision' => $entry['details_revision'], 'status' => 'published'])->assertSessionHasNoErrors();
    $this->get($url)->assertInertia(fn (Assert $page) => $page->where('type.name', 'Permiso municipal')->where('type.requirements.0', 'DNI')->where('type.schema.0.label', 'Lugar'));
    $this->post(route('intake.public.store', $type->slug), [])->assertSessionHasErrors('fields.ubicacion');
});

test('a category can receive new procedures without replacing standalone forms', function () {
    $category = IntakeRequestType::factory()->create();
    $url = route('admin.procedures.store');
    $data = ['name' => 'Turno de prueba', 'description' => 'Solicitar turno', 'status' => 'published', 'category_id' => $category->id, 'fields' => []];
    $this->actingAs(User::factory()->admin()->create())->post($url, $data)->assertSessionHasErrors('category_id');
    IntakeRequestSubtype::factory()->for($category, 'type')->create();
    $this->post($url, $data)->assertSessionHasNoErrors();
    $child = $category->publishedSubtypes()->where('name', $data['name'])->sole();
    $this->get(route('intake.public.create', ['type' => $category->slug, 'subtipo' => $child->id]))->assertInertia(fn (Assert $page) => $page->where('initialSubtypeId', $child->id));
});

test('home and account sections default to visible and can be toggled independently', function () {
    $this->actingAs(User::factory()->admin()->create());
    $settings = array_fill_keys(['home_search', 'home_tracking', 'account_search', 'account_start', 'account_tracking'], true);

    foreach (['admin.procedures.index', 'home', 'citizen.portal'] as $route) {
        $this->get(route($route))->assertInertia(fn (Assert $page) => $page->where('citizenModules', fn ($values) => collect($values)->only(array_keys($settings))->all() == $settings));
    }
    foreach ($settings as $key => $value) {
        $url = route('admin.procedures.visibility', $key);
        $this->patch($url, ['enabled' => false])->assertRedirectToRoute('admin.procedures.index');
        $settings[$key] = false;
        foreach (['home', 'citizen.portal'] as $route) {
            $this->get(route($route))->assertInertia(fn (Assert $page) => $page
                ->where('citizenModules', fn ($values) => collect($values)->only(array_keys($settings))->all() == $settings)
                ->where('directory.tracking', true)->where('directory.intake', true));
        }
        $this->patch($url, ['enabled' => true])->assertRedirectToRoute('admin.procedures.index');
        $this->get(route('admin.procedures.index'))->assertInertia(fn (Assert $page) => $page->where('citizenModules.'.$key, true));
        $settings[$key] = true;
    }
    $this->get(route('intake.public.track'))->assertOk();
});
