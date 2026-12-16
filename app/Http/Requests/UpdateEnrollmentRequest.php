<?php

namespace App\Http\Requests;

use App\Models\Enrollment;
use App\Services\EducationCalendar;
use App\Services\EnrollmentContactProfile;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEnrollmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('manage-education') && $this->route('enrollment')->cycle === EducationCalendar::CYCLE;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $entry = $this->route('enrollment');
        $pending = $this->input('level') === 'secundario' && $this->integer('grade') === 1
            && (! $entry->isFirstYear() || $entry->awaitingFirstYearPlacement());
        $rules = [
            'version' => ['required', 'string', 'size:64'],
            'student_dni' => ['required', 'digits_between:7,8', Rule::unique('enrollments')->where('cycle', $entry->cycle)->ignore($entry)],
            'guardian_dni' => ['required', 'digits_between:7,8'],
            'alternate_guardian_dni' => ['nullable', 'digits_between:7,8', 'different:guardian_dni'],
            'level' => ['nullable', 'required_with:grade', Rule::in(array_keys(Enrollment::GRADES))],
            'grade' => ['nullable', 'required_with:level', 'integer', Rule::in(Enrollment::GRADES[(string) $this->string('level')] ?? [])],
            'division' => [$pending ? 'prohibited' : 'nullable', 'string', 'max:12'],
            'modality' => [$pending ? 'prohibited' : 'nullable', Rule::in(array_keys(Enrollment::MODALITIES))],
            'confirmed' => ['accepted'],
            ...EnrollmentContactProfile::rules($this->filled('alternate_guardian_dni')),
            'contact.student.name' => ['required', 'string', 'max:160', "regex:/\\A(?=.*\\p{L})[\\p{L}\\p{M} .’'\\p{Pd}]+\\z/u"],
        ];
        foreach ($entry->portal_form['fields'] ?? [] as $field) {
            $rules['answers.'.$field['id']] = [$field['required'] ? 'required' : 'nullable', 'string', $field['kind'] === 'textarea' ? 'max:2000' : 'max:250'];
        }

        return $rules;
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'student_dni.unique' => 'Ya existe una ficha con ese DNI en el ciclo actual.',
            'confirmed.accepted' => 'Confirmá los datos y el acceso de los tutores.',
            'alternate_guardian_dni.different' => 'Los DNI de los tutores deben ser distintos.',
            'contact.student.name.regex' => 'Revisá el nombre del alumno.',
            'grade.in' => 'El curso no corresponde al nivel.',
        ];
    }
}
