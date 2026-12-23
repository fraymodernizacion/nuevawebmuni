<?php

use App\Models\ColonyRegistration;
use App\Models\User;
use App\Models\Workshop;
use App\Models\WorkshopProfile;
use App\Models\WorkshopRegistration;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    $this->withoutVite();
    $this->citizen = User::factory()->create(['role' => 'citizen', 'dni' => '32123456']);
    $this->staff = User::factory()->create(['module_permissions' => ['workshops_management' => true]]);
    $this->workshop = Workshop::factory()->create(['capacity' => 2]);
    $this->payload = [
        'name' => 'Ana Ejemplo', 'dni' => '32123456', 'birth' => '1990-10-12', 'address' => 'La Tercena', 'phone' => '3834567890',
        'emergency' => 'Carlos', 'emergency_phone' => '3834567891', 'emergency_relationship' => 'Hermano',
        'medical' => 'Alergia de prueba', 'image_consent' => '0', 'declaration' => '1',
    ];
    $this->url = route('workshops.store', $this->workshop);
});

function workshopSession(User $user): array
{
    return ['citizen_identity' => ['user_id' => $user->id, 'dni' => $user->dni]];
}

it('requires a verified identity and restricts the roster to workshop managers', function () {
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('identity', null)->has('workshops', 1)->has('credentials', 0));
    $this->post($this->url, $this->payload)->assertForbidden();
    $this->actingAs($this->citizen)->post($this->url, $this->payload)->assertForbidden();
    $this->get(route('admin.workshops.index'))->assertForbidden();
    $this->actingAs($this->staff)->get(route('admin.workshops.index'))->assertInertia(fn (Assert $page) => $page->where('selected', null));
});

it('keeps health data encrypted and credentials private while allowing different workshops', function () {
    $this->actingAs($this->citizen, 'citizen')->withSession(workshopSession($this->citizen));
    $this->post($this->url, $this->payload)->assertRedirectToRoute('workshops.index');
    $record = WorkshopRegistration::sole();
    expect($record->getRawOriginal('data'))->not->toContain('Alergia')->and($record->data['medical'])->toBe('Alergia de prueba');
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('credentials', 1)->has('credentials.0.qr')->missing('credentials.0.data'));
    $this->post($this->url, $this->payload)->assertSessionHasErrors('dni');
    $this->post(route('workshops.store', Workshop::factory()->create()), $this->payload)->assertSessionHasNoErrors();
    $other = User::factory()->create(['role' => 'citizen', 'dni' => '24123456']);
    $this->actingAs($other, 'citizen')->withSession(workshopSession($other))->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('credentials', 0));
});

it('validates age, guardianship, declaration and available seats on the server', function () {
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    $this->workshop->update(['min_age' => 6, 'max_age' => 12, 'capacity' => 1]);
    $this->post($this->url, $this->payload)->assertSessionHasErrors('birth');
    $minor = [...$this->payload, 'birth' => now()->subYears(9)->toDateString(), 'dni' => '56123456'];
    $this->post($this->url, $minor)->assertSessionHasErrors('relationship');
    $minor['relationship'] = 'Madre';
    $this->post($this->url, [...$minor, 'declaration' => '0'])->assertSessionHasErrors('declaration');
    $this->post($this->url, $minor)->assertSessionHasNoErrors();
    $this->post($this->url, [...$minor, 'dni' => '57123456'])->assertSessionHasErrors('workshop');
    expect(Workshop::hasVacancies())->toBeFalse();
});

it('respects publication and versioned questions', function () {
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    $procedure = DB::table('portal_procedures')->where('key', 'talleres');
    $procedure->update(['status' => 'paused']);
    $this->post($this->url, $this->payload)->assertForbidden();
    $procedure->update(['status' => 'published', 'published_fields' => json_encode([['id' => 'extra', 'kind' => 'text', 'required' => true, 'label' => 'Extra']])]);
    $this->post($this->url, $this->payload)->assertSessionHasErrors('procedureFormVersion');
    $this->post($this->url, [...$this->payload, 'procedureFormVersion' => 1])->assertSessionHasErrors('answers.extra');
    $this->post($this->url, [...$this->payload, 'procedureFormVersion' => 1, 'answers' => ['extra' => 'Sí']])->assertSessionHasNoErrors();
    expect(WorkshopRegistration::sole()->data['submission']['answers']['extra'])->toBe('Sí');
});

it('manages workshops, prevents overbooking and records only one attendance per day', function () {
    $this->actingAs($this->staff);
    $input = ['name' => 'Guitarra', 'venue' => 'Centro', 'schedule' => 'Jueves', 'min_age' => 8, 'open' => '1', 'capacity' => 3];
    $this->post(route('admin.workshops.store'), $input)->assertSessionHasNoErrors();
    $workshop = Workshop::where('name', 'Guitarra')->sole();
    $record = WorkshopRegistration::factory()->for($workshop)->create();
    WorkshopRegistration::factory()->for($workshop)->create();
    $this->patch(route('admin.workshops.update', $workshop), [...$input, 'capacity' => 1])->assertSessionHasErrors('capacity');
    $this->get(route('admin.workshops.index', $workshop))->assertInertia(fn (Assert $page) => $page->has('records.data', 2));
    $attendance = route('admin.workshops.attendance', $workshop);
    $this->post(route('admin.workshops.attendance', $this->workshop), ['reference' => $record->reference])->assertSessionHasErrors('reference');
    $this->post($attendance, ['reference' => $record->reference])->assertSessionHasNoErrors();
    $this->post($attendance, ['id' => $record->id])->assertSessionHasNoErrors();
    $this->assertDatabaseCount('workshop_attendances', 1);
    $this->patch(route('admin.workshops.cancel', $record))->assertSessionHasNoErrors();
    $this->post($attendance, ['reference' => $record->reference])->assertSessionHasErrors('reference');
    $this->patch(route('admin.workshops.update', $workshop), [...$input, 'capacity' => 1])->assertSessionHasNoErrors();
    expect($workshop->registrations()->count())->toBe(1);
});

it('returns an existing citizen session to workshops and respects closures', function () {
    config(['mi-catamarca.client_id' => 'test', 'mi-catamarca.client_secret' => 'test', 'mi-catamarca.redirect' => 'https://auth.example.test/callback', 'mi-catamarca.base_url' => 'https://identity.example.test/openid', 'mi-catamarca.portal_url' => null]);
    $this->actingAs($this->citizen, 'citizen')->withSession(workshopSession($this->citizen))
        ->get('https://auth.example.test/tramites/ingresar?tramite=talleres')->assertRedirect('https://auth.example.test/talleres');
    $this->get('https://auth.example.test/tramites')->assertInertia(fn (Assert $page) => $page->where('procedures.2.open', true));
    $this->workshop->update(['open' => false]);
    $this->post($this->url, $this->payload)->assertSessionHasErrors('workshop');
    DB::table('portal_procedures')->where('key', 'talleres')->update(['status' => 'draft']);
    $this->get(route('workshops.index'))->assertNotFound();
});

it('confirms an existing colony profile once and atomically enrolls a child in eligible workshops', function () {
    $birth = now()->subYears(9)->toDateString();
    $child = '57123456';
    $record = ColonyRegistration::factory()->create([
        'guardian_key' => WorkshopRegistration::participantKey($this->citizen->dni),
        'child_key' => WorkshopRegistration::participantKey($child),
        'data' => ['child' => ['childDni' => $child, 'childName' => 'Sol', 'childDob' => $birth, 'isAllergic' => true, 'allergyDetails' => 'Prueba'], 'family' => ['guardianPhone' => '3834567890']],
    ]);
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('profiles', 0));
    $this->actingAs($this->citizen, 'citizen')->withSession(workshopSession($this->citizen));
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('profiles.0.dni', $child)->where('profiles.0.medical', 'Alergias · Prueba'));
    $profile = [...$this->payload, 'name' => 'Sol', 'dni' => $child, 'birth' => $birth, 'relationship' => 'Madre'];
    $this->post(route('workshops.review'), [...$profile, 'birth' => now()->subYears(12)->toDateString()])->assertSessionHasErrors('birth');
    $this->post(route('workshops.review'), $profile)->assertSessionHasNoErrors();
    $token = session('workshops.review.token');
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('selection.age', 9)->where('selection.token', $token)->where('profiles.0.medical', $profile['medical']));
    $other = Workshop::factory()->create(['min_age' => 10]);
    $data = ['image_notice' => 'workshops-v1', 'token' => $token, 'workshops' => [$this->workshop->id, $other->id]];
    $this->post(route('workshops.enroll'), $data)->assertSessionHasErrors('birth');
    expect(WorkshopRegistration::count())->toBe(0);
    $other->update(['min_age' => 9, 'max_age' => 9, 'forced_full' => true]);
    $this->post(route('workshops.enroll'), $data)->assertSessionHasErrors('workshop');
    $other->update(['forced_full' => false]);
    $this->post(route('workshops.enroll'), $data)->assertSessionHasNoErrors()->assertSessionHas('workshops.registered', 2);
    expect(WorkshopRegistration::count())->toBe(2);
    $this->post(route('workshops.enroll'), $data)->assertSessionHasErrors('token');
});

it('shows only owned imported records and protects saved birth dates and account boundaries', function () {
    $key = WorkshopRegistration::participantKey($this->citizen->dni);
    $profile = WorkshopProfile::factory()->create(['owner_key' => $key, 'participant_key' => $key, 'data' => $this->payload]);
    $record = WorkshopRegistration::factory()->create(['user_id' => null, 'legacy_key' => hash('sha256', 'legacy'), 'season' => 2026, 'participant_key' => $key]);
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('profiles', 1)->has('credentials', 0)->missing('profiles.0.declaration'));
    $this->post(route('workshops.review'), [...$this->payload, 'birth' => '1989-01-01'])->assertSessionHasErrors('birth');
    $this->post(route('workshops.review'), $this->payload)->assertSessionHasNoErrors();
    $token = session('workshops.review.token');
    $other = User::factory()->create(['dni' => '35123456', 'role' => 'citizen']);
    $this->actingAs($other)->withSession(workshopSession($other))->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('profiles', 0)->has('credentials', 0)->where('selection', null));
    $this->post(route('workshops.enroll'), ['image_notice' => 'workshops-v1', 'token' => $token, 'workshops' => [$this->workshop->id]])->assertSessionHasErrors('token');
});

it('edits an overbooked imported workshop without changing its historical capacity and can mark it full', function () {
    $this->actingAs($this->staff);
    $this->workshop->update(['capacity' => 1]);
    WorkshopRegistration::factory()->count(2)->for($this->workshop)->create();
    $changes = ['name' => 'Natación', 'venue' => 'Polideportivo', 'schedule' => 'Viernes 18 h', 'min_age' => '9', 'max_age' => '12', 'capacity' => '1', 'open' => '1', 'forced_full' => '1'];
    $this->patch(route('admin.workshops.update', $this->workshop), $changes)->assertSessionHasNoErrors();
    expect($this->workshop->fresh()->forced_full)->toBeTrue()->and($this->workshop->fresh()->name)->toBe('Natación');
    $this->patch(route('admin.workshops.update', $this->workshop), [...$changes, 'max_age' => 8])->assertSessionHasErrors('max_age');
});

it('lets managers create, replace and remove a workshop cover while keeping its icon', function () {
    $this->actingAs($this->staff);
    $fields = ['name' => 'Dibujo', 'venue' => 'Centro', 'schedule' => 'Viernes', 'min_age' => 6, 'open' => '1', 'icon' => 'Pencil'];
    $photo = UploadedFile::fake()->image('foto.jpg', 300, 150);
    $this->post(route('admin.workshops.store'), [...$fields, 'cover' => $photo])->assertSessionHasNoErrors();
    $workshop = Workshop::where('name', 'Dibujo')->sole();
    expect($workshop->icon)->toBe('Pencil');
    $url = route('workshops.cover', [$workshop, $workshop->cover_hash]);
    $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg')->assertContent($photo->get());
    $edit = route('admin.workshops.update', $workshop);
    $this->patch($edit, [...$fields, 'cover' => UploadedFile::fake()->createWithContent('foto.svg', '<svg/>'), 'icon' => 'Unknown'])->assertSessionHasErrors(['cover', 'icon']);
    $this->post($edit.'?_method=PATCH', [...$fields, 'cover' => UploadedFile::fake()->image('otra.png')])->assertSessionHasNoErrors();
    $this->get($url)->assertNotFound();
    $this->get(route('workshops.cover', [$workshop, $workshop->fresh()->cover_hash]))->assertOk()->assertHeader('Content-Type', 'image/png');
    $this->patch($edit, [...$fields, 'remove_cover' => '1'])->assertSessionHasNoErrors();
    expect($workshop->fresh()->cover_hash)->toBeNull()->and($workshop->fresh()->icon)->toBe('Pencil');
    $this->assertDatabaseMissing('workshop_covers', ['workshop_id' => $workshop->id]);
});

it('keeps an unchanged encrypted profile eligible for the second step', function () {
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    foreach ([1, 2] as $attempt) {
        $this->post(route('workshops.review'), $this->payload)->assertSessionHasNoErrors();
        $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('selection.dni', $this->citizen->dni));
    }
});

it('reuses a saved workshop profile across enrollments only while opted in and current', function () {
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    $this->post(route('workshops.review'), $this->payload)->assertSessionHasNoErrors();
    $profile = WorkshopProfile::sole();
    $reuse = route('workshops.reuse', $profile->id);
    $this->post($reuse)->assertSessionHasErrors('profile');
    $this->post(route('workshops.review'), [...$this->payload, 'reuse_profile' => '1', 'procedureFormVersion' => 1])->assertSessionHasNoErrors();
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('profiles.0.saved.id', $profile->id)->missing('profiles.0.saved.images'));
    expect($profile->fresh()->data)->not->toHaveKey('image_consent');
    $first = session('workshops.review.token');
    $this->post(route('workshops.enroll'), ['token' => $first, 'workshops' => [$this->workshop->id]])->assertSessionHasErrors('image_notice');
    $this->assertDatabaseCount('workshop_registrations', 0);
    $this->post(route('workshops.enroll'), ['image_notice' => 'workshops-v1', 'token' => $first, 'workshops' => [$this->workshop->id]])->assertSessionHasNoErrors();
    $this->travel(2)->hours();
    $this->post($reuse, ['medical' => 'Ignorar', 'image_consent' => '1'])->assertSessionHasNoErrors();
    $token = session('workshops.review.token');
    expect($token)->not->toBe($first);
    $other = Workshop::factory()->create();
    $this->post(route('workshops.enroll'), ['image_notice' => 'workshops-v1', 'token' => $token, 'workshops' => [$other->id]])->assertSessionHasNoErrors();
    expect($other->registrations()->sole()->data['medical'])->toBe($this->payload['medical'])->and($other->registrations()->sole()->data['image_consent'])->toBeTrue();
    DB::table('portal_procedures')->where('key', 'talleres')->update(['form_version' => 2]);
    $this->post($reuse)->assertSessionHasErrors('profile');
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->missing('profiles.0.saved'));
});

it('restricts reusable child profiles to their guardian and supports disabling reuse', function () {
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    $child = [...$this->payload, 'dni' => '57123456', 'birth' => now()->subYears(9)->toDateString(), 'relationship' => 'Madre'];
    $this->post(route('workshops.review'), [...$child, 'reuse_profile' => '1'])->assertSessionHasNoErrors();
    $reuse = route('workshops.reuse', WorkshopProfile::sole()->id);
    $this->post($reuse)->assertSessionHasNoErrors();
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('selection.age', 9));
    $other = User::factory()->create(['dni' => '35123456', 'role' => 'citizen']);
    $this->actingAs($other)->withSession(workshopSession($other))->post($reuse)->assertNotFound();
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen))->post(route('workshops.review'), $child)->assertSessionHasNoErrors();
    $this->post($reuse)->assertSessionHasErrors('profile');
});

it('issues a stable personal QR across workshops, separate from children and valid only for active registrations', function () {
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    $this->post($this->url, $this->payload)->assertSessionHasNoErrors();
    $adult = WorkshopRegistration::sole();
    $index = route('workshops.index');
    $qr = $this->get($index)->assertOk()->inertiaProps('credentials.0.qr');
    $reference = DB::table('workshop_credentials')->sole()->reference;
    $writer = new Writer(new ImageRenderer(new RendererStyle(480), new SvgImageBackEnd));
    expect($qr)->toBe('data:image/svg+xml;base64,'.base64_encode($writer->writeString($reference)));
    $other = Workshop::factory()->create();
    $this->post(route('workshops.store', $other), $this->payload)->assertSessionHasNoErrors();
    $this->get($index)->assertInertia(fn (Assert $page) => $page->has('credentials', 1)->has('credentials.0.workshops', 2)->where('credentials.0.qr', $qr)->missing('credentials.0.participant'));
    $this->post($this->url, [...$this->payload, 'name' => 'Sol', 'dni' => '57123456', 'birth' => now()->subYears(9)->toDateString(), 'relationship' => 'Madre'])->assertSessionHasNoErrors();
    $page = $this->get($index)->assertInertia(fn (Assert $page) => $page->has('credentials', 2)->where('credentials.0.name', 'Sol')->where('credentials.1.qr', $qr));
    expect($page->inertiaProps('credentials.0.qr'))->not->toBe($qr);
    $child = DB::table('workshop_credentials')->where('reference', '!=', $reference)->sole()->reference;
    $this->actingAs($this->staff);
    $firstUrl = route('admin.workshops.attendance', $this->workshop);
    $secondUrl = route('admin.workshops.attendance', $other);
    $this->post($secondUrl, ['reference' => $child])->assertSessionHasErrors('reference');
    $this->post($secondUrl, ['reference' => $adult->reference])->assertSessionHasErrors('reference');
    $this->post($firstUrl, ['reference' => $reference])->assertSessionHas('workshopAttendance', $this->payload['name']);
    $this->post($firstUrl, ['reference' => $reference])->assertSessionHasNoErrors();
    $this->assertDatabaseCount('workshop_attendances', 1);
    $this->post($firstUrl, ['reference' => $child])->assertSessionHas('workshopAttendance', 'Sol');
    $this->post($secondUrl, ['reference' => $reference])->assertSessionHasNoErrors();
    $this->assertDatabaseCount('workshop_attendances', 3);
    $this->patch(route('admin.workshops.cancel', $adult))->assertSessionHasNoErrors();
    $this->post($firstUrl, ['reference' => $reference])->assertSessionHasErrors('reference');
    $this->post($secondUrl, ['reference' => $reference])->assertSessionHasNoErrors();
    $this->assertDatabaseCount('workshop_attendances', 3);
});

it('retains historical attendance and permits the same participant in the new season', function () {
    $historical = WorkshopRegistration::factory()->for($this->workshop)->create([
        'user_id' => $this->citizen->id, 'season' => 2026, 'participant_key' => WorkshopRegistration::participantKey($this->citizen->dni),
        'data' => ['name' => 'Ana Ejemplo', 'workshop_name' => 'Natación de verano'],
    ]);
    DB::table('workshop_attendances')->insert(['registration_id' => $historical->id, 'attended_on' => '2026-02-01']);
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen));
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('workshops.0.registrations_count', 0)->has('credentials', 0));
    $this->post($this->url, $this->payload)->assertSessionHasNoErrors();
    expect($this->workshop->registrations()->sole()->season)->toBe(2027);
    $this->get(route('citizen.portal'))->assertInertia(fn (Assert $page) => $page->has('workshopHistory', 2)->where('workshopHistory.0.year', 2027)->where('workshopHistory.1.workshop', 'Natación de verano'));
    $other = User::factory()->create(['role' => 'citizen', 'dni' => '39876543']);
    $this->actingAs($other, 'citizen')->withSession(workshopSession($other))->get(route('citizen.portal'))->assertInertia(fn (Assert $page) => $page->has('workshopHistory', 0));
    $this->actingAs($this->staff, 'web')->get(route('admin.workshops.index', ['workshop' => $this->workshop, 'season' => 2026]))->assertInertia(fn (Assert $page) => $page->where('season', 2026)->has('records.data', 1)->where('records.data.0.dates', ['2026-02-01']));
    $this->postJson(route('admin.workshops.participant'), ['dni' => '32.123.456'])->assertOk()->assertJsonCount(2, 'registrations')->assertJsonPath('registrations.1.season', 2026)->assertJsonMissingPath('registrations.0.data');
    $this->postJson(route('admin.workshops.participant'), ['dni' => '32.123.456'])->assertOk()
        ->assertJsonCount(2, 'registrations')->assertJsonPath('registrations.1.season', 2026)
        ->assertJsonMissingPath('registrations.0.data');
    $this->patch(route('admin.workshops.cancel', $historical))->assertNotFound();
    $this->post(route('admin.workshops.attendance', $this->workshop), ['id' => $historical->id])->assertSessionHasErrors('reference');
});

it('lets managers hide one workshop from the catalog and blocks registration while hidden', function () {
    $toggle = route('admin.workshops.visibility', $this->workshop);
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen))->patch($toggle, ['visible' => false])->assertForbidden();
    $this->actingAs($this->staff)->patch($toggle, ['visible' => false])->assertSessionHasNoErrors();
    expect($this->workshop->refresh()->visible)->toBeFalse()->and($this->workshop->open)->toBeTrue()->and(Workshop::hasVacancies())->toBeFalse();
    $this->actingAs($this->citizen)->withSession(workshopSession($this->citizen))->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('workshops', 0));
    $this->post($this->url, $this->payload)->assertSessionHasErrors('workshop');
    $this->actingAs($this->staff)->patch($toggle, ['visible' => true])->assertSessionHasNoErrors();
    expect($this->workshop->refresh()->visible)->toBeTrue();
});

it('saves catalog visibility separately from registration status in the editor', function () {
    $details = ['name' => 'Cerámica del centro', 'venue' => 'Centro cultural', 'schedule' => 'Martes a las 18 h', 'min_age' => 8, 'open' => '1', 'visible' => '0'];
    $this->actingAs($this->staff)->post(route('admin.workshops.store'), $details)->assertSessionHasNoErrors();
    $workshop = Workshop::where('name', $details['name'])->sole();
    expect($workshop->visible)->toBeFalse()->and($workshop->open)->toBeTrue();

    $this->patch(route('admin.workshops.update', $workshop), [...$details, 'open' => '0', 'visible' => '1'])->assertSessionHasNoErrors();
    expect($workshop->refresh()->visible)->toBeTrue()->and($workshop->open)->toBeFalse();
});

it('lets workshop managers enroll past the public capacity and registers attendance', function () {
    $this->workshop->update(['capacity' => 1]);
    WorkshopRegistration::factory()->for($this->workshop)->create();
    $endpoint = route('admin.workshops.enroll', $this->workshop);
    $input = Arr::only($this->payload, ['name', 'dni', 'birth', 'phone']);

    $this->actingAs($this->citizen)->post($endpoint, $input)->assertForbidden();
    $this->actingAs($this->staff)->post($endpoint, $input)
        ->assertRedirectToRoute('admin.workshops.index', $this->workshop)
        ->assertSessionHas('workshopEnrolled', $input['name']);
    $record = $this->workshop->registrations()->where('participant_key', WorkshopRegistration::participantKey($input['dni']))->sole();
    expect($this->workshop->registrations()->count())->toBe(2)
        ->and($record->user_id)->toBeNull()
        ->and($record->data['admin_recorded_by'])->toBe($this->staff->id)
        ->and($record->data)->not->toHaveKey('image_consent');
    $this->post($endpoint, $input)->assertSessionHasErrors('dni');
    $this->get(route('admin.workshops.index', $this->workshop))
        ->assertInertia(fn (Assert $page) => $page->where('records.data.1.administrative', true)->missing('records.data.1.data.admin_recorded_by'));
    $this->post(route('admin.workshops.attendance', $this->workshop), ['id' => $record->id])->assertSessionHasNoErrors();

    $other = User::factory()->create(['role' => 'citizen', 'dni' => '24123456']);
    $this->actingAs($other, 'citizen')->withSession(workshopSession($other))
        ->post($this->url, [...$this->payload, 'dni' => $other->dni])->assertSessionHasErrors('workshop');
    $this->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('credentials', 0));
    $this->actingAs($this->citizen, 'citizen')->withSession(workshopSession($this->citizen))
        ->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('credentials', 1));
});

it('requires a distinct adult responsible for a minor and checks the workshop age limits', function () {
    $this->workshop->update(['min_age' => 6, 'max_age' => 12, 'open' => false, 'visible' => false]);
    $url = route('admin.workshops.enroll', $this->workshop);
    $this->actingAs($this->staff);
    $input = ['name' => 'Ana Ejemplo', 'dni' => '56123456', 'birth' => now()->subYears(9)->toDateString(), 'phone' => '3834567890'];

    $this->post($url, [...$input, 'birth' => 'invalid'])->assertSessionHasErrors('birth');
    $this->post($url, [...$input, 'birth' => '1990-10-12'])->assertSessionHasErrors('birth');
    $this->post($url, $input)->assertSessionHasErrors(['responsible_name', 'responsible_dni', 'relationship']);
    $guardian = ['responsible_name' => 'Clara Ejemplo', 'responsible_dni' => $input['dni'], 'relationship' => 'Madre'];
    $this->post($url, [...$input, ...$guardian])->assertSessionHasErrors('responsible_dni');
    $this->post($url, [...$input, ...$guardian, 'responsible_dni' => $this->citizen->dni])->assertSessionHasNoErrors();

    expect(WorkshopRegistration::sole()->data['responsible']['dni'])->toBe($this->citizen->dni);
    $this->actingAs($this->citizen, 'citizen')->withSession(workshopSession($this->citizen))
        ->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->has('credentials', 1));
});

it('reports seasonal registrations, unique participants, cancellations and attendance independently of the roster page', function () {
    $second = Workshop::factory()->create();
    $participant = WorkshopRegistration::participantKey('35123456');
    $first = WorkshopRegistration::factory()->for($this->workshop)->create(['participant_key' => $participant]);
    WorkshopRegistration::factory()->for($second)->create(['participant_key' => $participant]);
    $cancelled = WorkshopRegistration::factory()->for($this->workshop)->create(['participant_key' => null]);
    $previous = WorkshopRegistration::factory()->for($this->workshop)->create([
        'season' => WorkshopRegistration::IMPORTED_SEASON,
        'participant_key' => $participant,
    ]);
    foreach ([$first, $cancelled, $previous] as $record) {
        DB::table('workshop_attendances')->insert([
            'registration_id' => $record->id,
            'attended_on' => '2026-01-10',
            'recorded_by' => $this->staff->id,
        ]);
    }

    $this->actingAs($this->staff)
        ->get(route('admin.workshops.index', ['vista' => 'estadisticas']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('statistics', ['workshops' => 2, 'enrolled' => 2, 'participants' => 1, 'attendance' => 2, 'cancelled' => 1])
            ->where('seasonData.'.$this->workshop->id, ['enrolled' => 1, 'cancelled' => 1, 'attendance' => 2]));

    $this->get(route('admin.workshops.index', ['season' => WorkshopRegistration::IMPORTED_SEASON, 'vista' => 'estadisticas']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('statistics', ['workshops' => 1, 'enrolled' => 1, 'participants' => 1, 'attendance' => 1, 'cancelled' => 0]));
});

it('issues the same private workshop credential from the roster and citizen account', function () {
    $this->actingAs($this->staff)->post(route('admin.workshops.enroll', $this->workshop), Arr::only($this->payload, ['name', 'dni', 'birth', 'phone']))
        ->assertSessionHasNoErrors();
    $registration = WorkshopRegistration::sole();
    $url = route('admin.workshops.credential', $registration);

    $issued = $this->postJson($url)->assertOk()->assertExactJsonStructure(['name', 'qr']);
    $qr = $issued->json('qr');
    expect($qr)->toStartWith('data:image/svg+xml;base64,');
    expect($issued->headers->get('Cache-Control'))->toContain('no-store')->toContain('private');
    $this->postJson($url)->assertJsonPath('qr', $qr);
    $reference = DB::table('workshop_credentials')->sole()->reference;
    $this->post(route('admin.workshops.attendance', $this->workshop), ['reference' => $reference])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('workshop_attendances', ['registration_id' => $registration->id]);

    $this->actingAs($this->citizen, 'web')->postJson($url)->assertForbidden();
    $this->actingAs($this->citizen, 'citizen')->withSession(workshopSession($this->citizen))
        ->get(route('workshops.index'))->assertInertia(fn (Assert $page) => $page->where('credentials.0.qr', $qr));

    $this->actingAs($this->staff, 'web');
    $archived = WorkshopRegistration::factory()->for($this->workshop)->create(['season' => WorkshopRegistration::IMPORTED_SEASON]);
    $this->postJson(route('admin.workshops.credential', $archived))->assertNotFound();
    $this->patch(route('admin.workshops.cancel', $registration))->assertSessionHasNoErrors();
    $this->postJson($url)->assertNotFound();
    $this->assertDatabaseCount('workshop_credentials', 1);
});

it('lets attendance operators find and mark workshop participants without access to management', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    $operator = User::factory()->create(['role' => 'staff', 'module_permissions' => ['workshops_attendance' => true]]);
    $data = ['name' => 'María Núñez', 'dni' => '57444333', 'medical' => 'Dato reservado'];
    $match = WorkshopRegistration::factory()->for($this->workshop)->create([
        'data' => $data, 'participant_key' => WorkshopRegistration::participantKey($data['dni']),
    ]);
    WorkshopRegistration::factory()->for($this->workshop)->create(['data' => $data, 'participant_key' => null]);
    WorkshopRegistration::factory()->for($this->workshop)->create(['data' => $data, 'season' => WorkshopRegistration::IMPORTED_SEASON]);
    $other = WorkshopRegistration::factory()->create(['data' => $data]);
    $scanner = route('admin.workshops.scanner.index');
    $search = route('admin.workshops.scanner.search', $this->workshop);
    $lookup = route('admin.workshops.scanner.lookup', $this->workshop);
    $store = route('admin.workshops.attendance', $this->workshop);

    $this->get($scanner)->assertRedirect(route('login'));
    $this->actingAs($this->citizen)->postJson($search, ['name' => 'María'])->assertForbidden();
    $this->actingAs(User::factory()->create(['active' => false, 'module_permissions' => ['workshops_attendance' => true]]))
        ->postJson($store, ['id' => $match->id])->assertForbidden();

    $this->actingAs($operator)->get(route('dashboard'))->assertRedirect($scanner);
    $this->get($scanner)->assertInertia(fn (Assert $page) => $page
        ->component('workshops/attendance', false)->where('date', '2026-12-20')->where('selected', null)
        ->where('management', false)->has('workshops', 2)->missing('records'));
    $this->get(route('admin.workshops.scanner.index', $this->workshop))->assertInertia(fn (Assert $page) => $page->where('selected', $this->workshop->id));
    $this->get(route('admin.workshops.index', $this->workshop))->assertForbidden();
    $this->patchJson(route('admin.workshops.update', $this->workshop), ['name' => 'Cambiar'])->assertForbidden();
    $this->patchJson(route('admin.workshops.cancel', $match))->assertForbidden();
    $this->postJson(route('admin.workshops.credential', $match))->assertForbidden();
    $this->postJson(route('admin.workshops.enroll', $this->workshop), [])->assertForbidden();
    $this->postJson($search, ['name' => 'nunez maria'])->assertOk()->assertExactJson([
        'matches' => [['id' => $match->id, 'name' => 'María Núñez', 'detail' => 'DNI termina en 333']], 'more' => false,
    ]);
    $this->postJson($lookup, ['qr' => '57.444.333'])->assertOk()->assertExactJson(['id' => $match->id, 'name' => 'María Núñez', 'present' => false]);
    $this->postJson($lookup, ['qr' => $match->reference])->assertOk()->assertJsonPath('present', false);
    $this->postJson($lookup, ['id' => $other->id])->assertUnprocessable();
    $this->postJson($store, ['id' => $other->id])->assertUnprocessable();
    $this->postJson($store, ['id' => $match->id, 'expectedDate' => '2026-12-19'])->assertUnprocessable()->assertJsonValidationErrors('expectedDate');
    $this->assertDatabaseCount('workshop_attendances', 0);
    $this->postJson($store, ['id' => $match->id, 'expectedDate' => '2026-12-20'])->assertOk();
    $this->postJson($store, ['qr' => $match->reference])->assertOk()->assertJsonPath('message', 'Ya está presente hoy.');
    $this->postJson($lookup, ['id' => $match->id])->assertOk()->assertJsonPath('present', true);
    $this->assertDatabaseCount('workshop_attendances', 1);
    $this->assertDatabaseHas('workshop_attendances', ['registration_id' => $match->id, 'recorded_by' => $operator->id, 'attended_on' => '2026-12-20']);
});
