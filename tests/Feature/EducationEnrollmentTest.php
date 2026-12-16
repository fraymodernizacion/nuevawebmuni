<?php

use App\Models\Enrollment;
use App\Models\User;
use App\Services\EducationCalendar;
use Carbon\Carbon;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    Storage::fake('local');
});

function schoolDate(string $date): Carbon
{
    return Carbon::parse($date, EducationCalendar::TIMEZONE);
}

function schoolPdf(): UploadedFile
{
    return UploadedFile::fake()->create('documento.pdf', 50, 'application/pdf');
}

it('opens pre-enrollment December 4 and requires a reviewed fiche with Libre Deuda', function (?string $phone) {
    $guardian = User::factory()->create(['dni' => '99000101']);
    $entry = Enrollment::factory()->create(['guardian_dni' => $guardian->dni, 'guardian_phone' => $phone]);
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian);

    $this->travelTo(schoolDate('2026-12-03 23:59:59'));
    $this->post(route('education.enrollment.submit', $entry), ['debt' => schoolPdf()])->assertForbidden();
    $this->travelTo(schoolDate('2026-12-04 00:00:00'));

    $this->post(route('education.enrollment.submit', $entry), [])->assertSessionHasErrors('debt');
    $this->post(route('education.enrollment.submit', $entry), ['debt' => schoolPdf(), 'contact_reviewed' => '1', 'contact' => ['student' => ['birth_date' => '2014-05-01'], 'guardian' => ['phone' => $phone ?? '3834000001']], 'modality' => 'AGRO'])->assertSessionHasNoErrors();
    expect($entry->refresh()->submitted_at)->not->toBeNull();
    expect($entry->modality)->toBeNull()
        ->and($entry->guardian_phone)->toBe($phone ?? '3834000001');
    Storage::disk('local')->assertExists($entry->debt_path);
})->with([[null], ['3834000000']]);

it('only shows linked students and protects private documents and actions', function () {
    $guardian = User::factory()->create(['dni' => '99000102']);
    $linked = Enrollment::factory()->create(['alternate_guardian_dni' => $guardian->dni]);
    $unlinked = Enrollment::factory()->create();
    Storage::disk('local')->put('school-documents/private.pdf', 'test');
    $linked->forceFill(['debt_path' => 'school-documents/private.pdf'])->save();

    $this->get(route('education.enrollment.index'))->assertForbidden();
    $this->actingAs($guardian)->get(route('education.enrollment.index'))->assertForbidden();
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $unlinked->guardian_dni]])
        ->get(route('education.enrollment.index'))->assertForbidden();
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page
        ->component('education/enrollments')->has('enrollments', 1)->where('enrollments.0.reference', $linked->reference)
        ->missing('enrollments.0.guardian_dni'));
    $this->get(route('education.enrollment.download', ['enrollment' => $linked, 'kind' => 'debt']))->assertDownload('libre-deuda-2026.pdf');
    $this->get(route('education.enrollment.download', ['enrollment' => $unlinked, 'kind' => 'debt']))->assertForbidden();
    $this->post(route('education.enrollment.submit', $unlinked), ['debt' => schoolPdf()])->assertForbidden();
    $this->get(route('education.secretary.index'))->assertForbidden();
});

it('prevents authenticated tutors from adding students even with a complete application', function () {
    $guardian = User::factory()->create(['dni' => '99000103']);
    $this->travelTo(schoolDate('2026-12-14'));
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian);
    $data = [
        'student_name' => 'Estudiante de prueba',
        'student_dni' => '99100201',
        'guardian_phone' => '3834000000',
        'level' => 'secundario',
        'grade' => 1,
        'modality' => 'AGRO',
    ];

    $this->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page
        ->has('enrollments', 0)->missing('grades'));
    $this->post(route('education.enrollment.index'), [...$data, 'debt' => schoolPdf()])->assertMethodNotAllowed();
    $this->post(route('education.secretary.store'), [...$data, 'guardian_dni' => $guardian->dni, 'debt' => schoolPdf()])->assertForbidden();
    $this->assertDatabaseCount('enrollments', 0);
    expect(Storage::disk('local')->allFiles())->toBeEmpty();
});

it('validates new school applications in the secretary office before saving the enrollment or its receipt', function () {
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $this->actingAs($staff)->travelTo(schoolDate('2026-12-14'));
    $route = route('education.secretary.store');
    $data = [
        'student_name' => 'María-José D’Angelo',
        'guardian_dni' => '99000103',
        'student_dni' => '99100201',
        'guardian_phone' => '+54 (383) 400-0000',
        'level' => 'primario',
        'grade' => 4,
    ];

    $this->post($route, [
        ...$data,
        'student_name' => '1234',
        'student_dni' => '99.100.201',
        'guardian_phone' => 'llamar al 3834000000',
        'grade' => 7,
        'debt' => UploadedFile::fake()->create('documento.txt', 50, 'text/plain'),
    ])->assertSessionHasErrors(['student_name', 'student_dni', 'guardian_phone', 'grade', 'debt']);

    $this->post($route, [
        ...$data,
        'student_dni' => '991002019',
        'guardian_phone' => '123456',
        'level' => '',
        'debt' => UploadedFile::fake()->create('grande.pdf', 20481, 'application/pdf'),
    ])->assertSessionHasErrors(['student_dni', 'guardian_phone', 'level', 'debt']);
    $this->assertDatabaseCount('enrollments', 0);
    expect(Storage::disk('local')->allFiles())->toBeEmpty();

    $this->post($route, [...$data, 'debt' => schoolPdf()])->assertSessionHasNoErrors();
    $this->post($route, [...$data, 'debt' => schoolPdf()])->assertSessionHasErrors('student_dni');
    expect(Storage::disk('local')->allFiles())->toHaveCount(1);
    $this->assertDatabaseHas('enrollments', [
        'student_dni' => $data['student_dni'], 'student_name' => $data['student_name'], 'guardian_phone' => $data['guardian_phone'],
    ]);
});

it('unlocks modality at midnight after an upload without a review and preserves a confirmed choice', function () {
    $guardian = User::factory()->create(['dni' => '99000104']);
    $entry = Enrollment::factory()->create(['guardian_dni' => $guardian->dni]);
    $entry->forceFill(['submitted_at' => schoolDate('2026-12-14'), 'debt_path' => 'previous.pdf'])->save();
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian);

    $this->travelTo(schoolDate('2027-02-14 23:59:59'));
    $this->post(route('education.enrollment.payment', $entry), ['payment' => schoolPdf()])->assertForbidden();
    $this->post(route('education.enrollment.choose', $entry), ['modality' => 'MMO'])->assertForbidden();

    $this->travelTo(schoolDate('2027-02-15 00:00:00'));
    $this->post(route('education.enrollment.choose', $entry), ['modality' => 'MMO'])->assertSessionHasErrors('modality');
    $this->post(route('education.enrollment.payment', $entry), ['payment' => schoolPdf()])->assertSessionHasNoErrors();
    $oldPayment = $entry->refresh()->payment_path;
    $this->post(route('education.enrollment.payment', $entry), ['payment' => schoolPdf()])->assertSessionHasNoErrors();
    Storage::disk('local')->assertMissing($oldPayment);
    $this->post(route('education.enrollment.choose', $entry), ['modality' => 'MMO'])->assertSessionHasNoErrors();
    $this->post(route('education.enrollment.choose', $entry), ['modality' => 'MMO'])->assertSessionHasNoErrors();
    $this->post(route('education.enrollment.choose', $entry), ['modality' => 'AGRO'])->assertSessionHasErrors('modality');
    $this->assertDatabaseHas('modality_quotas', ['cycle' => 2027, 'modality' => 'MMO', 'reserved' => 1]);
});

it('reserves the 25th place then refuses overbooking, with independent modality limits', function () {
    $guardian = User::factory()->create(['dni' => '99000105']);
    [$first, $next] = Enrollment::factory()->count(2)->create(['guardian_dni' => $guardian->dni])->all();
    foreach ([$first, $next] as $entry) {
        $entry->forceFill(['submitted_at' => schoolDate('2026-12-14'), 'payment_path' => 'payment.pdf'])->save();
    }
    DB::table('modality_quotas')->insert(['cycle' => 2027, 'modality' => 'MMO', 'reserved' => 24]);

    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->travelTo(schoolDate('2027-02-15'));
    $this->post(route('education.enrollment.choose', $first), ['modality' => 'MMO'])->assertSessionHasNoErrors();
    $this->post(route('education.enrollment.choose', $next), ['modality' => 'MMO'])->assertSessionHasErrors('modality');
    $this->post(route('education.enrollment.choose', $next), ['modality' => 'AGRO'])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('modality_quotas', ['cycle' => 2027, 'modality' => 'MMO', 'reserved' => 25]);
    $this->assertDatabaseHas('modality_quotas', ['cycle' => 2027, 'modality' => 'AGRO', 'reserved' => 1]);
});

it('preserves modality for continuing students and identifies missing assignments', function () {
    $guardian = User::factory()->create(['dni' => '99000106']);
    $entry = Enrollment::factory()->create(['guardian_dni' => $guardian->dni, 'grade' => 2, 'modality' => 'AGRO']);
    $missing = Enrollment::factory()->create(['guardian_dni' => $guardian->dni, 'grade' => 2]);
    $entry->forceFill(['submitted_at' => schoolDate('2026-12-14'), 'payment_path' => 'payment.pdf'])->save();

    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->travelTo(schoolDate('2027-02-15'));
    $this->post(route('education.enrollment.choose', $entry), ['modality' => 'MMO'])->assertSessionHasErrors('modality');
    expect($entry->refresh()->modality)->toBe('AGRO')
        ->and($missing->hasAcademicReview())->toBeTrue();
    $this->assertDatabaseCount('modality_quotas', 0);
});

it('lets only education staff review the current payment and keeps a history through corrections', function () {
    $staff = User::factory()->create(['name' => 'Secretaría de prueba', 'module_permissions' => ['education_management' => true]]);
    $guardian = User::factory()->create(['dni' => '99000106', 'role' => 'citizen']);
    $entry = Enrollment::factory()->create(['guardian_dni' => $guardian->dni]);
    $entry->forceFill(['submitted_at' => schoolDate('2026-12-14')])->save();
    $this->travelTo(schoolDate('2027-02-15 10:00'));
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian);
    $upload = route('education.enrollment.payment', $entry);
    $review = route('education.secretary.review-payment', $entry);
    $this->post($upload, ['payment' => schoolPdf()])->assertSessionHasNoErrors();
    $entry->refresh();
    $firstVersion = $entry->paymentDocumentVersion();
    $firstPath = $entry->payment_path;
    $correction = ['decision' => Enrollment::PAYMENT_CORRECTION, 'payment_version' => $firstVersion];
    $this->post($review, [...$correction, 'reason' => 'Subí una foto legible.'])->assertForbidden();
    $this->actingAs($staff)->post($review, $correction)->assertSessionHasErrors('reason');
    $this->post($review, [...$correction, 'reason' => 'Subí una foto legible.'])->assertSessionHasNoErrors();

    $this->assertDatabaseHas('enrollment_payment_reviews', [
        'enrollment_id' => $entry->id, 'reviewer_id' => $staff->id, 'reviewer_name' => $staff->name,
        'decision' => Enrollment::PAYMENT_CORRECTION, 'payment_version' => $firstVersion,
    ]);
    $approval = ['decision' => Enrollment::PAYMENT_APPROVED, 'payment_version' => $firstVersion];
    $this->post($review, $approval)->assertSessionHasErrors('decision');

    $this->actingAs($guardian)->get(route('education.enrollment.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('enrollments.0.paymentReviewStatus', Enrollment::PAYMENT_CORRECTION)
            ->where('enrollments.0.paymentReviewReason', 'Subí una foto legible.')
            ->missing('enrollments.0.paymentReviews')
            ->missing('enrollments.0.paymentVersion'));
    $this->post($upload, ['payment' => schoolPdf()])->assertSessionHasNoErrors();
    $entry->refresh();
    expect($entry->payment_review_status)->toBeNull()->and($entry->payment_review_reason)->toBeNull();
    Storage::disk('local')->assertMissing($firstPath);
    $this->actingAs($staff)->post($review, $approval)->assertSessionHasErrors('payment_version');
    $this->post($review, [...$approval, 'payment_version' => $entry->paymentDocumentVersion()])
        ->assertSessionHasNoErrors();
    $this->get(route('education.secretary.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('enrollments.data.0.paymentReviewStatus', Enrollment::PAYMENT_APPROVED)
            ->has('enrollments.data.0.paymentReviews', 2)
            ->where('enrollments.data.0.paymentReviews.0.reviewer', $staff->name)
            ->where('enrollments.data.0.paymentReviews.0.date', '15/02/2027 10:00')
            ->where('enrollments.data.0.paymentReviews.1.reason', 'Subí una foto legible.'));
    $this->actingAs($guardian)->post($upload, ['payment' => schoolPdf()])->assertSessionHasErrors('payment');
    expect($entry->refresh()->payment_review_status)->toBe(Enrollment::PAYMENT_APPROVED);
    Storage::disk('local')->assertExists($entry->payment_path);
    expect(Storage::disk('local')->allFiles())->toHaveCount(1);
});

it('lets authorized secretaries enter a presential application', function () {
    $staff = User::factory()->create(['dni' => '99000107', 'module_permissions' => ['education_management' => true]]);
    $this->actingAs($staff)->travelTo(schoolDate('2026-12-14'));
    DB::table('portal_procedures')->where('key', 'escuela')->update([
        'status' => 'paused',
        'form_version' => 2,
        'published_fields' => json_encode([[
            'id' => 'notes', 'label' => 'Observaciones', 'help' => null, 'kind' => 'textarea', 'required' => true,
        ]], JSON_THROW_ON_ERROR),
    ]);
    $this->get(route('education.secretary.index'))->assertInertia(fn (Assert $page) => $page
        ->where('preOpen', true)
        ->where('procedureForm.fields.0.label', 'Observaciones'));
    $data = [
        'student_name' => 'Estudiante de prueba',
        'student_dni' => '99100203',
        'guardian_dni' => '99000120',
        'guardian_phone' => '3834000000',
        'level' => 'secundario',
        'grade' => 2,
        'division' => 'B',
        'modality' => 'AGRO',
        'prior_reference' => 'P-2026-001',
        'alternate_guardian_dni' => '99000121',
        'contact' => [
            'student' => ['birth_date' => '2015-08-10', 'address' => 'Domicilio de prueba'],
            'guardian' => ['name' => 'Tutora de prueba', 'email' => 'tutora@example.test'],
            'alternate_guardian' => ['name' => 'Tutor suplente', 'phone' => '3834000002'],
        ],
        'procedureFormVersion' => 2,
        'answers' => ['notes' => 'Observación registrada'],
    ];
    $this->post(route('education.secretary.store'), [
        ...$data, 'guardian_dni' => '9900012X', 'debt' => schoolPdf(),
    ])->assertSessionHasErrors('guardian_dni');
    $this->post(route('education.secretary.store'), [
        ...$data, 'debt' => schoolPdf(), 'payment' => UploadedFile::fake()->create('pago.pdf', 20481, 'application/pdf'),
    ])->assertSessionHasErrors('payment');

    $attachments = [
        'debt' => UploadedFile::fake()->create('libre-deuda.pdf', 20480, 'application/pdf'),
        'payment' => UploadedFile::fake()->create('pago.pdf', 20480, 'application/pdf'),
    ];
    $this->post(route('education.secretary.store'), [...$data, ...$attachments, 'answers' => []])
        ->assertSessionHasErrors('answers.notes');
    $this->post(route('education.secretary.store'), [...$data, ...$attachments])->assertSessionHasNoErrors();

    $entry = Enrollment::query()->where('student_dni', $data['student_dni'])->sole();
    expect($entry->source)->toBe('presential')
        ->and($entry->guardian_dni)->toBe('99000120')
        ->and($entry->alternate_guardian_dni)->toBe('99000121')
        ->and($entry->division)->toBe('B')
        ->and($entry->modality)->toBe('AGRO')
        ->and($entry->prior_reference)->toBe('P-2026-001')
        ->and($entry->contact_profile['student']['birth_date'])->toBe('2015-08-10')
        ->and($entry->contact_profile['guardian']['phone'])->toBe('3834000000')
        ->and($entry->contact_profile['alternate_guardian']['name'])->toBe('Tutor suplente')
        ->and($entry->portal_form['answers']['notes'])->toBe('Observación registrada');
    Storage::disk('local')->assertExists([$entry->debt_path, $entry->payment_path]);
    $this->post(route('education.secretary.store'), [...$data, ...$attachments])->assertSessionHasErrors('student_dni');
    expect(Storage::disk('local')->allFiles())->toHaveCount(2);
});

it('only simulates the configured tutor in the local environment', function () {
    $guardian = User::factory()->create(['dni' => '99000108', 'role' => 'citizen']);
    $otherUser = User::factory()->create(['dni' => '99000109']);
    config(['education.local_login' => true, 'education.local_tutor_dni' => $guardian->dni]);

    $this->post(route('education.local-login'))->assertNotFound();
    $previousEnvironment = app()->environment();
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()->instance('env', 'local');
    try {
        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.10'])->post(route('education.local-login'))->assertNotFound();

        if (config('database.default') !== 'sqlite') {
            $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])->post(route('education.local-login'))->assertNotFound();

            return;
        }

        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])->post(route('education.local-login'), ['dni' => $otherUser->dni, 'profile' => 'secretary'])
            ->assertRedirect(route('education.enrollment.index'));
        $this->assertAuthenticatedAs($guardian, 'citizen');
        $this->post(route('citizen.logout'))->assertRedirect()->assertSessionMissing('citizen_identity');
        $this->assertGuest('citizen');
        $this->assertGuest();
    } finally {
        app()->instance('env', $previousEnvironment);
    }
});

it('allows secretaries to reconcile a missing continuing modality without using an incoming seat', function () {
    $staff = User::factory()->create(['dni' => '99000111', 'module_permissions' => ['education_management' => true]]);
    $entry = Enrollment::factory()->create(['grade' => 2]);
    $entry->forceFill(['submitted_at' => now(), 'debt_path' => 'debt.pdf'])->save();

    $this->actingAs($staff)->post(route('education.secretary.assign', $entry), [
        'level' => 'secundario', 'grade' => 2, 'modality' => 'AGRO',
    ])->assertSessionHasNoErrors();

    expect($entry->refresh()->modality)->toBe('AGRO');
    $this->assertDatabaseCount('modality_quotas', 0);
});

it('uses municipal permissions for access to the school office', function () {
    $staff = User::factory()->warehouseManager()->create(['module_permissions' => ['education_management' => true]]);
    $colonies = User::factory()->create(['module_permissions' => ['colonies_management' => true]]);
    $office = route('education.secretary.index');

    $this->get($office)->assertRedirect(route('login'));
    $this->actingAs($colonies)->get($office)->assertForbidden();
    $this->actingAs($staff)->get($office)->assertOk();
    $this->get(route('dashboard'))->assertRedirect($office);

    $staff->update(['active' => false]);
    $this->get($office)->assertForbidden();
});

it('only lets authorized users preview supported attachments inline and keeps the download available', function () {
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $guardian = User::factory()->create(['dni' => '99000112']);
    $unlinked = User::factory()->create(['dni' => '99000113']);
    $entry = Enrollment::factory()->create(['guardian_dni' => $guardian->dni]);
    Storage::disk('local')->put('school-documents/debt.pdf', "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
    Storage::disk('local')->put('school-documents/payment.png', base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==',
    ));
    $entry->forceFill(['debt_path' => 'school-documents/debt.pdf', 'payment_path' => 'school-documents/payment.png'])->save();
    $debt = ['enrollment' => $entry, 'kind' => 'debt'];
    $payment = ['enrollment' => $entry, 'kind' => 'payment'];

    $this->get(route('education.enrollment.preview-document', $debt))->assertRedirect(route('login'));
    $this->withSession(['citizen_identity' => ['user_id' => $unlinked->id, 'dni' => $unlinked->dni]])->actingAs($unlinked)->get(route('education.enrollment.preview-document', $debt))->assertForbidden();
    $this->actingAs($staff)->get(route('education.enrollment.preview-document', $debt))->assertOk()
        ->assertHeader('Content-Type', 'application/pdf')
        ->assertHeader('Content-Disposition', 'inline; filename=libre-deuda-2026.pdf')
        ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Cache-Control', 'no-store, private');
    $this->get(route('education.enrollment.download', $debt))->assertDownload('libre-deuda-2026.pdf');
    $this->withSession(['citizen_identity' => ['user_id' => $guardian->id, 'dni' => $guardian->dni]])->actingAs($guardian)->get(route('education.enrollment.preview-document', $payment))->assertOk()
        ->assertHeader('Content-Type', 'image/png');

    Storage::disk('local')->put('school-documents/debt.pdf', '<html><script>void 0</script></html>');
    $this->get(route('education.enrollment.preview-document', $debt))->assertUnsupportedMediaType();
    Storage::disk('local')->delete('school-documents/debt.pdf');
    $this->get(route('education.enrollment.preview-document', $debt))->assertNotFound();
});

it('shows the school service from the municipal portal and keeps enrollment private', function () {
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->component('home'));
    $this->get(route('education.index'))->assertInertia(fn (Assert $page) => $page
        ->component('education/home')->missing('preOpen')->missing('paymentOpen')
        ->where('localLogin', false)
        ->where('canEnroll', false)
        ->where('signedIn', false)
        ->missing('canManageEducation')
    );
    $this->get(route('education.enrollment.index'))->assertForbidden();
});

it('keeps the public school page focused on tutors when a secretary is signed in', function () {
    $staff = User::factory()->superAdmin()->create();

    $this->actingAs($staff)->get(route('education.index'))->assertInertia(fn (Assert $page) => $page
        ->component('education/home')
        ->where('signedIn', true)
        ->where('canEnroll', false)
        ->where('miCatamarcaLogin', false)
        ->missing('canManageEducation'));
    $this->get(route('education.secretary.index'))->assertOk();

    $this->post(route('citizen.logout'))->assertRedirect();
    $this->assertGuest();
});
