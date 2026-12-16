<?php

use App\Models\Complaint;
use App\Models\ComplaintCategory;
use App\Models\ComplaintType;
use App\Models\Locality;
use Database\Seeders\ComplaintModuleSeeder;
use Database\Seeders\IntakeCatalogSeeder;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('home and portal share only publicly available services', function () {
    $this->withoutVite();
    config(['mi-catamarca.client_id' => null]);
    $this->seed([ComplaintModuleSeeder::class, IntakeCatalogSeeder::class]);
    DB::table('portal_procedures')->where('key', 'talleres')->update(['status' => 'draft']);
    DB::table('portal_procedures')->where('key', 'colonias')->update(['status' => 'paused']);
    $home = $this->get(route('home'))->assertOk();
    $home->assertInertia(fn (Assert $page) => $page->component('home')->where('directory.lighting', true)->has('directory.requests.0.name')->missing('directory.requests.0.id'));
    $programs = $home->inertiaProps('procedures');
    expect(collect($programs)->pluck('key'))->not->toContain('talleres');
    expect(collect($programs)->firstWhere('key', 'colonias')['open'])->toBeFalse();
    $portal = $this->get(route('citizen.portal'))->assertOk();
    expect($portal->inertiaProps('directory'))->toBe($home->inertiaProps('directory'))
        ->and($portal->inertiaProps('procedures'))->toBe($programs);
    ComplaintCategory::query()->where('slug', 'alumbrado-publico')->update(['active' => false]);
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('directory.lighting', false));
});

test('a resident can report lighting by locality without GPS', function () {
    $this->seed(ComplaintModuleSeeder::class);
    $locality = Locality::where('name', 'San José')->firstOrFail();
    $this->post(route('complaints.public.store', ['category' => 'alumbrado-publico']), [
        'full_name' => 'Prueba Local',
        'dni' => '30123456',
        'phone' => '3834000000',
        'complaint_type_id' => ComplaintType::where('name', 'Luminaria apagada')->firstOrFail()->id,
        'location_reference' => 'Frente a la plaza',
        'locality_id' => $locality->id,
    ])->assertSessionHasNoErrors()->assertRedirect();
    $complaint = Complaint::firstOrFail();
    expect($complaint->locality_id)->toBe($locality->id)
        ->and($complaint->latitude)->toBeNull()
        ->and($complaint->longitude)->toBeNull();
});
