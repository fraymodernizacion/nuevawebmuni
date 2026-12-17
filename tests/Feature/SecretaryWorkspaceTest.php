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
