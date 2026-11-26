<?php

namespace App\Http\Requests;

use App\Models\ColonyRegistration;
use App\Support\ColonyRegistrationData;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreColonyRegistrationRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $registration = $this->route('colonyRegistration');
        $data = $registration instanceof ColonyRegistration ? $registration->data : [];
        $localities = config('colonies.localities');
        $rules = ColonyRegistrationData::rules($registration instanceof ColonyRegistration ? 1 : 3);
        $guardianLocality = $data['family']['guardianNeighborhood'] ?? null;
        $childLocality = $data['child']['childNeighborhood'] ?? null;
        $rules['guardianNeighborhood'][] = Rule::in($guardianLocality ? [...$localities, $guardianLocality] : $localities);
        $rules['children.*.childNeighborhood'][] = Rule::in($childLocality ? [...$localities, $childLocality] : $localities);

        return $rules;
    }

    protected function prepareForValidation(): void
    {
        $children = $this->input('children');
        if (is_array($children)) {
            foreach ($children as &$child) {
                if (is_array($child) && is_string($child['childDni'] ?? null)) {
                    $child['childDni'] = ColonyRegistrationData::dni($child['childDni']);
                }
            }

            $this->merge(['children' => $children]);
        }

        if (is_string($this->input('guardianDni'))) {
            $this->merge(['guardianDni' => ColonyRegistrationData::dni($this->input('guardianDni'))]);
        }
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'required' => 'Completá este campo.',
            'required_if' => 'Completá este campo.',
            'accepted' => 'Marcá esta autorización para continuar.',
            'distinct' => 'Este DNI aparece más de una vez.',
            'digits_between' => 'Ingresá un DNI de 7 u 8 dígitos.',
            'email' => 'Ingresá un correo electrónico válido.',
            'guardianNeighborhood.in' => 'Seleccioná una localidad del listado.',
            'children.*.childNeighborhood.in' => 'Seleccioná una localidad del listado.',
            'date_format' => 'Ingresá una fecha válida.',
        ];
    }
}
