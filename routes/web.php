<?php

use App\Http\Controllers\Admin\ComplaintAssignmentController;
use App\Http\Controllers\Admin\ComplaintController;
use App\Http\Controllers\Admin\ComplaintDashboardController;
use App\Http\Controllers\Admin\ComplaintInterventionController;
use App\Http\Controllers\Admin\ComplaintStatusController;
use App\Http\Controllers\Admin\IntakeConfigurationController;
use App\Http\Controllers\Admin\IntakeDashboardController;
use App\Http\Controllers\Admin\IntakeRequestController as AdminIntakeRequestController;
use App\Http\Controllers\Admin\InventoryController;
use App\Http\Controllers\Admin\InventoryLabelController;
use App\Http\Controllers\Admin\InventoryQrMovementController;
use App\Http\Controllers\Admin\MunicipalAreaController;
use App\Http\Controllers\Admin\MunicipalMailController;
use App\Http\Controllers\Admin\NewsController;
use App\Http\Controllers\Admin\OfficialBulletinController;
use App\Http\Controllers\Admin\ProcedureController;
use App\Http\Controllers\Admin\ProcurementController;
use App\Http\Controllers\Admin\RoutePlanningController;
use App\Http\Controllers\Admin\UserManagementController;
use App\Http\Controllers\Admin\WebsiteController;
use App\Http\Controllers\CitizenAccessController;
use App\Http\Controllers\CrewWorkController;
use App\Http\Controllers\IntakeDepartmentWorkController;
use App\Http\Controllers\InventoryQrController;
use App\Http\Controllers\PublicComplaintController;
use App\Http\Controllers\PublicIntakeRequestController;
use App\Http\Middleware\EnsureCitizenModuleEnabled;
use App\Http\Middleware\UseCitizenSession;
use App\Models\NewsArticle;
use App\Services\CitizenModules;
use App\Services\EducationCalendar;
use App\Services\ProcedureCatalog;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::redirect('/index.html', '/', 301);
Route::get('/', function (ProcedureCatalog $catalog, EducationCalendar $calendar) {
    if (request()->getHost() === config('colonies.domain')) {
        return to_route('colonies.index');
    }

    return Inertia::render('home', [
        'procedures' => $catalog->publicProcedures($calendar),
        'directory' => $catalog->directory(),
        'news' => NewsArticle::visible()->where('featured', true)->latest('publish_at')->latest('id')->limit(3)->get()->map->summaryCard(),
    ]);
})->name('home');
Route::inertia('/sepelio-san-jose', 'sepelio')->name('sepelio');
Route::get('/sitio/imagenes/{section}/{file}', [WebsiteController::class, 'photo'])->where('file', '[a-zA-Z0-9]+[.](jpg|jpeg|png|webp)')->name('website.photo');
Route::get('/noticias', [NewsController::class, 'archive'])->name('news.index');
Route::get('/noticias/{article:slug}', [NewsController::class, 'show'])->name('news.show');
Route::get('/noticias/{article:slug}/fotos/{photo}', [NewsController::class, 'photo'])->name('news.photo');
Route::get('/contrataciones', [ProcurementController::class, 'archive'])->name('procurements.index');
Route::get('/contrataciones/{procurement}/documentos/{kind}', [ProcurementController::class, 'document'])->name('procurements.document');
Route::get('/boletin', [OfficialBulletinController::class, 'archive'])->name('boletin');
Route::get('/boletin/{bulletin}/pdf', [OfficialBulletinController::class, 'document'])->name('bulletin.document');
Route::get('/gabinete', [MunicipalAreaController::class, 'directory'])->name('cabinet');
Route::get('/gabinete/{area}/foto', [MunicipalAreaController::class, 'photo'])->name('cabinet.photo');
Route::middleware(['auth', 'verified'])->prefix('admin')->name('admin.')->group(function (): void {
    Route::middleware('can:manage-website')->prefix('sitio-web')->name('website.')->controller(WebsiteController::class)->group(function (): void {
        Route::get('/', 'index')->name('index');
        Route::post('/{section}', 'save')->name('save');
    });
    Route::middleware('can:manage-organization')->prefix('organigrama')->name('organization.')->controller(MunicipalAreaController::class)->group(function (): void {
        Route::get('/', 'index')->name('index');
        Route::post('/', 'store')->name('store');
        Route::patch('/{area}', 'update')->name('update');
    });
    Route::middleware('can:manage-news')->prefix('noticias')->name('news.')->controller(NewsController::class)->group(function (): void {
        Route::get('/', 'index')->name('index');
        Route::get('/nueva', 'create')->name('create');
        Route::get('/{article}/editar', 'edit')->name('edit');
        Route::post('/', 'store')->name('store');
        Route::patch('/{article}', 'update')->name('update');
    });
    Route::middleware('can:manage-procurements')->prefix('contrataciones')->name('procurements.')->controller(ProcurementController::class)->group(function (): void {
        Route::get('/', 'index')->name('index');
        Route::post('/', 'store')->name('store');
        Route::patch('/{procurement}', 'update')->name('update');
    });
    Route::middleware('can:manage-bulletins')->prefix('boletines')->name('bulletins.')->controller(OfficialBulletinController::class)->group(function (): void {
        Route::get('/', 'index')->name('index');
        Route::post('/', 'store')->name('store');
        Route::patch('/{bulletin}', 'update')->name('update');
    });
});
Route::inertia('/juzgado-faltas', 'juzgado-faltas')->name('juzgado-faltas');
Route::inertia('/rentas', 'rentas')->name('rentas');

Route::middleware('cache.headers:private;no_store')->name('citizen.')->group(function (): void {
    Route::middleware(UseCitizenSession::class)->group(function (): void {
        Route::get('/tramites', [CitizenAccessController::class, 'portal'])->middleware('inertia.encrypt')->name('portal');
        Route::get('/tramites/ingresar', [CitizenAccessController::class, 'redirectToProvider'])->middleware('throttle:15,1,mi-catamarca-login')->block()->name('login');
        Route::post('/tramites/salir', [CitizenAccessController::class, 'logout'])->middleware('auth')->block()->name('logout');
    });
    Route::get('/callback', [CitizenAccessController::class, 'callback'])->middleware('throttle:30,1,mi-catamarca-callback')->block(25)->name('callback');
});

Route::get('/ingresar/mi-catamarca', [CitizenAccessController::class, 'redirectStaffToProvider'])
    ->middleware(['cache.headers:private;no_store', 'throttle:15,1,mi-catamarca-login'])
    ->block()
    ->name('login.mi-catamarca');

Route::get('/reclamos/recibido/{complaint}', [PublicComplaintController::class, 'received'])->name('complaints.public.received');
Route::get('/reclamos/seguimiento/{complaint}', [PublicComplaintController::class, 'publicStatus'])
    ->middleware('signed')
    ->name('complaints.public.status');
Route::get('/reclamos/consultar', [PublicComplaintController::class, 'trackCreate'])->middleware(EnsureCitizenModuleEnabled::class.':tracking')->name('complaints.public.track');
Route::post('/reclamos/consultar', [PublicComplaintController::class, 'track'])->middleware(EnsureCitizenModuleEnabled::class.':tracking')->name('complaints.public.track.submit');
Route::redirect('/reclamos/alumbrado', '/reclamos/alumbrado-publico');
Route::get('/reclamos/{category:slug}', [PublicComplaintController::class, 'create'])->middleware(EnsureCitizenModuleEnabled::class.':lighting')->name('complaints.public.create');
Route::post('/reclamos/{category:slug}', [PublicComplaintController::class, 'store'])->middleware(EnsureCitizenModuleEnabled::class.':lighting')->name('complaints.public.store');

Route::get('/mesa-de-entrada', [PublicIntakeRequestController::class, 'index'])->middleware(EnsureCitizenModuleEnabled::class.':intake')->name('intake.public.index');
Route::get('/mesa-de-entrada/consultar', [PublicIntakeRequestController::class, 'trackCreate'])->middleware(EnsureCitizenModuleEnabled::class.':tracking')->name('intake.public.track');
Route::post('/mesa-de-entrada/consultar', [PublicIntakeRequestController::class, 'track'])
    ->middleware('throttle:20,1,intake-tracking')
    ->middleware(EnsureCitizenModuleEnabled::class.':tracking')->name('intake.public.track.submit');
Route::get('/mesa-de-entrada/consultar/{code}', [PublicIntakeRequestController::class, 'status'])
    ->middleware('cache.headers:private;no_store')
    ->name('intake.public.status');
Route::get('/mesa-de-entrada/acceso/{code}', [PublicIntakeRequestController::class, 'mailAccess'])
    ->middleware('cache.headers:private;no_store')
    ->name('intake.public.mail-access');
Route::get('/mesa-de-entrada/consultar/{code}/respuesta/{attachment}', [PublicIntakeRequestController::class, 'downloadResponse'])
    ->middleware('cache.headers:private;no_store')
    ->name('intake.public.response.download');
Route::post('/mesa-de-entrada/consultar/{code}/documentacion', [PublicIntakeRequestController::class, 'storeDocumentation'])
    ->middleware('throttle:10,1,intake-documentation')
    ->name('intake.public.documentation.store');
Route::get('/mesa-de-entrada/recibido/{intakeRequest}', [PublicIntakeRequestController::class, 'received'])->middleware('signed')->name('intake.public.received');
Route::get('/mesa-de-entrada/solicitudes/{type:slug}', [PublicIntakeRequestController::class, 'create'])->middleware(EnsureCitizenModuleEnabled::class.':intake')->name('intake.public.create');
Route::post('/mesa-de-entrada/solicitudes/{type:slug}', [PublicIntakeRequestController::class, 'store'])->middleware(EnsureCitizenModuleEnabled::class.':intake')->name('intake.public.store');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('mesa-de-entrada/adjuntos/{attachment}', [IntakeDepartmentWorkController::class, 'downloadAttachment'])->name('intake.attachments.download');

    Route::get('dashboard', function () {
        $user = request()->user();

        return to_route(match (true) {
            $user->canUseCrewWork() => 'crew.work.index',
            $user->can('manage-colonies') => 'admin.colonies.index',
            $user->can('view-colony-roster') && ! $user->hasAnyModulePermission(['colonies_attendance']) => 'admin.colonies.roster',
            $user->can('manage-workshops') => 'admin.workshops.index',
            $user->can('manage-tourism') => 'tourism.admin',
            $user->can('manage-education') => 'education.secretary.index',
            $user->canUseIntakeManagement() => 'admin.intake.index',
            $user->canUseIntakeDepartmentPanel() => 'intake.department.index',
            $user->can('scan-colony-attendance') => 'admin.colonies.scanner.index',
            $user->can('scan-workshop-attendance') => 'admin.workshops.scanner.index',
            $user->can('manage-organization') => 'admin.organization.index',
            $user->can('manage-bulletins') => 'admin.bulletins.index',
            $user->can('manage-procurements') => 'admin.procurements.index',
            $user->can('manage-news') => 'admin.news.index',
            $user->role === 'staff' && $user->canManageUsers() => 'admin.users.index',
            $user->role === 'staff' && $user->canManageInventory() => 'admin.inventory.index',
            $user->role === 'staff' && $user->canConfigureIntake() => 'admin.intake.configuration',
            $user->role === 'staff' => 'profile.edit',
            default => 'admin.complaints.dashboard',
        });
    })->name('dashboard');

    Route::get('i/{code}', [InventoryQrController::class, 'show'])
        ->where('code', '[A-Za-z0-9\-]+')
        ->name('inventory.qr.show');
    Route::post('i/{code}/movimientos', [InventoryQrController::class, 'store'])
        ->where('code', '[A-Za-z0-9\-]+')
        ->name('inventory.qr.movements.store');
    Route::post('i/{code}/devoluciones', [InventoryQrController::class, 'storeReturn'])
        ->where('code', '[A-Za-z0-9\-]+')
        ->name('inventory.qr.returns.store');
    Route::get('inventario/qr/{code}', [InventoryQrController::class, 'show'])
        ->where('code', '[A-Za-z0-9\-]+')
        ->name('inventory.qr.legacy.show');

    Route::prefix('admin/reclamos')->name('admin.complaints.')->group(function () {
        Route::get('dashboard', ComplaintDashboardController::class)->name('dashboard');
        Route::get('planificacion', [RoutePlanningController::class, 'index'])->name('planning');
        Route::post('planificacion/recorridos', [RoutePlanningController::class, 'store'])->name('planning.routes.store');
        Route::post('asignacion-masiva', [ComplaintAssignmentController::class, 'bulk'])->name('bulk_assign');
        Route::get('/', [ComplaintController::class, 'index'])->name('index');
        Route::get('{complaint}', [ComplaintController::class, 'show'])->name('show');
        Route::patch('{complaint}/vecino', [ComplaintController::class, 'updateNeighbor'])->name('neighbor.update');
        Route::post('{complaint}/asignar', [ComplaintAssignmentController::class, 'store'])->name('assign');
        Route::patch('{complaint}/estado', [ComplaintStatusController::class, 'update'])->name('status.update');
        Route::post('{complaint}/intervenciones', [ComplaintInterventionController::class, 'store'])->name('interventions.store');
    });

    Route::prefix('admin/inventario')->name('admin.inventory.')->group(function () {
        Route::get('/', [InventoryController::class, 'index'])->name('index');
        Route::redirect('probar-qr', 'movimiento-qr');
        Route::get('movimiento-qr', InventoryQrMovementController::class)->name('qr_movement');
        Route::get('etiquetas', [InventoryLabelController::class, 'index'])->name('labels.index');
        Route::get('etiquetas/imprimir', [InventoryLabelController::class, 'printBatch'])->name('labels.print');
        Route::get('crear', [InventoryController::class, 'create'])->name('create');
        Route::post('/', [InventoryController::class, 'store'])->name('store');
        Route::get('{inventoryItem}', [InventoryController::class, 'show'])->name('show');
        Route::get('{inventoryItem}/editar', [InventoryController::class, 'edit'])->name('edit');
        Route::patch('{inventoryItem}', [InventoryController::class, 'update'])->name('update');
    });

    Route::prefix('admin/tramites')->name('admin.procedures.')->middleware('can:manage-procedure-catalog')->group(function (): void {
        Route::get('/', [ProcedureController::class, 'index'])->name('index');
        Route::patch('modulos/{module}', [ProcedureController::class, 'visibility'])->whereIn('module', CitizenModules::KEYS)->name('visibility');
        Route::post('mesa-de-entrada/tramites', [ProcedureController::class, 'storeIntake'])->name('store');
        Route::patch('mesa-de-entrada/categorias/{type}', [ProcedureController::class, 'updateIntakeType'])->name('intake-types.update');
        Route::patch('mesa-de-entrada/tramites/{subtype}', [ProcedureController::class, 'updateIntakeSubtype'])->name('intake-subtypes.update');
        Route::patch('{procedure}', [ProcedureController::class, 'update'])->whereIn('procedure', array_keys(ProcedureCatalog::LABELS))->name('update');
    });

    Route::prefix('admin/usuarios')->name('admin.users.')->group(function () {
        Route::get('/', [UserManagementController::class, 'index'])->name('index');
        Route::post('/', [UserManagementController::class, 'store'])->name('store');
        Route::patch('{user}', [UserManagementController::class, 'update'])->name('update');
    });

    Route::prefix('admin/mesa-de-entrada')->name('admin.intake.')->group(function () {
        Route::get('/', [AdminIntakeRequestController::class, 'index'])->name('index');
        Route::get('dashboard', IntakeDashboardController::class)->name('dashboard');
        Route::get('configuracion', [IntakeConfigurationController::class, 'index'])->name('configuration');
        Route::post('configuracion/areas', [IntakeConfigurationController::class, 'storeDepartment'])->name('configuration.departments.store');
        Route::patch('configuracion/areas/{intakeDepartment}', [IntakeConfigurationController::class, 'updateDepartment'])->name('configuration.departments.update');
        Route::post('configuracion/tipos-asistencia', [IntakeConfigurationController::class, 'storeAssistanceType'])->name('configuration.assistance-types.store');
        Route::patch('configuracion/tipos-asistencia/{intakeAssistanceType}', [IntakeConfigurationController::class, 'updateAssistanceType'])->name('configuration.assistance-types.update');
        Route::get('notificaciones', [AdminIntakeRequestController::class, 'notifications'])->name('notifications');
        Route::patch('notificaciones/marcar-leidas', [AdminIntakeRequestController::class, 'markNotificationsAsRead'])->name('notifications.mark-read');
        Route::patch('notificaciones/{intakeDerivationHistory}/marcar-leida', [AdminIntakeRequestController::class, 'markNotificationAsRead'])->name('notifications.mark-one-read');
        Route::get('{intakeRequest}', [AdminIntakeRequestController::class, 'show'])->name('show');
        Route::post('{intakeRequest}/derivaciones', [AdminIntakeRequestController::class, 'storeDerivations'])->name('derivations.store');
        Route::patch('{intakeRequest}/estado', [AdminIntakeRequestController::class, 'updateStatus'])->name('status.update');
    });

    Route::prefix('area/mesa-de-entrada')->name('intake.department.')->group(function () {
        Route::get('/', [IntakeDepartmentWorkController::class, 'index'])->name('index');
        Route::get('derivaciones/{intakeDerivation}', [IntakeDepartmentWorkController::class, 'show'])->name('show');
        Route::patch('derivaciones/{intakeDerivation}', [IntakeDepartmentWorkController::class, 'update'])->name('update');
    });

    Route::get('cuadrilla/mis-trabajos', [CrewWorkController::class, 'index'])->name('crew.work.index');
    Route::patch('cuadrilla/recorridos/{workRoute}/finalizar', [CrewWorkController::class, 'finish'])->name('crew.work.routes.finish');
    Route::get('cuadrilla/reclamos/{complaint}', [CrewWorkController::class, 'show'])->name('crew.work.show');
});

Route::prefix('admin/correos/{module}')->name('admin.mail.')->middleware(['auth', 'verified', 'cache.headers:private;no_store', 'inertia.encrypt'])
    ->whereIn('module', ['escuela', 'colonias', 'talleres', 'mesa'])->group(function (): void {
        Route::get('/', [MunicipalMailController::class, 'index'])->name('index');
        Route::patch('{key}', [MunicipalMailController::class, 'update'])->name('update');
    });

require __DIR__.'/colonies.php';
require __DIR__.'/education.php';
require __DIR__.'/workshops.php';
require __DIR__.'/tourism.php';
require __DIR__.'/settings.php';
