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
        $creating = $this->isMethod('post');
        $child = $creating ? $this->filled('category_id') : $this->route('subtype') instanceof IntakeRequestSubtype;

        return [
            'revision' => [$creating ? 'prohibited' : 'required', 'string', 'size:64'],
            'category_id' => [$creating ? 'nullable' : 'prohibited', 'integer', 'exists:intake_request_types,id'],
            'name' => [$creating ? 'present' : 'sometimes', 'required', 'string', 'max:255'],
            'description' => [$creating ? 'present' : 'sometimes', $child ? 'nullable' : 'required', 'string', 'max:255'],
            'cost_information' => ['nullable', 'string', 'max:255'],
            'requirements' => ['sometimes', 'array', 'list', 'max:40'],
            'requirements.*' => ['required', 'string', 'max:255'],
            'details_revision' => [$creating ? 'prohibited' : 'required_with:name,description,cost_information,requirements', 'string', 'size:64'],
            'status' => ['required', Rule::in($child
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
