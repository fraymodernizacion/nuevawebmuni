<?php

use App\Models\Enrollment;
use App\Models\User;
use App\Services\EducationCalendar;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
});

it('summarizes the whole catalog for the current cycle including empty courses and first-year capacity', function () {
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $student = Enrollment::factory()->create(['level' => 'primario', 'grade' => 4]);
    $student->forceFill(['submitted_at' => now(), 'payment_path' => 'comprobante.pdf'])->save();
    Enrollment::factory()->create(['level' => 'primario', 'grade' => 4]);
    Enrollment::factory()->create(['level' => 'secundario', 'grade' => 2, 'modality' => 'AGRO']);
    Enrollment::factory()->create(['level' => 'secundario', 'grade' => 2, 'modality' => null]);
    Enrollment::factory()->create(['level' => null, 'grade' => null]);
    Enrollment::factory()->create(['cycle' => 2026]);
    DB::table('modality_quotas')->insert([
        ['cycle' => 2027, 'modality' => 'MMO', 'reserved' => 2],
        ['cycle' => 2026, 'modality' => 'AGRO', 'reserved' => 7],
    ]);

    $this->actingAs($staff)->get(route('education.secretary.index'))->assertInertia(fn (Assert $page) => $page
        ->where('overview.totals', ['total' => 5, 'preRegistered' => 1, 'pending' => 4, 'payments' => 1, 'review' => 2])
        ->has('overview.levels.inicial.courses', 3)
        ->has('overview.levels.primario.courses', 6)
        ->has('overview.levels.secundario.courses', 7)
        ->where('overview.levels.inicial.courses.0.total', 0)
        ->where('overview.levels.primario.courses.3.grade', 4)
        ->where('overview.levels.primario.courses.3.total', 2)
        ->where('overview.levels.primario.courses.3.payments', 1)
        ->where('overview.levels.secundario.courses.1.modalities.AGRO', 1)
        ->where('overview.capacities.0.reserved', 2)
        ->where('overview.capacities.0.available', 23)
        ->where('overview.capacities.1.reserved', 0));
});

it('filters the roster by course, DNI or academic review while keeping the overview global', function () {
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $matching = Enrollment::factory()->create(['level' => 'primario', 'grade' => 4]);
    $other = Enrollment::factory()->create(['level' => 'secundario', 'grade' => 4]);
    Enrollment::factory()->create(['level' => null, 'grade' => null]);
    Enrollment::factory()->create(['level' => 'secundario', 'grade' => 1]);

    $this->actingAs($staff)->get(route('education.secretary.index', ['level' => 'primario', 'grade' => 4, 'dni' => $matching->student_dni]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('overview.totals.total', 4)
            ->has('enrollments.data', 1)
            ->where('enrollments.data.0.reference', $matching->reference)
            ->where('filters.level', 'primario')
            ->where('filters.grade', 4));

    $this->get(route('education.secretary.index', ['review' => 1, 'dni' => $other->student_dni]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('enrollments.data', 1)
            ->where('enrollments.data.0.reference', $other->reference)
            ->where('filters.review', true));

    $this->get(route('education.secretary.index', ['level' => 'primario', 'grade' => 7]))
        ->assertSessionHasErrors('grade');
});

it('finds students by name, tutor document, phone or enrollment reference within the current cycle', function () {
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $student = Enrollment::factory()->create([
        'student_name' => 'Lucía del VALLE Muñoz',
        'guardian_dni' => '30123456',
        'alternate_guardian_dni' => '32654321',
        'guardian_phone' => '+54 (383) 401-5678',
        'level' => 'primario',
        'grade' => 4,
    ]);
    $student->forceFill(['submitted_at' => now()])->save();
    Enrollment::factory()->create(['cycle' => 2026, 'student_name' => $student->student_name, 'guardian_dni' => $student->guardian_dni]);
    Enrollment::factory()->create(['student_name' => 'Lucía del Valle', 'level' => 'secundario', 'grade' => 4]);

    $this->actingAs($staff);
    foreach (['munoz lucia', '30.123.456', '32654321', '3834015678', $student->student_dni, $student->reference] as $term) {
        $this->get(route('education.secretary.index', ['q' => $term]))
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.q', $term)
                ->has('enrollments.data', 1)
                ->where('enrollments.data.0.reference', $student->reference));
    }

    $this->get(route('education.secretary.index', ['q' => 'Lucia', 'level' => 'primario', 'grade' => 4, 'status' => 'submitted']))
        ->assertInertia(fn (Assert $page) => $page->has('enrollments.data', 1)->where('enrollments.data.0.reference', $student->reference));

    $this->get(route('education.secretary.index', ['q' => 'Lucia', 'level' => 'primario', 'grade' => 4, 'status' => 'pending']))
        ->assertInertia(fn (Assert $page) => $page->has('enrollments.data', 0));
});

it('prints complete course and student records only for authorized staff and the current cycle', function () {
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $guardian = User::factory()->create(['dni' => '30123456']);
    $student = Enrollment::factory()->create([
        'student_name' => 'Alba de Prueba',
        'level' => 'primario',
        'grade' => 4,
        'division' => 'A',
        'guardian_dni' => $guardian->dni,
        'alternate_guardian_dni' => '32654321',
        'prior_reference' => 'P-2026-001',
        'contact_profile' => [
            'student' => ['birth_date' => '2017-01-01', 'address' => 'Domicilio de prueba'],
            'alternate_guardian' => ['email' => 'segundo@example.test'],
        ],
    ]);
    $student->forceFill([
        'portal_form' => [
            'version' => 2,
            'fields' => [['id' => 'note', 'label' => 'Observaciones']],
            'answers' => ['note' => 'Respuesta de prueba'],
        ],
        'debt_path' => 'private/debt.pdf',
        'payment_path' => 'private/payment.pdf',
    ])->save();
    Enrollment::factory()->count(21)->create(['level' => 'primario', 'grade' => 4, 'division' => 'B']);
    Enrollment::factory()->create(['level' => 'secundario', 'grade' => 4]);
    $old = Enrollment::factory()->create(['cycle' => 2026, 'level' => 'primario', 'grade' => 4]);
    $courseUrl = route('education.secretary.print-course', ['level' => 'primario', 'grade' => 4, 'page' => 2, 'q' => 'Ignorado']);
    $individualUrl = route('education.secretary.print-student', $student);

    $this->get($courseUrl)->assertRedirect();
    $this->actingAs($guardian)->get($courseUrl)->assertForbidden();
    $this->get($individualUrl)->assertForbidden();
    $this->actingAs($staff)->get($courseUrl)->assertInertia(fn (Assert $page) => $page
        ->component('education/print')
        ->where('course', ['level' => 'primario', 'grade' => 4])
        ->has('entries', 22)
        ->where('entries.0.reference', $student->reference));
    $this->get($individualUrl)->assertInertia(fn (Assert $page) => $page
        ->component('education/print')->where('course', null)->has('entries', 1)
        ->where('entries.0.studentDni', $student->student_dni)
        ->where('entries.0.alternateGuardianDni', '32654321')
        ->where('entries.0.contactProfile.alternate_guardian.email', 'segundo@example.test')
        ->where('entries.0.contactProfile.student.birth_date', '2017-01-01')
        ->where('entries.0.priorReference', 'P-2026-001')
        ->where('entries.0.portalForm.answers.note', 'Respuesta de prueba')
        ->where('entries.0.hasDebtDocument', true)
        ->where('entries.0.paymentUploaded', true)
        ->missing('entries.0.debt_path'));
    $this->get(route('education.secretary.print-student', $old))->assertNotFound();
    $this->get(route('education.secretary.print-course', ['level' => 'primario', 'grade' => 7]))
        ->assertSessionHasErrors('grade');
});

it('counts and filters actionable education queues by division, modality and calendar', function () {
    $staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $this->actingAs($staff)->travelTo(Carbon::parse('2027-02-14 23:59', EducationCalendar::TIMEZONE));
    $senior = ['level' => 'secundario', 'grade' => 2, 'division' => 'A', 'modality' => 'AGRO'];
    $unreviewed = Enrollment::factory()->create($senior);
    $unreviewed->forceFill(['submitted_at' => now(), 'debt_path' => 'debt.pdf', 'payment_path' => 'pay.pdf'])->save();
    $approved = Enrollment::factory()->create($senior);
    $approved->forceFill([
        'submitted_at' => now(), 'debt_path' => 'debt.pdf', 'payment_path' => 'pay.pdf',
        'payment_review_status' => Enrollment::PAYMENT_APPROVED,
    ])->save();
    $withoutPayment = Enrollment::factory()->create($senior);
    $withoutPayment->forceFill(['submitted_at' => now(), 'debt_path' => 'debt.pdf'])->save();
    $withoutDebt = Enrollment::factory()->create($senior);
    Enrollment::factory()->create([...$senior, 'modality' => null]);
    Enrollment::factory()->create([...$senior, 'division' => 'B']);
    Enrollment::factory()->create([...$senior, 'cycle' => 2026]);

    $filters = ['division' => 'A', 'modality' => 'AGRO'];
    $this->get(route('education.secretary.index', [...$filters, 'queue' => 'payment']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('queues.payment', 1)->where('queues.academic', 0)->where('queues.documents', 1)
            ->where('divisions', ['A', 'B'])
            ->has('enrollments.data', 1)
            ->where('enrollments.data.0.reference', $unreviewed->reference));
    $this->get(route('education.secretary.index', [...$filters, 'queue' => 'documents']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('enrollments.data', 1)
            ->where('enrollments.data.0.reference', $withoutDebt->reference));
    $this->get(route('education.secretary.index', ['division' => 'A', 'queue' => 'academic']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('queues.academic', 1)
            ->has('enrollments.data', 1)
            ->where('enrollments.data.0.academicReview', true));

    $this->travel(1)->minute();
    $this->get(route('education.secretary.index', [...$filters, 'queue' => 'documents']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('queues.documents', 2)->has('enrollments.data', 2));
});
