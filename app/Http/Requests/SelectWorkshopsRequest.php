<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SelectWorkshopsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('use-citizen-identity');
    }

    /** @return array<string,list<string>> */
    public function rules(): array
    {
        return [
            'image_notice' => ['required', 'in:workshops-v1'],
            'token' => ['required', 'string', 'max:100'],
            'workshops' => ['required', 'array', 'list', 'min:1'],
            'workshops.*' => ['integer', 'distinct', 'min:1'],
        ];
    }

    /** @return array<string,string> */
    public function messages(): array
    {
        return ['image_notice.*' => 'Actualizá la página para revisar el aviso de uso de imagen antes de confirmar.', 'workshops.required' => 'Elegí al menos un taller.', 'workshops.*.distinct' => 'No se puede repetir el mismo taller.'];
    }
}
