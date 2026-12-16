<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;

class CitizenIdentity
{
    /** @return array{id: int, dni: string, name: string}|null */
    public static function verifiedTutor(Request $request): ?array
    {
        $user = $request->user();

        if (! $user instanceof User || $user->dni === null || ! $user->can('use-citizen-identity')) {
            return null;
        }

        return ['id' => $user->id, 'dni' => $user->dni, 'name' => $user->name];
    }

    public static function localLoginAvailable(Request $request): bool
    {
        return $request->user() === null
            && app()->isLocal()
            && config('education.local_login')
            && config('database.default') === 'sqlite'
            && in_array($request->ip(), ['127.0.0.1', '::1'], true);
    }
}
