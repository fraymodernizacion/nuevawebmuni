<?php

namespace App\Http\Requests;

use App\Models\WorkshopProfile;
use App\Support\LocalDateTime;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EnrollWorkshopParticipantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('manage-workshops');
    }

    /** @return array<string,list<mixed>> */
    public function rules(): array
    {
        $isMinor = fn (): bool => $this->filled('birth')
            && validator($this->only('birth'), ['birth' => 'date_format:Y-m-d'])->passes()
            && WorkshopProfile::age($this->input('birth')) < 18;

        return [
            'name' => ['required', 'string', 'max:150'],
            'dni' => ['required', 'string', 'regex:/^[1-9][0-9]{6,7}$/'],
            'birth' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.LocalDateTime::today()->format('Y-m-d')],
            'responsible_name' => [Rule::excludeIf(fn (): bool => ! $isMinor()), 'required', 'string', 'max:150'],
            'responsible_dni' => [Rule::excludeIf(fn (): bool => ! $isMinor()), 'required', 'string', 'regex:/^[1-9][0-9]{6,7}$/', 'different:dni'],
            'relationship' => [Rule::excludeIf(fn (): bool => ! $isMinor()), 'required', 'string', 'max:80'],
            'phone' => ['required', 'string', 'regex:/^(?=(?:[^0-9]*[0-9]){6})[0-9 +()-]{6,40}$/'],
            'email' => ['nullable', 'email', 'max:200'],
            'address' => ['nullable', 'string', 'max:250'],
            'medical' => ['nullable', 'string', 'max:2000'],
            'emergency' => ['nullable', 'required_with:emergency_phone', 'string', 'max:150'],
            'emergency_phone' => ['nullable', 'required_with:emergency', 'string', 'regex:/^(?=(?:[^0-9]*[0-9]){6})[0-9 +()-]{6,40}$/'],
        ];
    }

    /** @return array<string,string> */
    public function attributes(): array
    {
        return [
            'name' => 'nombre y apellido',
            'dni' => 'DNI',
            'birth' => 'fecha de nacimiento',
            'responsible_name' => 'nombre del adulto responsable',
            'responsible_dni' => 'DNI del adulto responsable',
            'relationship' => 'vínculo',
            'phone' => 'teléfono de contacto',
            'email' => 'correo electrónico',
            'address' => 'domicilio',
            'medical' => 'información de salud',
            'emergency' => 'nombre del contacto de emergencia',
            'emergency_phone' => 'teléfono de emergencia',
        ];
    }

    /** @return array<string,string> */
    public function messages(): array
    {
        return [
            'dni.regex' => 'Ingresá el DNI sin puntos ni espacios.',
            'responsible_dni.regex' => 'Ingresá el DNI sin puntos ni espacios.',
            'responsible_dni.different' => 'Usá el DNI del adulto responsable.',
            'phone.regex' => 'Revisá el teléfono de contacto.',
            'emergency_phone.regex' => 'Revisá el teléfono de emergencia.',
        ];
    }
}
