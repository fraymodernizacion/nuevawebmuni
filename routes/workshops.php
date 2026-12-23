<?php

use App\Http\Controllers\Admin\WorkshopAttendanceController;
use App\Http\Controllers\Admin\WorkshopController;
use App\Http\Controllers\CitizenAccessController;
use App\Http\Controllers\WorkshopCoverController;
use App\Http\Controllers\WorkshopRegistrationController;
use App\Http\Middleware\UseCitizenSession;
use Illuminate\Support\Facades\Route;

Route::get('talleres/portadas/{workshop}/{hash}', WorkshopCoverController::class)->where('hash', '[a-f0-9]{64}')->name('workshops.cover');

Route::prefix('talleres')->name('workshops.')->middleware(['cache.headers:private;no_store', 'inertia.encrypt', UseCitizenSession::class])->group(function (): void {
    Route::get('/', [WorkshopRegistrationController::class, 'index'])->name('index');
    Route::post('acceso-local', [CitizenAccessController::class, 'loginLocally'])->middleware('throttle:15,1')->name('local-login');
    Route::middleware(['can:use-citizen-identity', 'throttle:20,1,workshops'])->group(function (): void {
        Route::post('ficha', [WorkshopRegistrationController::class, 'review'])->name('review');
        Route::post('ficha/{profile}/usar', [WorkshopRegistrationController::class, 'reuse'])->whereNumber('profile')->name('reuse');
        Route::post('inscripciones', [WorkshopRegistrationController::class, 'enroll'])->name('enroll');
        Route::post('{workshop}/inscripcion', [WorkshopRegistrationController::class, 'store'])->name('store');
    });
});

Route::prefix('admin/talleres')->name('admin.workshops.')->middleware(['auth', 'verified', 'can:scan-workshop-attendance', 'cache.headers:private;no_store', 'inertia.encrypt'])->group(function (): void {
    Route::get('asistencia/{workshop?}', [WorkshopAttendanceController::class, 'index'])->name('scanner.index');
    Route::middleware('throttle:120,1,workshop-attendance')->group(function (): void {
        Route::post('{workshop}/asistencia/buscar', [WorkshopAttendanceController::class, 'search'])->name('scanner.search');
        Route::post('{workshop}/asistencia/consultar', [WorkshopAttendanceController::class, 'lookup'])->name('scanner.lookup');
        Route::post('{workshop}/asistencia', [WorkshopAttendanceController::class, 'store'])->name('attendance');
    });
});

Route::prefix('admin/talleres')->name('admin.workshops.')->middleware(['auth', 'verified', 'can:manage-workshops', 'cache.headers:private;no_store', 'inertia.encrypt'])->group(function (): void {
    Route::get('{workshop?}', [WorkshopController::class, 'index'])->name('index');
    Route::post('participante', [WorkshopController::class, 'participant'])->middleware('throttle:40,1')->name('participant');
    Route::post('/', [WorkshopController::class, 'store'])->name('store');
    Route::patch('{workshop}/visibilidad', [WorkshopController::class, 'visibility'])->name('visibility');
    Route::patch('{workshop}', [WorkshopController::class, 'update'])->name('update');
    Route::post('inscripciones/{registration}/credencial', [WorkshopController::class, 'credential'])->name('credential');
    Route::patch('inscripciones/{registration}/baja', [WorkshopController::class, 'cancel'])->name('cancel');
    Route::post('{workshop}/inscribir', [WorkshopController::class, 'enroll'])->name('enroll');
});
