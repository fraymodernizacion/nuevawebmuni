<?php

namespace App\Http\Requests;

use App\Models\MunicipalArea;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveMunicipalAreaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage-organization') ?? false;
    }

    /** @return array<string,array<mixed>> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:180', Rule::unique(MunicipalArea::class)->ignore($this->route('area'))],
            'sort_order' => ['required', 'integer', 'min:0', 'max:9999'],
            'description' => ['nullable', 'string', 'max:800'],
            'people' => ['required', 'array', 'list', 'min:1', 'max:100'],
            'people.*' => ['array:name,position,email'],
            'people.*.name' => ['required', 'string', 'max:150'],
            'people.*.position' => ['required', 'string', 'max:180'],
            'people.*.email' => ['nullable', 'email', 'max:200'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_photo' => ['boolean'],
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
            'image.*' => 'Elegí una foto JPG, PNG o WebP de hasta 5 MB.',
            'people.required' => 'Agregá al menos un cargo.',
        ];
    }
}
