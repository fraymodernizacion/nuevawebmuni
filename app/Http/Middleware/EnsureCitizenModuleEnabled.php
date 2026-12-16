<?php

namespace App\Http\Middleware;

use App\Services\CitizenModules;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCitizenModuleEnabled
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string $module): Response
    {
        abort_unless(CitizenModules::visibility()[$module] ?? false, 404);

        return $next($request);
    }
}
