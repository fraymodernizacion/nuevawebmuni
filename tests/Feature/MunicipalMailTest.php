<?php

use App\Enums\IntakeRequestStatus;
use App\Mail\IntakeStatusMail;
use App\Mail\MunicipalNotice;
use App\Models\ColonyRegistration;
use App\Models\Enrollment;
use App\Models\User;
use App\Models\Workshop;
use App\Services\MunicipalMail;
use App\Services\WorkshopEnrollment;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config(['municipal-mail.enabled' => true]);
    Mail::fake();
});

it('limits template access by module and only renders approved variables', function () {
    $manager = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $this->actingAs($manager)->get(route('admin.mail.index', 'escuela'))->assertInertia(fn (Assert $page) => $page->component('admin/municipal-mail', false)->has('templates', 4)->where('delivery', true));
    $this->get(route('admin.mail.index', 'talleres'))->assertForbidden();
    $edit = route('admin.mail.update', ['module' => 'escuela', 'key' => 'escuela.recibida']);
    $this->patch(route('admin.mail.update', ['module' => 'escuela', 'key' => 'mesa.recibida']), ['enabled' => true, 'subject' => 'Cambio', 'body' => 'Prueba'])->assertNotFound();
    $this->patch($edit, ['enabled' => true, 'subject' => 'Prueba', 'body' => '{dni}'])->assertSessionHasErrors('body');
    $this->patch($edit, ['enabled' => true, 'subject' => "Hola\r\nBcc: test@example.test", 'body' => 'Prueba'])->assertSessionHasErrors('subject');
    $this->patch($edit, ['enabled' => true, 'subject' => 'Recibimos a {participante}', 'body' => '{referencia} <em>Texto</em>'])->assertSessionHasNoErrors();

    app(MunicipalMail::class)->school('recibida', Enrollment::factory()->create(['student_name' => 'Sofía Luna', 'contact_profile' => ['guardian' => ['email' => 'tutor@example.test']]]));
    Mail::assertQueued(MunicipalNotice::class, function (MunicipalNotice $mail): bool {
        $mail->assertSeeInHtml('<em>Texto</em>')->assertFrom(config('mail.intake.from_address'));
        expect($mail->usesMailer('intake'))->toBeTrue()->and($mail->queue)->toBe('municipal-mail');

        return $mail->title === 'Recibimos a Sofía Luna' && $mail->hasTo('tutor@example.test');
    });
});

it('sends a single school notice for a successful review and keeps internal text out of the email', function () {
    Storage::fake('local');
    Storage::disk('local')->put('debt.pdf', 'demo');
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $record = Enrollment::factory()->create(['contact_profile' => ['guardian' => ['email' => 'tutor@example.test']]]);
    $record->forceFill(['submitted_at' => now(), 'debt_path' => 'debt.pdf'])->save();
    $payload = ['version' => $record->debtDocumentVersion(), 'decision' => 'correction_requested', 'reason' => 'Nota que queda en el portal'];
    $uri = route('education.secretary.review-document', ['enrollment' => $record, 'kind' => 'debt']);
    $this->actingAs($staff)->post($uri, $payload)->assertSessionHasNoErrors();
    $this->post($uri, $payload)->assertSessionHasErrors('decision');
    Mail::assertQueuedCount(1);
    Mail::assertQueued(MunicipalNotice::class, fn (MunicipalNotice $mail): bool => $mail->hasTo('tutor@example.test')
        && str_contains($mail->messageBody, 'Libre Deuda') && ! str_contains($mail->messageBody, 'Nota que queda en el portal'));
});

it('sends one workshop email for several registrations and skips disabled or rolled-back notices', function () {
    $user = User::factory()->create(['role' => 'citizen', 'dni' => '32123456']);
    $workshops = Workshop::factory()->count(3)->create();
    $identity = ['id' => $user->id, 'dni' => $user->dni, 'name' => $user->name];
    $data = ['birth' => '1993-10-15', 'dni' => $user->dni, 'name' => $user->name, 'email' => 'vecino@example.test'];
    DB::beginTransaction();
    app(WorkshopEnrollment::class)->register([$workshops[0]->id], $identity, $data);
    Mail::assertNothingQueued();
    DB::rollBack();
    app(WorkshopEnrollment::class)->register($workshops->take(2)->pluck('id')->all(), $identity, $data);
    Mail::assertQueuedCount(1);
    Mail::assertQueued(MunicipalNotice::class, fn (MunicipalNotice $mail): bool => $mail->hasTo('vecino@example.test')
        && str_contains($mail->messageBody, $workshops[0]->name) && str_contains($mail->messageBody, $workshops[1]->name));
    DB::table('municipal_mail_templates')->insert(['key' => 'talleres.recibida', 'enabled' => false, 'subject' => 'Pausado', 'body' => 'Pausado']);
    app(WorkshopEnrollment::class)->register([$workshops[2]->id], $identity, $data);
    Mail::assertQueuedCount(1);
});

it('uses the editable intake body while keeping the signed tracking content', function () {
    DB::table('municipal_mail_templates')->insert(['key' => 'mesa.documentacion', 'enabled' => true, 'subject' => 'Revisá {referencia}', 'body' => 'Adjuntá el archivo para avanzar.']);
    $mail = new IntakeStatusMail('FME-2026-000042', IntakeRequestStatus::NeedsDocumentation, false);
    $mail->assertHasSubject('Revisá FME-2026-000042')->assertSeeInHtml('Adjuntá el archivo para avanzar.')->assertSeeInHtml('siete días');
});

it('groups children in one colony receipt and distinguishes waitlisted participants', function () {
    $family = ['guardianEmail' => 'tutor@example.test'];
    $first = ColonyRegistration::factory()->create(['data' => ['child' => ['childName' => 'Sofía'], 'family' => $family]]);
    $second = ColonyRegistration::factory()->create(['reference' => $first->reference, 'data' => ['child' => ['childName' => 'Mateo'], 'family' => $family], 'location' => 'CAMPO', 'status' => 'waiting']);
    app(MunicipalMail::class)->colonies([$first, $second]);

    Mail::assertQueuedCount(1);
    Mail::assertQueued(MunicipalNotice::class, fn (MunicipalNotice $mail): bool => $mail->hasTo('tutor@example.test')
        && str_contains($mail->title, 'lista de espera')
        && str_contains($mail->messageBody, 'Sofía · Polideportivo Evita')
        && str_contains($mail->messageBody, 'Mateo · Club de Campo Municipal')
        && str_contains($mail->messageBody, 'Confirmada')
        && str_contains($mail->messageBody, 'En lista de espera'));
});
