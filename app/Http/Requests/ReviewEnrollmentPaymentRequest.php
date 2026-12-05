<?php

namespace App\Http\Requests;

use App\Models\Enrollment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\In;

class ReviewEnrollmentPaymentRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('manage-education') ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, list<string|In>>
     */
    public function rules(): array
    {
        return [
            'decision' => ['required', Rule::in([Enrollment::PAYMENT_APPROVED, Enrollment::PAYMENT_CORRECTION])],
            'reason' => ['required_if:decision,'.Enrollment::PAYMENT_CORRECTION, 'nullable', 'string', 'max:500'],
            'payment_version' => ['required', 'string', 'size:64'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'reason.required_if' => 'Explicá qué debe corregir el tutor.',
            'reason.max' => 'El motivo puede tener hasta 500 caracteres.',
        ];
    }
}
