<?php

use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    $this->withoutVite();
    Storage::fake('local');
    $this->staff = User::factory()->create(['module_permissions' => ['education_management' => true]]);
    $this->tutor = User::factory()->create(['dni' => '99001122', 'role' => 'citizen']);
    $this->entry = Enrollment::factory()->create(['guardian_dni' => $this->tutor->dni, 'student_name' => 'Ana Torres', 'division' => 'A']);
    $this->entry->forceFill(['submitted_at' => now(), 'debt_path' => 'debt.pdf', 'payment_path' => 'payment.pdf'])->save();
    Storage::disk('local')->put('debt.pdf', 'old');
    Storage::disk('local')->put('payment.pdf', 'old');
    $this->actingAs($this->staff);
});

it('searches all levels, limits by level alone and prints only the requested division', function (): void {
    Enrollment::factory()->create(['student_name' => 'Luis Torres', 'level' => 'primario', 'grade' => 4]);
    $this->entry->update(['grade' => 2]);
    Enrollment::factory()->create(['grade' => 2, 'division' => 'B']);
    $this->get(route('education.secretary.index', ['q' => 'torres']))->assertInertia(fn (Assert $page) => $page->where('enrollments.total', 2));
    $this->get(route('education.secretary.index', ['level' => 'primario']))->assertInertia(fn (Assert $page) => $page->where('enrollments.total', 1)->where('enrollments.data.0.studentName', 'Luis Torres'));
    $this->get(route('education.secretary.print-course', ['level' => 'secundario', 'grade' => 2, 'division' => 'A']))->assertInertia(fn (Assert $page) => $page->has('entries', 1)->where('entries.0.studentName', 'Ana Torres'));
});

it('keeps a submitted place while a linked guardian corrects a document', function (string $kind, string $decision): void {
    $this->entry->forceFill(['modality' => 'AGRO', 'modality_chosen_at' => now()])->save();
    $date = $this->entry->submitted_at;
    $route = route('education.secretary.review-document', [$this->entry, $kind]);
    $data = ['version' => hash('sha256', $kind.'.pdf'), 'decision' => $decision, 'reason' => 'Falta una página.'];
    $this->post($route, [...$data, 'reason' => ''])->assertSessionHasErrors('reason');
    if ($decision === 'remove') {
        $this->post($route, $data)->assertSessionHasErrors('confirm');
        $data['confirm'] = '1';
    }
    $this->post($route, [...$data, 'version' => str_repeat('0', 64)])->assertSessionHasErrors('version');
    $this->post($route, $data)->assertSessionHasNoErrors();
    expect(Storage::disk('local')->exists($kind.'.pdf'))->toBe($decision !== 'remove');
    $this->get(route('education.secretary.index', ['queue' => 'corrections']))->assertInertia(fn (Assert $page) => $page->where('queues.corrections', 1)->has('enrollments.data', 1));
    $this->actingAs($this->tutor)->withSession(['citizen_identity' => ['user_id' => $this->tutor->id, 'dni' => $this->tutor->dni]]);
    $this->post($route, $data)->assertForbidden();
    $upload = route($kind === 'debt' ? 'education.enrollment.replace-debt' : 'education.enrollment.payment', $this->entry);
    $this->post($upload, [$kind => UploadedFile::fake()->create('archivo.txt', 12, 'text/plain')])->assertSessionHasErrors($kind);
    $this->post($upload, [$kind => UploadedFile::fake()->create('nuevo.pdf', 12, 'application/pdf')])->assertSessionHasNoErrors();
    expect($this->entry->refresh()->submitted_at->equalTo($date))->toBeTrue()
        ->and($this->entry->modality)->toBe('AGRO')
        ->and($this->entry->{$kind.'_review_status'})->toBeNull();
    Storage::disk('local')->assertMissing($kind.'.pdf');
    Storage::disk('local')->assertExists($this->entry->{$kind.'_path'});
    $this->assertDatabaseCount('enrollment_history', 2);
})->with([['debt', 'remove'], ['debt', 'correction_requested'], ['payment', 'remove']]);

it('restricts debt uploads to requested corrections and linked tutors', function (): void {
    $upload = route('education.enrollment.replace-debt', $this->entry);
    $review = route('education.secretary.review-document', [$this->entry, 'debt']);
    $this->post($review, ['decision' => 'approved', 'version' => $this->entry->debtDocumentVersion()])->assertSessionHasNoErrors();
    expect($this->entry->refresh()->debt_review_status)->toBe('approved');
    $this->actingAs($this->tutor)->withSession(['citizen_identity' => ['user_id' => $this->tutor->id, 'dni' => $this->tutor->dni]]);
    $this->post($upload, ['debt' => UploadedFile::fake()->create('test.pdf', 12, 'application/pdf')])->assertSessionHasErrors('debt');
    $this->post(route('education.enrollment.replace-debt', Enrollment::factory()->create()))->assertForbidden();
    Storage::disk('local')->assertExists('debt.pdf');
});

it('audits edits and notes, rejects duplicates and stale forms and protects internal history', function (): void {
    $url = route('education.secretary.update', $this->entry);
    $data = ['version' => $this->entry->refresh()->editVersion(), 'confirmed' => '1', 'student_dni' => '98001001', 'guardian_dni' => $this->tutor->dni, 'level' => 'primario', 'grade' => 3, 'division' => 'B', 'contact' => ['student' => ['name' => 'Ana Luna'], 'guardian' => ['phone' => '3834555555']]];
    $other = Enrollment::factory()->create();
    $check = route('education.secretary.check-dni', ['dni' => $other->student_dni]);
    $this->getJson($check)->assertOk()->assertExactJson(['exists' => true]);
    $this->patch($url, [...$data, 'student_dni' => $other->student_dni])->assertSessionHasErrors('student_dni');
    $this->patch($url, $data)->assertSessionHasNoErrors();
    $this->patch($url, $data)->assertSessionHasErrors('version');
    expect($this->entry->refresh()->student_name)->toBe('Ana Luna')->and($this->entry->division)->toBe('B');
    $note = route('education.secretary.note', $this->entry);
    $this->post($note, ['note' => 'Nota privada'])->assertSessionHasNoErrors();
    $this->get(route('education.secretary.index', ['history' => 1]))->assertInertia(fn (Assert $page) => $page->where('history.total', 2)->where('history.data.0.details.reason', 'Nota privada')->where('history.data.1.details.changes.division', ['A', 'B']));
    $this->actingAs($this->tutor)->withSession(['citizen_identity' => ['user_id' => $this->tutor->id, 'dni' => $this->tutor->dni]]);
    $this->getJson($check)->assertForbidden();
    $this->patch($url, $data)->assertForbidden();
    $this->post($note, ['note' => 'No'])->assertForbidden();
    $this->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page->missing('enrollments.0.history')->where('enrollments.0.studentName', 'Ana Luna'));
});

it('moves first year quotas atomically without overbooking', function (): void {
    $this->travelTo(now()->parse('2027-02-20'));
    $this->entry->forceFill(['modality' => 'AGRO', 'modality_chosen_at' => now()])->save();
    foreach (['AGRO' => 1, 'MMO' => 25] as $code => $count) {
        DB::table('modality_quotas')->insert(['cycle' => 2027, 'modality' => $code, 'reserved' => $count]);
    }
    $url = route('education.secretary.update', $this->entry);
    $input = ['version' => $this->entry->refresh()->editVersion(), 'confirmed' => 1, 'contact' => ['student' => ['name' => 'Ana Torres']], 'student_dni' => $this->entry->student_dni, 'guardian_dni' => $this->tutor->dni, 'level' => 'secundario', 'grade' => 1, 'modality' => 'MMO'];
    $this->patch($url, $input)->assertSessionHasErrors('modality');
    $this->assertDatabaseHas('modality_quotas', ['modality' => 'AGRO', 'reserved' => 1]);
    DB::table('modality_quotas')->where('modality', 'MMO')->decrement('reserved');
    $this->patch($url, $input)->assertSessionHasNoErrors();
    $this->assertDatabaseHas('modality_quotas', ['modality' => 'AGRO', 'reserved' => 0]);
    $this->assertDatabaseHas('modality_quotas', ['modality' => 'MMO', 'reserved' => 25]);
});

it('exports the entire filtered roster to an Excel workbook with text cells', function (): void {
    Enrollment::factory()->count(21)->create(['level' => 'primario', 'grade' => 1, 'student_name' => '=Prueba & datos']);
    $url = route('education.secretary.index', ['level' => 'primario', 'export' => 1]);
    $content = $this->get($url)->assertDownload('padron-2027.xlsx')->streamedContent();
    $file = tmpfile();
    fwrite($file, $content);
    $zip = new ZipArchive;
    expect($zip->open(stream_get_meta_data($file)['uri']))->toBeTrue();
    $xml = $zip->getFromName('xl/worksheets/sheet1.xml');
    expect($xml)->toContain('=Prueba &amp; datos')->not->toContain('Ana Torres')->not->toContain('<f>');
    expect(simplexml_load_string($xml)->sheetData->row)->toHaveCount(22);
    $zip->close();
    fclose($file);
    $this->actingAs($this->tutor)->get($url)->assertForbidden();
});

it('hides inherited placements for incoming secondary pupils until the later choice', function (): void {
    $this->entry->update(['modality' => 'AGRO']);
    $filters = ['level' => 'secundario', 'grade' => 1, 'division' => 'B', 'modality' => 'MMO'];
    $this->get(route('education.secretary.index', $filters))->assertInertia(fn (Assert $page) => $page
        ->missing('overview.levels.secundario.courses.0.modalities.AGRO')->where('hidePlacement', true)->where('divisions', [])->where('filters.division', null)->where('filters.modality', null)
        ->where('enrollments.data.0.course', '1.º año · Secundario')->where('enrollments.data.0.awaitingPlacement', true)
        ->where('enrollments.data.0.division', null)->where('enrollments.data.0.modalityCode', null)->where('enrollments.data.0.modality', null));
    $this->get(route('education.secretary.print-student', $this->entry))->assertInertia(fn (Assert $page) => $page
        ->where('entries.0.division', null)->where('entries.0.modality', null)->where('entries.0.awaitingPlacement', true));
    $this->patch(route('education.secretary.update', $this->entry), $filters)->assertSessionHasErrors(['division', 'modality']);
    $this->post(route('education.secretary.store'), $filters)->assertSessionHasErrors(['division', 'modality']);
    $this->actingAs($this->tutor)->withSession(['citizen_identity' => ['user_id' => $this->tutor->id, 'dni' => $this->tutor->dni]]);
    $this->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page->where('enrollments.0.course', '1.º año · Secundario')->where('enrollments.0.modality', null));
    $this->entry->forceFill(['modality_chosen_at' => now()])->save();
    $this->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page->where('enrollments.0.modality', Enrollment::MODALITIES['AGRO'])->where('enrollments.0.awaitingPlacement', false));
});

it('shares the municipal navigation when opening the school office from the admin panel', function (): void {
    $this->get(route('education.secretary.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('education/secretary')
        ->has('website.menu')
        ->has('website.alerts')
        ->has('website.footer')
        ->missing('website.hero'));

    $this->actingAs($this->tutor)->get(route('education.secretary.index'))->assertForbidden();
});

it('applies the education level restriction to the roster, counts, history, Excel and direct records', function () {
    $primary = Enrollment::factory()->create(['level' => 'primario', 'grade' => 3, 'student_name' => 'Alumno Visible']);
    $unassigned = Enrollment::factory()->create(['level' => null, 'grade' => null, 'student_name' => 'Alumno Sin Nivel']);
    $this->entry->forceFill(['level' => 'secundario', 'grade' => 2, 'student_name' => 'Alumno Restringido'])->save();
    foreach ([$primary, $this->entry, $unassigned] as $entry) {
        $this->post(route('education.secretary.note', $entry), ['note' => 'Prueba de historial'])->assertSessionHasNoErrors();
    }
    $this->staff->update(['education_levels' => ['primario']]);
    $index = route('education.secretary.index', ['history' => 1]);
    $this->get($index)->assertInertia(fn (Assert $page) => $page
        ->where('enrollments.total', 1)->where('enrollments.data.0.studentName', 'Alumno Visible')
        ->where('overview.totals.total', 1)->missing('overview.levels.secundario')->has('overview.capacities', 0)
        ->where('restrictedLevels', true)->has('grades', 1)->where('history.total', 1));
    $this->get(route('education.secretary.index', ['q' => 'Restringido']))->assertInertia(fn (Assert $page) => $page->where('enrollments.total', 0));
    $this->get(route('education.secretary.index', ['level' => 'secundario', 'export' => 1]))->assertForbidden();
    $this->get(route('education.secretary.print-course', ['level' => 'secundario', 'grade' => 2]))->assertForbidden();
    $this->get(route('education.secretary.print-course', ['level' => 'primario', 'grade' => 3]))->assertInertia(fn (Assert $page) => $page->has('entries', 1));
    $this->getJson(route('education.secretary.check-dni', ['dni' => $this->entry->student_dni]))->assertExactJson(['exists' => false]);
    $this->get(route('education.secretary.print-student', $primary))->assertOk();
    $this->get(route('education.secretary.print-student', $unassigned))->assertForbidden();
    $this->get(route('education.secretary.print-student', $this->entry))->assertForbidden();
    $this->get(route('education.enrollment.preview-document', ['enrollment' => $this->entry, 'kind' => 'debt']))->assertForbidden();
    $this->get(route('education.enrollment.download', ['enrollment' => $this->entry, 'kind' => 'debt']))->assertForbidden();
    $this->post(route('education.secretary.note', $this->entry), ['note' => 'Bloqueado'])->assertForbidden();
    $this->post(route('education.secretary.review-payment', $this->entry))->assertForbidden();
    $this->post(route('education.secretary.review-document', ['enrollment' => $this->entry, 'kind' => 'debt']))->assertForbidden();
    $this->post(route('education.secretary.assign', $unassigned), ['level' => 'primario', 'grade' => 3])->assertForbidden();
    $this->get(route('admin.mail.index', 'escuela'))->assertForbidden();
    $this->patch(route('education.secretary.update', $primary), [
        'version' => $primary->editVersion(), 'confirmed' => '1', 'student_dni' => $primary->student_dni, 'guardian_dni' => $primary->guardian_dni,
        'level' => 'secundario', 'grade' => 2, 'contact' => ['student' => ['name' => 'Alumno Visible']],
    ])->assertForbidden();

    $content = $this->get(route('education.secretary.index', ['export' => 1]))->assertDownload('padron-2027.xlsx')->streamedContent();
    $file = tmpfile();
    fwrite($file, $content);
    $zip = new ZipArchive;
    expect($zip->open(stream_get_meta_data($file)['uri']))->toBeTrue();
    expect($zip->getFromName('xl/worksheets/sheet1.xml'))->toContain('Alumno Visible')->not->toContain('Alumno Restringido', 'Alumno Sin Nivel');
    $zip->close();
    fclose($file);

    $this->staff->update(['education_levels' => null]);
    $this->get($index)->assertInertia(fn (Assert $page) => $page->where('enrollments.total', 3)->where('restrictedLevels', false)->where('history.total', 3));
});

it('prevents staff from creating a presencial enrollment outside their levels', function () {
    $this->travelTo(now()->parse('2026-12-19'));
    $this->staff->update(['education_levels' => ['primario', 'inicial']]);
    $payload = [
        'student_name' => 'Estudiante Nuevo', 'student_dni' => '98123456', 'guardian_dni' => '32123456', 'guardian_phone' => '3834445555',
        'level' => 'secundario', 'grade' => 2, 'debt' => UploadedFile::fake()->create('constancia.pdf', 50, 'application/pdf'),
    ];
    $this->post(route('education.secretary.store'), $payload)->assertForbidden();
    $this->post(route('education.secretary.store'), [...$payload, 'level' => 'inicial', 'grade' => 4])->assertSessionHasNoErrors();
    $this->assertDatabaseHas('enrollments', ['student_dni' => '98123456', 'level' => 'inicial']);
});
