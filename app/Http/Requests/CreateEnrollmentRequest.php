<?php

namespace App\Http\Requests;

use App\Models\Enrollment;
use App\Services\EnrollmentContactProfile;
use App\Services\EnrollmentDocuments;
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
        $inPerson = $this->routeIs('education.secretary.store');

        return [
            'student_name' => ['required', 'string', 'max:160', "regex:/\\A(?=.*\\p{L})[\\p{L}\\p{M} .’'\\p{Pd}]+\\z/u"],
            'student_dni' => ['required', 'digits_between:7,8'],
            'guardian_dni' => [$inPerson ? 'required' : 'prohibited', 'digits_between:7,8'],
            'guardian_phone' => ['required', 'string', 'max:35', 'regex:/\A\+?(?:[ ()-]*[0-9]){7,15}[ ()-]*\z/'],
            'level' => ['required', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['required', 'integer', Rule::in(is_string($level) ? (Enrollment::GRADES[$level] ?? []) : [])],
            'debt' => ['required', ...EnrollmentDocuments::FILE_RULES],
            ...($inPerson ? [
                'alternate_guardian_dni' => ['nullable', 'digits_between:7,8', 'different:guardian_dni'],
                'division' => ['nullable', 'string', 'max:12'],
                'prior_reference' => ['nullable', 'string', 'max:100'],
                'modality' => [$level === 'secundario' && $this->integer('grade') > 1 ? 'nullable' : 'prohibited', Rule::in(array_keys(Enrollment::MODALITIES))],
                'payment' => ['nullable', ...EnrollmentDocuments::FILE_RULES],
                ...EnrollmentContactProfile::rules($this->filled('alternate_guardian_dni')),
            ] : []),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'student_name.regex' => 'Ingresá el nombre y apellido del alumno sin números.',
            'student_dni.digits_between' => 'Ingresá el DNI del alumno con 7 u 8 números, sin puntos ni espacios.',
            'guardian_dni.digits_between' => 'Ingresá el DNI del tutor con 7 u 8 números, sin puntos ni espacios.',
            'guardian_phone.regex' => 'Ingresá un teléfono de 7 a 15 números. Podés usar espacios, guiones y paréntesis.',
            'level.in' => 'Elegí un nivel válido.',
            'grade.in' => 'Elegí un curso que corresponda al nivel seleccionado.',
            'debt.mimes' => 'Adjuntá el Libre Deuda en PDF, JPG o PNG.',
            'debt.max' => 'El Libre Deuda debe pesar como máximo 20 MB.',
            'payment.mimes' => 'Adjuntá el comprobante en PDF, JPG o PNG.',
            'payment.max' => 'El comprobante debe pesar como máximo 20 MB.',
        ];
    }

    public function attributes(): array
    {
        return [
            'student_name' => 'nombre del alumno',
            'student_dni' => 'DNI del alumno',
            'guardian_dni' => 'DNI del tutor',
            'alternate_guardian_dni' => 'DNI del segundo tutor',
            'guardian_phone' => 'teléfono',
            'level' => 'nivel',
            'grade' => 'curso',
            'debt' => 'Libre Deuda 2026',
            'payment' => 'comprobante de pago',
        ];
    }
}
