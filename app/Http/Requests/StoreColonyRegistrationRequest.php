<?php

namespace App\Http\Requests;

use App\Models\ColonyRegistration;
use App\Support\CitizenIdentity;
use App\Support\ColonyRegistrationData;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreColonyRegistrationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return ! $this->routeIs('colonies.store')
            || ! config('colonies.require_citizen_identity')
            || CitizenIdentity::verifiedTutor($this) !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $registration = $this->route('colonyRegistration');
        $data = $registration instanceof ColonyRegistration ? $registration->data : [];
        $localities = config('colonies.localities');
        $rules = ColonyRegistrationData::rules($registration instanceof ColonyRegistration ? 1 : 3);
        if ($registration instanceof ColonyRegistration) {
            $rules['selectedLocation'] = ['required', Rule::in([$registration->location])];
        }
        $requiresEmergencyDni = ! $registration instanceof ColonyRegistration || filled($data['family']['emergencyDni'] ?? null);
        $rules['emergencyDni'] = [$requiresEmergencyDni ? 'required' : 'nullable', 'digits_between:7,8'];
        $guardianLocality = $data['family']['guardianNeighborhood'] ?? null;
        $childLocality = $data['child']['childNeighborhood'] ?? null;
        $rules['guardianNeighborhood'][] = Rule::in($guardianLocality ? [...$localities, $guardianLocality] : $localities);
        $rules['children.*.childNeighborhood'][] = Rule::in($childLocality ? [...$localities, $childLocality] : $localities);

        if ($this->routeIs('colonies.store')) {
            $rules['renewalRegistration'] = ['sometimes', 'nullable', 'integer', 'min:1'];
            $rules['guardianPhone'] = ['required', 'string', 'regex:/^[0-9]{7,15}$/D'];
            $rules['emergencyPhone'] = $rules['guardianPhone'];
            $rules['guardianLandline'] = ['nullable', 'string', 'regex:/^[0-9]{7,15}$/D'];
            $rules['children.*.doctorPhone'] = $rules['guardianLandline'];
            $rules['guardianAddressNumber'] = ['nullable', 'string', 'regex:/^[0-9]{1,10}$/D'];
            $rules['children.*.childAddressNumber'] = $rules['guardianAddressNumber'];
        }

        return $rules;
    }

    protected function prepareForValidation(): void
    {
        $public = $this->routeIs('colonies.store');
        $registration = $this->route('colonyRegistration');
        $this->mergeIfMissing(['selectedLocation' => $registration instanceof ColonyRegistration ? $registration->location : ColonyRegistrationData::VENUE]);
        $children = $this->input('children');
        if (is_array($children)) {
            foreach ($children as &$child) {
                if (! is_array($child)) {
                    continue;
                }

                if (is_string($child['childDni'] ?? null)) {
                    $child['childDni'] = ColonyRegistrationData::dni($child['childDni']);
                }

                if ($public && is_string($child['doctorPhone'] ?? null)) {
                    $child['doctorPhone'] = $this->normalizePhone($child['doctorPhone']);
                }
            }

            $this->merge(['children' => $children]);
        }

        if ($public) {
            $this->merge(['authImage' => true]);

            foreach (['guardianPhone', 'guardianLandline', 'emergencyPhone'] as $field) {
                $phone = $this->input($field);

                if (is_string($phone)) {
                    $this->merge([$field => $this->normalizePhone($phone)]);
                }
            }
        }

        $tutor = $public ? CitizenIdentity::verifiedTutor($this) : null;
        if ($tutor !== null) {
            $this->merge(['guardianDni' => $tutor['dni'], 'guardianName' => $tutor['name']]);
        }

        foreach (['guardianDni', 'emergencyDni'] as $field) {
            $dni = $this->input($field);

            if (is_string($dni)) {
                $this->merge([$field => ColonyRegistrationData::dni($dni)]);
            }
        }
    }

    private function normalizePhone(string $value): string
    {
        return str_replace([' ', '(', ')', '.', '-', '+'], '', $value);
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'selectedLocation.in' => 'La sede de esta temporada es el Polideportivo Evita. Actualizá la página para continuar.',
            'required' => 'Completá este campo.',
            'required_if' => 'Completá este campo.',
            'accepted' => 'Marcá esta autorización para continuar.',
            'distinct' => 'Este DNI aparece más de una vez.',
            'digits_between' => 'Ingresá un DNI de 7 u 8 dígitos.',
            'guardianPhone.regex' => 'Ingresá entre 7 y 15 números.',
            'guardianLandline.regex' => 'Ingresá entre 7 y 15 números.',
            'emergencyPhone.regex' => 'Ingresá entre 7 y 15 números.',
            'children.*.doctorPhone.regex' => 'Ingresá entre 7 y 15 números.',
            'guardianAddressNumber.regex' => 'Ingresá solo números, hasta 10 dígitos.',
            'children.*.childAddressNumber.regex' => 'Ingresá solo números, hasta 10 dígitos.',
            'email' => 'Ingresá un correo electrónico válido.',
            'emergencyRelation.in' => 'Seleccioná un vínculo del listado.',
            'guardianNeighborhood.in' => 'Seleccioná una localidad del listado.',
            'children.*.childNeighborhood.in' => 'Seleccioná una localidad del listado.',
            'date_format' => 'Ingresá una fecha válida.',
        ];
    }
}
