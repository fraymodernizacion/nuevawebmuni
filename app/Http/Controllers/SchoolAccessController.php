<?php

namespace App\Http\Controllers;

use App\Services\EducationCalendar;
use App\Services\MiCatamarca;
use App\Services\ProcedureCatalog;
use App\Support\CitizenIdentity;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SchoolAccessController extends Controller
{
    public function index(Request $request, EducationCalendar $calendar, MiCatamarca $provider, ProcedureCatalog $catalog): Response
    {
        return Inertia::render('education/home', [
            'localLogin' => CitizenIdentity::localLoginAvailable($request),
            'miCatamarcaLogin' => $request->user() === null && $provider->portalOrigin() !== null,
            'canEnroll' => $request->user()?->can('use-citizen-identity') ?? false,
            'canManageEducation' => $request->user()?->can('manage-education') ?? false,
            'preOpen' => $catalog->acceptsRegistrations('escuela') && $calendar->preEnrollmentOpen(),
            'paymentOpen' => $calendar->paymentOpen(),
        ]);
    }
}
