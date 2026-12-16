<?php

use App\Models\Enrollment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->travelTo(Carbon::parse('2026-12-14 00:00:00', 'America/Argentina/Catamarca'));
    Storage::fake('local');
});

it('prefills contact data for linked guardians and saves changes as part of confirmation', function () {
    $guardian = User::factory()->create(['dni' => '99000801']);
    $staff = User::factory()->create(['dni' => '99000802', 'module_permissions' => ['education_management' => true]]);
    $entry = Enrollment::factory()->create([
        'alternate_guardian_dni' => $guardian->dni,
        'guardian_phone' => '3834000000',
        'contact_profile' => [
            'student' => ['birth_date' => '2014-05-01', 'address' => 'Domicilio anterior', 'email' => 'dato-anterior@example.test'],
            'guardian' => ['email' => 'tutor@example.test'],
            'alternate_guardian' => ['name' => 'Tutor alternativo'],
        ],
    ]);

    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page
        ->where('enrollments.0.contactProfile.student.address', 'Domicilio anterior')
        ->missing('enrollments.0.contactProfile.student.email')
        ->where('enrollments.0.contactProfile.guardian.email', 'tutor@example.test')
        ->where('enrollments.0.contactProfile.alternate_guardian.name', 'Tutor alternativo'));

    $this->post(route('education.enrollment.submit', $entry), [
        'debt' => UploadedFile::fake()->create('documento.pdf', 50, 'application/pdf'),
        'contact_reviewed' => '1',
        'contact' => [
            'student' => ['birth_date' => '2014-05-01', 'address' => 'Domicilio nuevo'],
            'guardian' => ['phone' => '3834000001', 'email' => 'tutor@example.test'],
            'alternate_guardian' => ['email' => 'alternativo@example.test'],
        ],
    ])->assertSessionHasNoErrors();

    expect($entry->refresh()->contact_changes)->toBe(['student.address', 'guardian.phone', 'alternate_guardian.email'])
        ->and($entry->contact_reviewed_at)->not->toBeNull()
        ->and($entry->guardian_phone)->toBe('3834000001')
        ->and($entry->contact_profile['alternate_guardian']['name'])->toBe('Tutor alternativo')
        ->and(DB::table('enrollments')->where('id', $entry->id)->value('contact_profile'))->not->toContain('Domicilio nuevo');

    $this->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page
        ->where('enrollments.0.contactProfile', null));
    $this->actingAs($staff)->get(route('education.secretary.index'))->assertInertia(fn (Assert $page) => $page
        ->where('enrollments.data.0.contactReviewStatus', 'reviewed')
        ->where('enrollments.data.0.contactChanges.0', 'student.address')
        ->where('enrollments.data.0.contactProfile.student.address', 'Domicilio nuevo'));
});

it('requires review and rejects changes to identities and unregistered guardians', function () {
    $guardian = User::factory()->create(['dni' => '99000803']);
    $entry = Enrollment::factory()->create(['guardian_dni' => $guardian->dni]);

    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->post(route('education.enrollment.submit', $entry), [
        'debt' => UploadedFile::fake()->create('documento.pdf', 50, 'application/pdf'),
    ])->assertSessionHasErrors('contact_reviewed');

    $this->post(route('education.enrollment.submit', $entry), [
        'debt' => UploadedFile::fake()->create('documento.pdf', 50, 'application/pdf'),
        'contact_reviewed' => '1',
        'contact' => ['student' => ['dni' => '99100001'], 'alternate_guardian' => ['name' => 'Otro tutor']],
    ])->assertSessionHasErrors(['contact', 'contact.student']);

    expect($entry->refresh()->submitted_at)->toBeNull();
    expect(Storage::disk('local')->allFiles())->toBe([]);
});

it('rejects phone and email in the student section', function () {
    $guardian = User::factory()->create(['dni' => '99000804']);
    $entry = Enrollment::factory()->create(['guardian_dni' => $guardian->dni]);

    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->post(route('education.enrollment.submit', $entry), [
        'debt' => UploadedFile::fake()->create('documento.pdf', 50, 'application/pdf'),
        'contact_reviewed' => '1',
        'contact' => ['student' => ['phone' => '3834000000', 'email' => 'test@example.test']],
    ])->assertSessionHasErrors('contact.student');

    expect($entry->refresh()->submitted_at)->toBeNull();
});

it('shows the available student and guardian data in an unreviewed roster entry only to authorized staff', function () {
    $secretary = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $guardian = User::factory()->create(['dni' => '99000805']);
    $entry = Enrollment::factory()->create([
        'guardian_dni' => $guardian->dni,
        'alternate_guardian_dni' => '99000806',
        'contact_profile' => [
            'student' => ['address' => 'Domicilio de prueba'],
            'guardian' => ['name' => 'Tutor principal', 'phone' => '3834000000'],
            'alternate_guardian' => ['name' => 'Tutor alternativo', 'email' => 'alternativo@example.test'],
        ],
    ]);

    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->get(route('education.secretary.index'))->assertForbidden();
    $this->actingAs($secretary)->get(route('education.secretary.index'))->assertInertia(fn (Assert $page) => $page
        ->where('enrollments.data.0.reference', $entry->reference)
        ->where('enrollments.data.0.preRegistered', false)
        ->where('enrollments.data.0.contactReviewStatus', 'pending')
        ->where('enrollments.data.0.contactChanges', [])
        ->where('enrollments.data.0.contactProfile.student.address', 'Domicilio de prueba')
        ->where('enrollments.data.0.contactProfile.guardian.phone', '3834000000')
        ->where('enrollments.data.0.contactProfile.alternate_guardian.email', 'alternativo@example.test'));
    expect($entry->refresh()->contact_reviewed_at)->toBeNull();
});

it('lets a linked guardian complete a partial roster record before submitting it', function () {
    $guardian = User::factory()->create(['dni' => '99000807']);
    $entry = Enrollment::factory()->create([
        'guardian_dni' => $guardian->dni,
        'guardian_phone' => null,
        'contact_profile' => ['student' => ['birth_date' => null], 'guardian' => ['name' => 'Tutor de prueba', 'phone' => '']],
    ]);
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)
        ->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page
        ->where('enrollments.0.contactProfile.guardian.name', 'Tutor de prueba')
        ->where('enrollments.0.contactProfile.student.birth_date', null));
    $url = route('education.enrollment.submit', $entry);
    $data = ['debt' => UploadedFile::fake()->create('libre.pdf', 50, 'application/pdf'), 'contact_reviewed' => '1'];
    $this->post($url, $data)->assertSessionHasErrors(['contact.student.birth_date', 'contact.guardian.phone']);
    expect($entry->refresh()->submitted_at)->toBeNull();

    $this->post($url, [...$data, 'contact' => [
        'student' => ['birth_date' => '2014-05-01'], 'guardian' => ['phone' => '3834000001'],
    ]])->assertSessionHasNoErrors();
    expect($entry->refresh()->submitted_at)->not->toBeNull()
        ->and($entry->contact_profile['student']['birth_date'])->toBe('2014-05-01')
        ->and($entry->contact_profile['guardian']['name'])->toBe('Tutor de prueba')
        ->and($entry->guardian_phone)->toBe('3834000001');
});
