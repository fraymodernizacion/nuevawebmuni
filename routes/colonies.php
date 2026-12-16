<?php

use App\Http\Controllers\Admin\ColonyAttendanceScannerController;
use App\Http\Controllers\Admin\ColonyController;
use App\Http\Controllers\CitizenAccessController;
use App\Http\Controllers\ColonyFormDraftController;
use App\Http\Controllers\ColonyRegistrationController;
use App\Http\Controllers\ColonyRenewalController;
use App\Http\Middleware\UseCitizenSession;
use Illuminate\Support\Facades\Route;

Route::prefix('colonias')->name('colonies.')->middleware(['cache.headers:private;no_store', UseCitizenSession::class])->group(function (): void {
    Route::get('/', [ColonyRegistrationController::class, 'index'])->name('index');
    Route::post('acceso-local', [CitizenAccessController::class, 'loginLocally'])
        ->middleware('throttle:15,1')->name('local-login');
    Route::post('reinscripcion/verificar', [ColonyRenewalController::class, 'verify'])->middleware('throttle:10,10,colonies-verify-dni')->block()->name('verify-renewal');
    Route::post('reinscripcion/cerrar', [ColonyRenewalController::class, 'clear'])->block()->name('clear-renewal');
    Route::put('borrador', [ColonyFormDraftController::class, 'update'])->middleware('throttle:120,1,colony-draft')->name('save-draft');
    Route::post('/', [ColonyRegistrationController::class, 'store'])->middleware('throttle:10,1,colonies-registration')->name('store');
});

Route::prefix('admin/colonias/escaner')->name('admin.colonies.scanner.')
    ->middleware(['auth', 'verified', 'can:scan-colony-attendance', 'cache.headers:private;no_store'])
    ->group(function (): void {
        Route::get('/', [ColonyAttendanceScannerController::class, 'index'])->name('index');
        Route::middleware('throttle:120,1,colonies-scan')->group(function (): void {
            Route::post('buscar', [ColonyAttendanceScannerController::class, 'lookup'])->name('lookup');
            Route::post('registrar', [ColonyAttendanceScannerController::class, 'store'])->name('store');
        });
    });

Route::prefix('admin/colonias')->name('admin.colonies.')
    ->middleware(['auth', 'verified', 'can:manage-colonies', 'cache.headers:private;no_store'])
    ->group(function (): void {
        Route::get('/', [ColonyController::class, 'index'])->name('index');
        Route::patch('temporada', [ColonyController::class, 'settings'])->name('settings');
        Route::get('exportar', [ColonyController::class, 'export'])->name('download');
        Route::get('credenciales', [ColonyController::class, 'credentials'])->name('credentials');
        Route::get('inscribir', [ColonyController::class, 'create'])->name('create');
        Route::post('inscribir', [ColonyController::class, 'store'])->name('store');
        Route::get('{colonyRegistration}/editar', [ColonyController::class, 'edit'])->name('edit');
        Route::patch('{colonyRegistration}', [ColonyController::class, 'update'])->name('update');
        Route::patch('{colonyRegistration}/jornada', [ColonyController::class, 'assign'])->name('assign');
        Route::put('{colonyRegistration}/asistencia', [ColonyController::class, 'attendance'])->name('attendance');
    });
