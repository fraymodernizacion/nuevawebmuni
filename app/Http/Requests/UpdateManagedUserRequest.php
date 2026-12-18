<?php

namespace App\Http\Requests;

use App\Models\Enrollment;
use App\Models\User;
use App\Support\UserModules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateManagedUserRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->canManageUsers() ?? false;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'dni' => $this->normalizedDni(),
            'active' => $this->boolean('active', true),
            'module_permissions' => UserModules::normalize((array) $this->input('module_permissions', [])),
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $managedUser = $this->route('user');
        $managedUserId = $managedUser instanceof User ? $managedUser->id : null;

        return [
            'name' => ['required', 'string', 'max:255'],
            'dni' => [filled($managedUser?->dni) ? 'required' : 'nullable', 'digits_between:7,8', Rule::unique(User::class)->ignore($managedUserId)],
            'role' => ['required', Rule::in($this->allowedRoles())],
            'active' => ['boolean'],
            'education_levels' => ['sometimes', 'nullable', 'array', 'list', 'min:1'],
            'education_levels.*' => ['required', 'string', 'distinct', Rule::in(array_keys(Enrollment::GRADES))],
            'module_permissions' => ['array'],
            'module_permissions.*' => ['boolean'],
            'primary_crew_id' => ['nullable', Rule::exists('crews', 'id')],
            'intake_department_id' => ['nullable', Rule::exists('intake_departments', 'id')],
        ];
    }

    /** @return list<string> */
    private function allowedRoles(): array
    {
        $roles = ['staff', 'admin', 'operator', 'crew', 'intake_department', 'warehouse_manager', 'colony_instructor'];

        return $this->user()->isSuperAdmin() ? [...$roles, 'superadmin'] : $roles;
    }

    private function normalizedDni(): mixed
    {
        $dni = $this->input('dni');

        if (! is_string($dni)) {
            return $dni;
        }

        $normalized = preg_replace('/[.\s-]+/u', '', $dni);

        return $normalized === '' ? null : $normalized;
    }
}
