<?php

use App\Http\Controllers\CitizenAccessController;
use App\Http\Controllers\EnrollmentController;
use App\Http\Controllers\SchoolAccessController;
use App\Http\Controllers\SecretaryController;
use App\Http\Middleware\UseCitizenSession;
use Illuminate\Support\Facades\Route;

Route::prefix('escuela-municipal')->name('education.')->middleware('cache.headers:private;no_store')->group(function (): void {
    Route::get('/', [SchoolAccessController::class, 'index'])->middleware(UseCitizenSession::class)->name('index');
    Route::post('acceso-local', [CitizenAccessController::class, 'loginLocally'])
        ->middleware(['throttle:15,1', 'inertia.encrypt'])->name('local-login');

    Route::middleware('inertia.encrypt')->group(function (): void {
        Route::prefix('inscripciones')->name('enrollment.')->middleware([UseCitizenSession::class, 'can:use-citizen-identity'])->group(function (): void {
            Route::get('/', [EnrollmentController::class, 'index'])->name('index');
            Route::post('{enrollment:reference}/preinscripcion', [EnrollmentController::class, 'submit'])->name('submit');
            Route::post('{enrollment:reference}/libre-deuda', [EnrollmentController::class, 'replaceDebt'])->name('replace-debt');
            Route::post('{enrollment:reference}/pago', [EnrollmentController::class, 'payment'])->name('payment');
            Route::post('{enrollment:reference}/modalidad', [EnrollmentController::class, 'choose'])->name('choose');
        });

        Route::middleware([UseCitizenSession::class, 'auth'])->group(function (): void {
            Route::get('inscripciones/{enrollment:reference}/documento/{kind}', [EnrollmentController::class, 'download'])
                ->whereIn('kind', ['debt', 'payment'])->name('enrollment.download');
            Route::get('inscripciones/{enrollment:reference}/documento/{kind}/vista-previa', [EnrollmentController::class, 'previewDocument'])
                ->whereIn('kind', ['debt', 'payment'])->name('enrollment.preview-document');
        });

        Route::prefix('secretaria')->name('secretary.')->middleware(['auth', 'verified', 'can:manage-education'])->group(function (): void {
            Route::get('/', [SecretaryController::class, 'index'])->name('index');
            Route::get('verificar-dni', [SecretaryController::class, 'checkDni'])->name('check-dni');
            Route::get('planillas/curso', [SecretaryController::class, 'printCourse'])->name('print-course');
            Route::get('{enrollment:reference}/planilla', [SecretaryController::class, 'printStudent'])->middleware('can:manage,enrollment')->name('print-student');
            Route::patch('{enrollment:reference}/ficha', [SecretaryController::class, 'update'])->middleware('can:manage,enrollment')->name('update');
            Route::post('{enrollment:reference}/nota', [SecretaryController::class, 'note'])->middleware('can:manage,enrollment')->name('note');
            Route::post('{enrollment:reference}/documentos/{kind}', [SecretaryController::class, 'reviewDocument'])->whereIn('kind', ['debt', 'payment'])->middleware('can:manage,enrollment')->name('review-document');
            Route::post('presencial', [SecretaryController::class, 'store'])->name('store');
            Route::post('{enrollment:reference}/asignacion', [SecretaryController::class, 'assign'])->middleware('can:manage,enrollment')->name('assign');
            Route::post('{enrollment:reference}/revision-pago', [SecretaryController::class, 'reviewPayment'])->middleware('can:manage,enrollment')->name('review-payment');
        });
    });
});
