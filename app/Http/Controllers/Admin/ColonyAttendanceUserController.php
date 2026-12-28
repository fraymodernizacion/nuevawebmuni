<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ColonyAttendanceUserController extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        abort_unless($request->user()->isMunicipalStaff(), 403);

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'dni' => ['required', 'string', 'regex:/^[0-9]{7,8}$/D'],
            'colonies' => ['required', 'boolean'],
            'workshops' => ['required', 'boolean'],
        ], [
            'first_name.required' => 'Ingresá el nombre.',
            'last_name.required' => 'Ingresá el apellido.',
            'dni.required' => 'Ingresá el DNI.',
            'dni.regex' => 'Ingresá 7 u 8 dígitos, sin puntos.',
        ]);

        $permissions = array_filter([
            'colonies_attendance' => $request->boolean('colonies'),
            'workshops_attendance' => $request->boolean('workshops'),
        ]);

        if ($permissions === []) {
            throw ValidationException::withMessages(['colonies' => 'Seleccioná al menos un módulo de asistencia.']);
        }

        DB::transaction(function () use ($data, $permissions): void {
            $account = User::query()->createOrFirst(['dni' => $data['dni']], [
                'name' => $data['first_name'].' '.$data['last_name'],
                'email' => 'personal-'.Str::uuid().'@municipal.invalid',
                'password' => Str::random(64),
                'role' => 'staff',
                'active' => true,
                'module_permissions' => $permissions,
            ]);

            if ($account->wasRecentlyCreated) {
                return;
            }

            $account = User::query()->lockForUpdate()->findOrFail($account->id);

            if (! $account->active) {
                throw ValidationException::withMessages(['dni' => 'Ese DNI tiene una cuenta inactiva. Gestioná su reactivación desde Usuarios.']);
            }

            if ($account->role === 'citizen') {
                $account->update(['role' => 'staff', 'module_permissions' => $permissions]);

                return;
            }

            $account->update(['module_permissions' => $permissions + ($account->module_permissions ?? [])]);
        }, 3);

        Inertia::flash('colonyStatus', 'Acceso de asistencia habilitado. La persona ya puede ingresar con Mi Catamarca.');

        return to_route('admin.colonies.index');
    }
}
