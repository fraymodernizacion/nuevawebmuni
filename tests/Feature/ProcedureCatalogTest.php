<?php

use App\Models\Enrollment;
use App\Models\User;
use App\Services\ProcedureCatalog;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
});

function procedureSettings(array $overrides = []): array
{
    return [
        'status' => 'published',
        'featured' => true,
        'position' => 10,
        'revision' => 1,
        'fields' => [],
        'publish_fields' => false,
        ...$overrides,
    ];
}

test('the catalog starts with three procedures featured and hides drafts', function () {
    $this->get(route('citizen.portal'))->assertInertia(fn (Assert $page) => $page
        ->has('procedures', 3)
        ->where('procedures.0.key', 'colonias')
        ->where('procedures.0.featured', true)
        ->where('procedures.1.key', 'escuela')
        ->where('procedures.1.label', 'PRE INSCRIPCIÓN 2027 · Escuela Municipal N.º 1 “Fray Mamerto Esquiú”')
        ->where('procedures.1.featured', true)->where('procedures.2.key', 'talleres')->where('procedures.2.opensOn', null)->where('procedures.2.open', false));

    $admin = User::factory()->create(['role' => 'admin', 'active' => true]);
    $this->actingAs($admin)->patch(route('admin.procedures.update', 'escuela'), procedureSettings(['status' => 'draft']))
        ->assertRedirectToRoute('admin.procedures.index');

    $this->get(route('citizen.portal'))->assertInertia(fn (Assert $page) => $page->has('procedures', 2));
});

test('managing the catalog requires an active municipal administrator', function () {
    $citizen = User::factory()->create(['role' => 'citizen']);
    $this->actingAs($citizen)->get(route('admin.procedures.index'))->assertForbidden();
    $this->patch(route('admin.procedures.update', 'colonias'), procedureSettings())->assertForbidden();
});

test('saving a draft leaves the public form intact until publication and rejects old revisions', function () {
    $admin = User::factory()->create(['role' => 'admin', 'active' => true]);
    $field = ['id' => (string) Str::uuid(), 'label' => 'Observación', 'kind' => 'textarea', 'required' => true];
    $route = route('admin.procedures.update', 'colonias');

    $this->actingAs($admin)->get(route('admin.procedures.index'))
        ->assertInertia(fn (Assert $page) => $page->component('admin/procedures')->has('procedures', 3));
    $this->patch($route, procedureSettings(['fields' => [$field]]))->assertSessionHasNoErrors();
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->has('procedureForm.fields', 0));

    $this->patch($route, procedureSettings(['publish_fields' => true]))->assertSessionHasErrors('revision');
    $this->patch($route, procedureSettings(['revision' => 2, 'fields' => [$field], 'publish_fields' => true]))
        ->assertSessionHasNoErrors();

    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('procedureForm.version', 2)
        ->where('procedureForm.fields.0.label', 'Observación'));
});

test('school enrollment stores the published fields and answers with the request', function () {
    Storage::fake('local');
    $this->travelTo(now()->parse('2026-12-15 12:00:00'));
    $id = (string) Str::uuid();
    $catalog = app(ProcedureCatalog::class);
    $catalog->update('escuela', procedureSettings([
        'publish_fields' => true,
        'fields' => [['id' => $id, 'label' => 'Observación', 'kind' => 'text', 'required' => true]],
    ]));

    $tutor = User::factory()->create(['dni' => '99123450', 'role' => 'citizen']);
    $this->actingAs($tutor)->withSession(['citizen_identity' => ['user_id' => $tutor->id, 'dni' => $tutor->dni]]);
    $entry = Enrollment::factory()->create(['guardian_dni' => $tutor->dni]);
    $data = ['contact_reviewed' => '1', 'contact' => ['student' => ['birth_date' => '2014-05-01'], 'guardian' => ['phone' => '3834000001']]];
    $route = route('education.enrollment.submit', $entry);

    $this->post($route, [...$data, 'debt' => UploadedFile::fake()->create('constancia.pdf', 50, 'application/pdf'), 'procedureFormVersion' => 1])
        ->assertSessionHasErrors('procedureFormVersion');
    $this->post($route, [...$data, 'debt' => UploadedFile::fake()->create('constancia.pdf', 50, 'application/pdf'), 'procedureFormVersion' => 2])
        ->assertSessionHasErrors('answers.'.$id);
    $this->post($route, [...$data, 'debt' => UploadedFile::fake()->create('constancia.pdf', 50, 'application/pdf'), 'procedureFormVersion' => 2, 'answers' => [$id => 'Respuesta de prueba']])
        ->assertSessionHasNoErrors();

    $catalog->update('escuela', procedureSettings(['revision' => 2, 'status' => 'paused', 'publish_fields' => true]));
    $entry->refresh();
    expect($entry->portal_form['version'])->toBe(2)
        ->and($entry->portal_form['fields'][0]['label'])->toBe('Observación')
        ->and($entry->portal_form['answers'][$id])->toBe('Respuesta de prueba');

    $this->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page
        ->where('preOpen', false)->has('enrollments', 1));
    $this->post($route, [...$data, 'debt' => UploadedFile::fake()->create('constancia.pdf', 50, 'application/pdf')])
        ->assertForbidden();
});
