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
        $user = $request->user();

        return Inertia::render('education/home', [
            'localLogin' => CitizenIdentity::localLoginAvailable($request),
            'miCatamarcaLogin' => $user === null && $provider->portalOrigin() !== null,
            'canEnroll' => $user?->can('use-citizen-identity') ?? false,
            'signedIn' => $user !== null,
            'preOpen' => $catalog->acceptsRegistrations('escuela') && $calendar->preEnrollmentOpen(),
            'paymentOpen' => $calendar->paymentOpen(),
        ]);
    }
}
