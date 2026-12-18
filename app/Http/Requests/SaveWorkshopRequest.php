<?php

namespace App\Http\Requests;

use App\Services\WorkshopCovers;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveWorkshopRequest extends FormRequest
{
    /** @return array<string,string> */
    public function messages(): array
    {
        return [
            'cover.image' => 'Seleccioná una foto válida en JPG, PNG o WebP.',
            'cover.mimes' => 'La portada debe ser JPG, PNG o WebP.',
            'cover.max' => 'La foto no puede superar 2 MB.',
            'cover.dimensions' => 'La imagen debe medir hasta 6000 píxeles por lado.',
            'icon.in' => 'Elegí un ícono del listado.',
            'max_age.gte' => 'La edad máxima no puede ser menor que la mínima.'];
    }

    public function authorize(): bool
    {
        return $this->user()->can('manage-workshops');
    }

    /** @return array<string,list<mixed>> */
    public function rules(): array
    {
        return [
            'icon' => ['sometimes', 'required', 'string', Rule::in(WorkshopCovers::ICONS)],
            'cover' => ['nullable', 'image', 'mimes:jpeg,jpg,png,webp', 'max:2048', 'dimensions:max_width=6000,max_height=6000', 'prohibited_if:remove_cover,1'],
            'remove_cover' => ['sometimes', 'boolean'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1500'],
            'venue' => ['required', 'string', 'max:255'],
            'schedule' => ['required', 'string', 'max:255'],
            'instructor' => ['nullable', 'string', 'max:150'],
            'min_age' => ['required', 'integer', 'between:0,120'],
            'max_age' => ['nullable', 'integer', 'gte:min_age', 'max:120'],
            'capacity' => ['nullable', 'integer', 'between:1,100000'],
            'open' => ['required', 'boolean'],
            'forced_full' => ['sometimes', 'boolean'],
            'visible' => ['sometimes', 'boolean'],
        ];
    }
}
