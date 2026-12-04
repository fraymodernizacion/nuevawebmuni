<?php

namespace App\Http\Requests;

use App\Models\IntakeRequestSubtype;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateIntakeCatalogEntryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage-procedure-catalog') ?? false;
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        return [
            'revision' => ['required', 'string', 'size:64'],
            'status' => ['required', Rule::in($this->route('subtype') instanceof IntakeRequestSubtype
                ? ['draft', 'paused', 'published']
                : ['paused', 'published'])],
            'fields' => ['present', 'array', 'list', 'max:50'],
            'fields.*' => ['array:name,label,type,required,options'],
            'fields.*.name' => ['required', 'string', 'max:100', 'regex:/\A[a-zA-Z0-9_][a-zA-Z0-9_-]*\z/', 'distinct:strict', 'not_in:subtype'],
            'fields.*.label' => ['required', 'string', 'max:200'],
            'fields.*.type' => ['required', Rule::in(['text', 'textarea', 'date', 'time', 'select'])],
            'fields.*.required' => ['required', 'boolean'],
            'fields.*.options' => ['required_if:fields.*.type,select', 'array', 'list', 'max:100'],
            'fields.*.options.*' => ['required', 'string', 'max:200'],
        ];
    }
}
