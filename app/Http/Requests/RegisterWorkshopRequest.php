<?php

namespace App\Http\Requests;

use App\Models\WorkshopProfile;
use App\Support\LocalDateTime;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class RegisterWorkshopRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('use-citizen-identity');
    }

    /** @return array<string,list<string>> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'dni' => ['required', 'regex:/^[1-9][0-9]{6,7}$/'],
            'birth' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.LocalDateTime::today()->format('Y-m-d')],
            'address' => ['required', 'string', 'max:250'],
            'phone' => ['required', 'string', 'max:40', 'regex:/^(?=(?:[^0-9]*[0-9]){6})[0-9 +()-]{6,40}$/'],
            'email' => ['nullable', 'email', 'max:200'],
            'relationship' => ['nullable', 'string', 'max:80'],
            'emergency' => ['required', 'string', 'max:150'],
            'emergency_phone' => ['required', 'string', 'regex:/^(?=(?:[^0-9]*[0-9]){6})[0-9 +()-]{6,40}$/'],
            'emergency_relationship' => ['required', 'string', 'max:80'],
            'medical' => ['required', 'string', 'max:2000'],
            'insurance' => ['nullable', 'string', 'max:150'],
            'blood_type' => ['nullable', 'string', 'max:20'],
            'image_consent' => $this->routeIs('workshops.review') ? ['exclude'] : ['required', 'boolean'],
            'declaration' => ['accepted'],
            'reuse_profile' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string,string> */
    public function messages(): array
    {
        return [
            'dni.regex' => 'Ingresá el DNI sin puntos ni espacios.',
            'birth.before_or_equal' => 'La fecha de nacimiento no puede ser futura.',
            'phone.regex' => 'Revisá el teléfono de contacto.',
            'emergency_phone.regex' => 'Revisá el teléfono de emergencia.',
            'declaration.accepted' => 'Confirmá la declaración para continuar.',
            'medical.required' => 'Completá los antecedentes de salud. Si no hay, escribí «Ninguno».',
        ];
    }

    public function age(): int
    {
        return WorkshopProfile::age($this->input('birth'));
    }

    /** @return list<\Closure> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $self = (string) $this->user()->dni === (string) $this->input('dni');
            if ($this->age() < 18 && ($self || ! $this->filled('relationship'))) {
                $validator->errors()->add('relationship', 'Para menores debe ingresar un adulto responsable e indicar su vínculo.');
            }
            if ($this->age() >= 18 && ! $self) {
                $validator->errors()->add('dni', 'Para inscribirte como adulto, usá tu propio DNI y cuenta.');
            }
        }];
    }
}
