<?php

use App\Models\Enrollment;
use App\Models\User;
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
