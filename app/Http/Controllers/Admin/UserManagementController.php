<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreManagedUserRequest;
use App\Http\Requests\UpdateManagedUserRequest;
use App\Models\Crew;
use App\Models\IntakeDepartment;
use App\Models\User;
use App\Support\UserModules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserManagementController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->canManageUsers(), 403);

        return Inertia::render('admin/users/index', [
            'users' => User::query()->where('role', '!=', 'citizen')
                ->with(['primaryCrew:id,name,code', 'intakeDepartment:id,name'])
                ->orderBy('name')
                ->get()
                ->map(fn (User $user): array => $this->serializeUser($user))
                ->values(),
            'options' => [
                'roles' => array_values(array_filter($this->roleOptions(), fn (array $role): bool => $role['value'] !== 'superadmin' || $request->user()->isSuperAdmin())),
                'modules' => collect(UserModules::labels())
                    ->map(fn (string $label, string $key): array => ['key' => $key, 'label' => $label])
                    ->values(),
                'crews' => Crew::where('active', true)->orderBy('name')->get(['id', 'code', 'name']),
                'intakeDepartments' => IntakeDepartment::where('active', true)->orderBy('name')->get(['id', 'name']),
            ],
        ]);
    }

    public function store(StoreManagedUserRequest $request): RedirectResponse
    {
        $data = $this->userData($request->validated());
        $this->authorizeEducationScope($request->user(), $data);

        DB::transaction(function () use ($request, $data): void {
            $account = User::query()->createOrFirst(['dni' => $data['dni']], [
                ...$data,
                'email' => 'personal-'.Str::uuid().'@municipal.invalid',
                'password' => Str::random(64),
            ]);
            if ($account->wasRecentlyCreated) {
                return;
            }
            $account = User::query()->lockForUpdate()->findOrFail($account->id);
            if ($account->isMunicipalStaff()) {
                throw ValidationException::withMessages(['dni' => 'Ese DNI ya tiene acceso municipal. Buscalo en el listado para editarlo.']);
            }
            if (! $request->boolean('promote_citizen')) {
                throw ValidationException::withMessages(['promote_citizen' => 'Este DNI ya tiene una cuenta ciudadana. Confirmá si querés habilitarle también el acceso municipal.']);
            }

            $account->update($data);
        }, 3);

        return back()->with('success', 'Usuario creado correctamente.');
    }

    public function update(UpdateManagedUserRequest $request, User $user): RedirectResponse
    {
        abort_unless($user->isMunicipalStaff(), 404);
        abort_if($user->isSuperAdmin() && ! $request->user()->isSuperAdmin(), 403);
        if ($user->is($request->user()) && ! $request->boolean('active')) {
            throw ValidationException::withMessages(['active' => 'No podés desactivar tu propio usuario.']);
        }
        if ($user->is($request->user()) && $user->isSuperAdmin() && $request->validated('role') !== 'superadmin') {
            throw ValidationException::withMessages(['role' => 'No podés quitarte el rol de superadmin.']);
        }

        $data = $this->userData($request->validated());
        $this->authorizeEducationScope($request->user(), $data + ['education_levels' => $user->education_levels]);
        $user->update($data);

        return back()->with('success', 'Usuario actualizado correctamente.');
    }

    /** @param array<string,mixed> $data */
    private function authorizeEducationScope(User $actor, array $data): void
    {
        $scope = $actor->educationLevelScope();
        if ($scope === null || ! ($data['module_permissions']['education_management'] ?? false)) {
            return;
        }

        $levels = $data['education_levels'] ?? null;
        if ($levels === null || array_diff($levels, $scope) !== []) {
            throw ValidationException::withMessages(['education_levels' => 'Solo podés otorgar acceso a los niveles que administrás.']);
        }
    }

    /**
     * @return array<int, array<string, string>>
     */
    private function roleOptions(): array
    {
        return [
            ['value' => 'superadmin', 'label' => 'Superadmin'],
            ['value' => 'admin', 'label' => 'Administrador'],
            ['value' => 'staff', 'label' => 'Personal por módulos'],
            ['value' => 'operator', 'label' => 'Operador'],
            ['value' => 'crew', 'label' => 'Cuadrilla'],
            ['value' => 'intake_department', 'label' => 'Área de mesa de entrada'],
            ['value' => 'warehouse_manager', 'label' => 'Depósito'],
            ['value' => 'colony_instructor', 'label' => 'Profesor de Colonias'],
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function userData(array $validated): array
    {
        return Arr::only($validated, [
            'name',
            'dni',
            'role',
            'active',
            'module_permissions',
            'education_levels',
            'primary_crew_id',
            'intake_department_id',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'dni' => $user->dni,
            'role' => $user->role,
            'active' => $user->active,
            'module_permissions' => UserModules::normalize($user->module_permissions),
            'education_levels' => $user->educationLevelScope(),
            'primary_crew_id' => $user->primary_crew_id,
            'intake_department_id' => $user->intake_department_id,
            'primary_crew' => $user->primaryCrew,
            'intake_department' => $user->intakeDepartment,
            'created_at' => $user->created_at?->toISOString(),
        ];
    }
}
