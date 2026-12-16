<?php

namespace App\Http\Controllers;

use App\Services\MiCatamarca;
use App\Support\CitizenIdentity;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SchoolAccessController extends Controller
{
    public function index(Request $request, MiCatamarca $provider): Response
    {
        $user = $request->user();

        return Inertia::render('education/home', [
            'localLogin' => CitizenIdentity::localLoginAvailable($request),
            'miCatamarcaLogin' => $user === null && $provider->portalOrigin() !== null,
            'canEnroll' => $user?->can('use-citizen-identity') ?? false,
            'signedIn' => $user !== null,
        ]);
    }
}
