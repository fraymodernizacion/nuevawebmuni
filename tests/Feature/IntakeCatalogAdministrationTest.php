<?php

use App\Models\IntakeRequest;
use App\Models\IntakeRequestSubtype;
use App\Models\IntakeRequestType;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config(['mail.intake.enabled' => false]);
});

test('an administrator can publish, review and pause Mesa de Entrada entries in the portal catalog', function () {
    $type = IntakeRequestType::factory()->create(['active' => true]);
    $subtype = IntakeRequestSubtype::factory()->for($type, 'type')->create();
    $existing = IntakeRequest::factory()->create([
        'intake_request_type_id' => $type->id,
        'intake_request_subtype_id' => $subtype->id,
    ]);
    $typeRevision = hash('sha256', json_encode([true, 'published', $type->schema], JSON_THROW_ON_ERROR));
    $revision = fn () => hash('sha256', json_encode([$subtype->active, $subtype->publication_status, $subtype->schema], JSON_THROW_ON_ERROR));
    $url = route('admin.procedures.intake-subtypes.update', $subtype);
    $publicForm = route('intake.public.create', ['type' => $type->slug, 'subtipo' => $subtype->id]);
    $applicant = ['applicant_name' => 'Vecina de prueba', 'applicant_dni' => '99123456', 'applicant_phone' => '3834555555'];

    $this->actingAs(User::factory()->create(['role' => 'citizen']))->patch($url, [])->assertForbidden();
    $this->actingAs(User::factory()->admin()->create())->get(route('admin.procedures.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('procedures', 2)
            ->where('intake.0.subtypes.0.name', $subtype->name)
            ->where('intake.0.subtypes.0.revision', $revision()));

    $field = ['name' => 'sede', 'label' => 'Elegí la sede', 'type' => 'select', 'required' => true];
    $this->patch($url, ['revision' => $revision(), 'status' => 'draft', 'fields' => [$field]])
        ->assertSessionHasErrors('fields.0.options');

    $fields = [[...$field, 'options' => ['Evita', 'Club de Campo']]];
    $initialRevision = $revision();
    $this->patch($url, ['revision' => $initialRevision, 'status' => 'draft', 'fields' => $fields])
        ->assertRedirectToRoute('admin.procedures.index')->assertSessionHasNoErrors();
    $subtype->refresh();
    expect($subtype->publication_status)->toBe('draft');
    $this->get(route('intake.public.index'))->assertInertia(fn (Assert $page) => $page->has('types', 0));
    $this->get($publicForm)->assertNotFound();
    $this->get(route('intake.public.create', $type->slug))->assertNotFound();
    $this->post(route('intake.public.store', $type->slug), $applicant)->assertSessionHasErrors('intake_request_subtype_id');

    $this->patch($url, ['revision' => $initialRevision, 'status' => 'published', 'fields' => $fields])
        ->assertSessionHasErrors('revision');
    $this->patch($url, ['revision' => $revision(), 'status' => 'published', 'fields' => $fields])
        ->assertSessionHasNoErrors();
    $this->get($publicForm)->assertInertia(fn (Assert $page) => $page
        ->where('type.subtypes.0.schema.0.label', 'Elegí la sede')
        ->where('type.subtypes.0.schema.0.options', ['Evita', 'Club de Campo']));
    $this->post(route('intake.public.store', $type->slug), [
        ...$applicant, 'intake_request_subtype_id' => $subtype->id, 'fields' => ['sede' => 'Opción inválida'],
    ])->assertSessionHasErrors('fields.sede');

    $this->patch(route('admin.procedures.intake-types.update', $type), [
        'revision' => $typeRevision, 'status' => 'paused', 'fields' => $type->schema ?? [],
    ])->assertSessionHasNoErrors();
    $this->get($publicForm)->assertNotFound();
    expect($subtype->fresh()->publication_status)->toBe('published');
    $this->assertModelExists($existing);
});

test('a paused subtype is hidden while its published siblings still accept requests', function () {
    $type = IntakeRequestType::factory()->create(['active' => true]);
    $paused = IntakeRequestSubtype::factory()->for($type, 'type')->create(['active' => false, 'publication_status' => 'paused']);
    $published = IntakeRequestSubtype::factory()->for($type, 'type')->create();

    $this->get(route('intake.public.create', ['type' => $type->slug, 'subtipo' => $paused->id]))->assertNotFound();
    $this->get(route('intake.public.create', ['type' => $type->slug, 'subtipo' => $published->id]))
        ->assertInertia(fn (Assert $page) => $page->has('type.subtypes', 1)->where('initialSubtypeId', $published->id));
});
