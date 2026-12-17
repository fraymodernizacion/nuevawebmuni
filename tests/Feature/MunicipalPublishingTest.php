<?php

use App\Models\MunicipalArea;
use App\Models\OfficialBulletin;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('the public directory and the bulletin archive preserve the historical records', function () {
    $this->get(route('cabinet'))->assertInertia(fn ($page) => $page->component('cabinet')->has('areas', 11)->where('areas.0.name', 'Intendencia')->where('areas.0.featured', true)->where('areas.0.photo', '/assets/optimized/intendenta-benavidez.jpeg')->has('areas.0.people', 8));
    $this->get(route('boletin'))->assertInertia(fn ($page) => $page->component('boletin')->has('bulletins', 128)->where('bulletins.0.number', '08-2026')->where('bulletins.127.number', '01-2016'));
});

test('each publishing module is independently restricted to active staff', function (string $module, string $other) {
    $user = User::factory()->create(['role' => 'staff', 'module_permissions' => [$module.'_management' => true]]);
    $this->actingAs($user)->get(route('dashboard'))->assertRedirect(route("admin.$module.index"));
    $this->get(route("admin.$module.index"))->assertOk();
    $this->get(route("admin.$other.index"))->assertForbidden();
    $this->post(route("admin.$other.store"), [])->assertForbidden();
    $this->patch(route("admin.$other.update", 1), [])->assertForbidden();
    $user->update(['active' => false]);
    $this->get(route("admin.$module.index"))->assertForbidden();
})->with([['organization', 'bulletins'], ['bulletins', 'organization']]);

test('an editor can save a draft area, publish a photo and revise its staff', function () {
    Storage::fake('local');
    $payload = ['name' => 'Área de ejemplo', 'sort_order' => 1, 'published' => false, 'people' => [['name' => 'Persona de prueba', 'position' => 'Director', 'email' => null]]];
    $this->actingAs(User::factory()->superAdmin()->create())
        ->post(route('admin.organization.store'), [...$payload, 'image' => UploadedFile::fake()->create('foto.jpg', 20, 'image/jpeg')])->assertSessionHasNoErrors();
    $area = MunicipalArea::where('name', $payload['name'])->sole();
    Storage::disk('local')->assertExists($area->photo);
    $this->actingAs(User::factory()->create())->get(route('cabinet.photo', $area))->assertNotFound();
    $this->get(route('cabinet'))->assertInertia(fn ($page) => $page->has('areas', 11));
    $this->actingAs(User::factory()->superAdmin()->create())->patch(route('admin.organization.update', $area), [...$payload, 'people' => []])->assertSessionHasErrors('people');
    $payload['people'][0]['name'] = 'Nuevo titular';
    $this->patch(route('admin.organization.update', $area), [...$payload, 'published' => true])->assertSessionHasNoErrors();
    $this->get(route('cabinet'))->assertInertia(fn ($page) => $page->has('areas', 12)->where('areas.0.people.0.name', 'Nuevo titular'));
    $this->get(route('cabinet.photo', $area))->assertOk();
});

test('draft PDFs are private and a published edition can be replaced or withdrawn', function () {
    Storage::fake('local');
    $editor = User::factory()->create(['role' => 'staff', 'module_permissions' => ['bulletins_management' => true]]);
    $data = ['number' => '12-2026', 'issued_on' => '2026-12-01', 'published' => false];
    $this->actingAs($editor)->post(route('admin.bulletins.store'), [...$data, 'pdf' => UploadedFile::fake()->create('archivo.txt', 10, 'text/plain')])->assertSessionHasErrors('pdf');
    $this->post(route('admin.bulletins.store'), [...$data, 'pdf' => UploadedFile::fake()->create('edicion.pdf', 10, 'application/pdf')])->assertSessionHasNoErrors();
    $issue = OfficialBulletin::where('number', $data['number'])->sole();
    $old = $issue->path;
    $this->actingAs(User::factory()->create())->get(route('bulletin.document', $issue))->assertNotFound();
    $this->get(route('boletin'))->assertInertia(fn ($page) => $page->has('bulletins', 128));
    $this->actingAs($editor)->post(route('admin.bulletins.update', $issue), [...$data, '_method' => 'patch', 'published' => '1', 'pdf' => UploadedFile::fake()->create('nuevo.pdf', 10, 'application/pdf')])->assertSessionHasNoErrors();
    Storage::disk('local')->assertMissing($old);
    Storage::disk('local')->assertExists($issue->refresh()->path);
    $this->get(route('boletin'))->assertInertia(fn ($page) => $page->has('bulletins', 129)->where('bulletins.0.number', '12-2026'));
    $this->actingAs(User::factory()->create())->get(route('bulletin.document', $issue))->assertOk();
    $this->actingAs($editor)->patch(route('admin.bulletins.update', $issue), $data)->assertSessionHasNoErrors();
    $this->actingAs(User::factory()->create())->get(route('bulletin.document', $issue))->assertNotFound();
});

test('new bulletins use the local month at the year boundary and keep historical dates', function () {
    $this->travelTo(now('UTC')->setDate(2027, 1, 1)->setTime(1, 30));
    $this->actingAs(User::factory()->create(['role' => 'staff', 'module_permissions' => ['bulletins_management' => true]]))
        ->get(route('admin.bulletins.index'))->assertOk()
        ->assertInertia(fn ($page) => $page->where('currentPeriod', '2026-12')
            ->where('bulletins.0.issued_on', '2026-08-01'));

    $this->travel(2)->hours();
    $this->get(route('admin.bulletins.index'))->assertOk()
        ->assertInertia(fn ($page) => $page->where('currentPeriod', '2027-01'));
});
