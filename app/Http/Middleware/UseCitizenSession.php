<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class UseCitizenSession
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $defaultGuard = Auth::getDefaultDriver();

        if ($request->user() !== null || ! Auth::guard('citizen')->check()) {
            return $next($request);
        }

        Auth::shouldUse('citizen');

        try {
            return $next($request);
        } finally {
            Auth::shouldUse($defaultGuard);
        }
    }
}
