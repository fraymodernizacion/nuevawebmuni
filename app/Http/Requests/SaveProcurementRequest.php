<?php

namespace App\Http\Requests;

use App\Models\Procurement;
use App\Support\LocalDateTime;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveProcurementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage-procurements') ?? false;
    }

    /** @return array<string,array<mixed>> */
    public function rules(): array
    {
        $keys = array_keys(Procurement::DOCUMENTS);

        return [
            'kind' => ['required', 'string', Rule::in(Procurement::KINDS)],
            'number' => ['required', 'string', 'max:60', Rule::unique(Procurement::class)->where('kind', $this->string('kind')->toString())->ignore($this->route('procurement'))],
            'subject' => ['required', 'string', 'max:1500'],
            'status' => ['required', 'string', Rule::in(Procurement::STATUSES)],
            'issued_on' => ['required', 'date_format:Y-m-d', Rule::when($this->boolean('published'), 'before_or_equal:'.LocalDateTime::today()->format('Y-m-d'))],
            'opening' => ['nullable', 'date_format:Y-m-d\TH:i', 'after_or_equal:issued_on'],
            'budget' => ['nullable', 'string', 'max:100'],
            'record' => ['nullable', 'string', 'max:255'],
            'reference' => ['nullable', 'string', 'max:255'],
            'authority' => ['nullable', 'string', 'max:255'],
            'department' => ['nullable', 'string', 'max:255'],
            'visit' => ['nullable', 'string', 'max:1000'],
            'submission' => ['nullable', 'string', 'max:2000'],
            'result' => ['nullable', 'string', 'max:3000'],
            'published' => ['required', 'boolean'],
            'uploads' => ['sometimes', Rule::array($keys)],
            'uploads.*' => ['required', 'file', 'mimes:pdf', 'extensions:pdf', 'max:20480'],
            'remove' => ['sometimes', 'array', 'list'],
            'remove.*' => ['string', Rule::in($keys)],
        ];
    }

    /** @return array<string,string> */
    public function messages(): array
    {
        return [
            'number.unique' => 'Ya existe una contratación de ese tipo y número.',
            'issued_on.before_or_equal' => 'Guardá como borrador hasta la fecha de publicación.',
            'opening.after_or_equal' => 'La apertura debe ser igual o posterior a la publicación.',
            'uploads.*.*' => 'Cada archivo debe ser un PDF de hasta 20 MB.',
            '*.required' => 'Completá los datos obligatorios.',
        ];
    }
}
