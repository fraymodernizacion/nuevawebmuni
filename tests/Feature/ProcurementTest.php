<?php

use App\Models\Procurement;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('the municipal tender retains its terms and stops showing as open at the local opening time', function () {
    $this->travelTo(now('America/Argentina/Buenos_Aires')->setDate(2026, 8, 18)->setTime(9, 59));
    $this->get(route('procurements.index'))->assertInertia(fn ($page) => $page->component('procurements')->has('items', 1)->where('items.0.number', '02/2026')->where('items.0.display_status', 'Recepción de ofertas')->where('items.0.links.terms', '/assets/contrataciones/pliego-licitacion-publica-02-2026-kiosco-cantina-parque-botanico.pdf'));
    $this->travel(1)->minute();
    $this->get(route('procurements.index'))->assertInertia(fn ($page) => $page->where('items.0.display_status', 'Fecha de apertura pasada')->where('items.0.result', null));
});

test('bulletin editors, inactive accounts and citizens cannot edit procurement records', function (string $role, bool $active, bool $permission) {
    $user = User::factory()->create(['role' => $role, 'active' => $active, 'module_permissions' => ['bulletins_management' => true, 'procurements_management' => $permission]]);
    $this->actingAs($user)->get(route('admin.procurements.index'))->assertForbidden();
    $this->post(route('admin.procurements.store'))->assertForbidden();
    $this->patch(route('admin.procurements.update', 1))->assertForbidden();
})->with([['staff', true, false], ['citizen', true, true], ['staff', false, true]]);

test('a procurement editor can publish and withdraw a draft and independently replace documents', function () {
    Storage::fake('local');
    $admin = User::factory()->create(['role' => 'staff', 'module_permissions' => ['procurements_management' => true]]);
    $reader = User::factory()->create();
    $data = ['kind' => 'Concurso de precios', 'number' => '03/2026', 'issued_on' => '2026-01-02', 'opening' => '2026-01-10T15:00', 'subject' => 'Ejemplo', 'status' => 'En evaluación', 'published' => false];
    $pdf = fn () => UploadedFile::fake()->create('pliego.pdf', 20, 'application/pdf');
    $this->actingAs($admin)->get(route('admin.procurements.index'))->assertOk();
    $this->post(route('admin.procurements.store'), [...$data, 'uploads' => ['terms' => $pdf(), 'report' => $pdf()]])->assertSessionHasNoErrors();
    $item = Procurement::where('number', $data['number'])->sole();
    $files = $item->documents;
    Storage::disk('local')->assertExists(array_values($files));
    $link = route('procurements.document', [$item, 'terms']);
    $this->get($link)->assertOk();
    $this->actingAs($reader)->get($link)->assertNotFound();
    $this->get(route('procurements.index'))->assertInertia(fn ($page) => $page->has('items', 1));
    $this->actingAs($admin)->post(route('admin.procurements.update', $item), [...$data, '_method' => 'patch', 'published' => '1', 'uploads' => ['terms' => $pdf()]])->assertSessionHasNoErrors();
    expect($item->refresh()->documents['report'])->toBe($files['report']);
    Storage::disk('local')->assertMissing($files['terms']);
    $this->actingAs($reader)->get($link)->assertOk();
    $this->get(route('procurements.index'))->assertInertia(fn ($page) => $page->has('items', 2)->missing('items.1.documents')->has('items.1.links.report'));
    $this->actingAs($admin)->patch(route('admin.procurements.update', $item), [...$data, 'remove' => ['report']])->assertSessionHasNoErrors();
    Storage::disk('local')->assertMissing($files['report']);
    $this->actingAs($reader)->get($link)->assertNotFound();
});

test('invalid dates, duplicate numbers and non PDF attachments are rejected', function () {
    $data = Procurement::factory()->make(['number' => '02/2026', 'issued_on' => '2099-01-02', 'published' => true, 'opening' => '2099-01-01T12:00'])->toArray();
    $this->actingAs(User::factory()->superAdmin()->create())->post(route('admin.procurements.store'), [...$data, 'uploads' => ['terms' => UploadedFile::fake()->create('test.txt', 12, 'text/plain')]])->assertSessionHasErrors(['number', 'opening', 'issued_on', 'uploads.terms']);
    $this->post(route('admin.procurements.store'), [...$data, 'uploads' => ['extra' => UploadedFile::fake()->create('test.pdf',12,'application/pdf')]])->assertSessionHasErrors('uploads');
});
