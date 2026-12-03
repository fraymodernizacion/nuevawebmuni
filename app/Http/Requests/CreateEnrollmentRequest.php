<?php

namespace App\Http\Requests;

use App\Models\Enrollment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\In;

class CreateEnrollmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can($this->routeIs('education.secretary.store') ? 'manage-education' : 'use-citizen-identity');
    }

    /** @return array<string, list<string|In>> */
    public function rules(): array
    {
        $level = $this->input('level');

        return [
            'student_name' => ['required', 'string', 'max:160'],
            'student_dni' => ['required', 'digits_between:7,8'],
            'guardian_dni' => [$this->routeIs('education.secretary.store') ? 'required' : 'prohibited', 'digits_between:7,8'],
            'guardian_phone' => ['required', 'string', 'max:35'],
            'level' => ['required', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['required', 'integer', Rule::in(is_string($level) ? (Enrollment::GRADES[$level] ?? []) : [])],
            'debt' => ['required', 'file', 'mimes:pdf,png,jpg,jpeg', 'max:4096'],
        ];
    }

    public function attributes(): array
    {
        return [
            'student_name' => 'nombre del alumno',
            'student_dni' => 'DNI del alumno',
            'guardian_dni' => 'DNI del tutor',
            'guardian_phone' => 'teléfono',
            'level' => 'nivel',
            'grade' => 'curso',
            'debt' => 'Libre Deuda 2026',
        ];
    }
}
