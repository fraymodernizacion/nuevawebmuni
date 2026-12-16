<?php

namespace App\Http\Requests;

use App\Models\OfficialBulletin;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveOfficialBulletinRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage-bulletins') ?? false;
    }

    /** @return array<string,array<mixed>> */
    public function rules(): array
    {
        return [
            'number' => ['required', 'string', 'max:50', Rule::unique(OfficialBulletin::class)->ignore($this->route('bulletin'))],
            'issued_on' => ['required', 'date_format:Y-m-d'],
            'title' => ['nullable', 'string', 'max:250'],
            'pdf' => [$this->route('bulletin') ? 'nullable' : 'required', 'file', 'mimes:pdf', 'extensions:pdf', 'max:20480'],
            'published' => ['required', 'boolean'],
        ];
    }

    /** @return array<string,string> */
    public function messages(): array
    {
        return [
            '*.required' => 'Completá este campo.',
            '*.unique' => 'Este valor ya está registrado.',
            '*.email' => 'Ingresá un correo válido.',
            'pdf.*' => 'Seleccioná un archivo PDF de hasta 20 MB.',
        ];
    }
}
