<?php

use App\Http\Controllers\TourismController;
use App\Services\TourismGuide;
use Illuminate\Support\Facades\Route;

Route::prefix('turismo')->name('tourism.')->group(function (): void {
    Route::get('/', [TourismController::class, 'index'])->name('index');
    Route::get('gps-test', [TourismController::class, 'index'])->name('gps');
    Route::get('uploads/{name}', [TourismController::class, 'uploaded'])
        ->where('name', '[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)')->name('uploaded');
    Route::get('api/health', fn () => response()->json(['status' => 'ok']))->name('health');
    Route::get('api/auth/me', [TourismController::class, 'identity'])->name('identity');
    Route::get('api/{section}', [TourismController::class, 'section'])
        ->whereIn('section', array_keys(TourismGuide::SECTIONS))->name('section');
    Route::post('api/routes/estimate', [TourismController::class, 'estimate'])->middleware('throttle:30,1')->name('estimate');
    Route::post('api/uso/registrar', [TourismController::class, 'visit'])->middleware('throttle:60,1')->name('visit');

    Route::middleware(['auth', 'verified', 'can:manage-tourism', 'cache.headers:private;no_store'])->group(function (): void {
        Route::get('admin', [TourismController::class, 'index'])->name('admin');
        Route::post('api/{section}', [TourismController::class, 'save'])
            ->whereIn('section', array_keys(TourismGuide::SECTIONS))->name('save');
        Route::post('api/upload', [TourismController::class, 'upload'])->middleware('throttle:30,1')->name('upload');
        Route::get('api/uso/resumen', [TourismController::class, 'statistics'])->name('statistics');
        Route::post('api/uso/reiniciar', [TourismController::class, 'resetStatistics'])->name('reset-statistics');
    });
});
