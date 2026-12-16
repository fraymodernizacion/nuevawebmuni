import { useHttp } from '@inertiajs/react';
import { useId, useState } from 'react';

import type { ProcedureForm } from '@/components/procedure-fields';
import {
    checkDni,
    store as enrollInPerson,
} from '@/routes/education/secretary';
import { ContactInput, contactGroups } from './ContactReview';
import { EnrollmentWizard } from './EnrollmentWizard';

export type Grades = Record<string, number[]>;

const levels: Record<string, string> = {
    inicial: 'Inicial',
    primario: 'Primario',
    secundario: 'Secundario',
};

export function DniField({
    name,
    label,
    original,
}: {
    name: string;
    label: string;
    original?: string;
}) {
    const lookup = useHttp<Record<string, never>, { exists: boolean }>();
    const [duplicate, setDuplicate] = useState(false);
    const hint = useId();

    return (
        <label className="text-sm font-bold">
            {label}
            <input
                className="field"
                name={name}
                inputMode="numeric"
                pattern="[0-9]{7,8}"
                defaultValue={original}
                onBlur={(event) => {
                    const input = event.currentTarget;
                    const dni = input.value;

                    if (
                        name !== 'student_dni' ||
                        dni === original ||
                        !input.validity.valid
                    ) {
                        return;
                    }

                    void lookup
                        .get(checkDni.url({ query: { dni } }), {
                            onSuccess: (result) => {
                                if (input.value === dni && result.exists) {
                                    setDuplicate(true);
                                    input.setCustomValidity(
                                        'Ya existe una ficha con este DNI.',
                                    );
                                }
                            },
                        })
                        .catch(() => {
                            setDuplicate(false);
                        });
                }}
                aria-describedby={hint}
                title="Ingresá 7 u 8 números."
                onInput={(event) => {
                    const input = event.currentTarget;
                    setDuplicate(false);
                    input.setCustomValidity('');
                    input.value = input.value.replace(/[^0-9]/g, '');
                }}
                required
            />
            <span id={hint} className="mt-1 block font-normal text-pine/75">
                {duplicate ? (
                    <strong role="alert" className="text-red-800">
                        Ya existe una ficha con este DNI en el padrón.
                    </strong>
                ) : (
                    '7 u 8 números, sin puntos ni espacios.'
                )}
            </span>
        </label>
    );
}

export function DocumentField({
    name,
    label,
    required = true,
}: {
    name: string;
    label: string;
    required?: boolean;
}) {
    return (
        <label className="block min-w-0 text-sm font-bold">
            {label}
            <input
                type="file"
                name={name}
                accept=".pdf,.jpg,.jpeg,.png"
                className="field max-w-full min-w-0 truncate file:mr-3 file:rounded file:bg-paper file:px-2 file:py-1 file:text-sm file:font-semibold"
                onChange={(event) => {
                    const input = event.currentTarget;
                    const file = input.files?.[0];
                    let error = '';

                    if (file && !/\.(pdf|jpe?g|png)$/i.test(file.name)) {
                        error = 'Seleccioná un archivo PDF, JPG o PNG.';
                    } else if (file && file.size > 20 * 1024 * 1024) {
                        error = 'El archivo debe pesar como máximo 20 MB.';
                    }

                    input.setCustomValidity(error);

                    if (error) {
                        input.reportValidity();
                    }
                }}
                required={required}
            />
            <span className="mt-1 block font-normal text-pine/75">
                PDF, JPG o PNG de hasta 20 MB.
            </span>
        </label>
    );
}

export function EnrollmentForm({
    onSaved,
    grades,
    procedureForm,
    modalities,
}: {
    grades: Grades;
    onSaved?: () => void;
    procedureForm?: ProcedureForm;
    modalities?: Record<string, string>;
}) {
    const [level, setLevel] = useState('');
    const [grade, setGrade] = useState('');
    const [hasAlternateGuardian, setHasAlternateGuardian] = useState(false);

    return (
        <EnrollmentWizard
            action={enrollInPerson.form().action}
            procedureForm={procedureForm}
            onSaved={() => {
                onSaved?.();
                setLevel('');
                setGrade('');
                setHasAlternateGuardian(false);
            }}
            student={
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-bold">
                        Nombre y apellido del alumno
                        <input
                            className="field"
                            name="student_name"
                            pattern={String.raw`(?=.*\p{L})[\p{L}\p{M} .’'\p{Pd}]+`}
                            title="Ingresá el nombre y apellido sin números."
                            maxLength={160}
                            required
                        />
                    </label>
                    <DniField name="student_dni" label="DNI del alumno" />
                    <ContactInput group="student" field="birth_date" />
                    <ContactInput group="student" field="address" />
                    <label className="text-sm font-bold">
                        Nivel
                        <select
                            className="field"
                            name="level"
                            value={level}
                            onChange={(event) => {
                                setLevel(event.target.value);
                                setGrade('');
                            }}
                            required
                        >
                            <option value="" disabled>
                                Elegí el nivel
                            </option>
                            {Object.entries(levels).map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="text-sm font-bold">
                        Curso 2027
                        <select
                            className="field"
                            name="grade"
                            value={grade}
                            onChange={(event) => setGrade(event.target.value)}
                            disabled={!level}
                            required
                        >
                            <option value="" disabled>
                                Elegí el curso
                            </option>
                            {(grades[level] ?? []).map((grade) => (
                                <option key={grade} value={grade}>
                                    {level === 'inicial'
                                        ? `Sala de ${grade} años`
                                        : `${grade}.º ${level === 'primario' ? 'grado' : 'año'}`}
                                </option>
                            ))}
                        </select>
                    </label>
                    {!(level === 'secundario' && grade === '1') && (
                        <label className="text-sm font-bold">
                            División (opcional)
                            <input
                                name="division"
                                className="field"
                                maxLength={12}
                            />
                        </label>
                    )}
                    <label className="text-sm font-bold">
                        Referencia anterior (opcional)
                        <input
                            name="prior_reference"
                            className="field"
                            maxLength={100}
                        />
                    </label>
                    {level === 'secundario' && Number(grade) > 1 && (
                        <label className="text-sm font-bold">
                            Modalidad de continuidad (opcional)
                            <select
                                name="modality"
                                className="field"
                                defaultValue=""
                            >
                                <option value="">
                                    Pendiente de asignación
                                </option>
                                {Object.entries(modalities ?? {}).map(
                                    ([code, label]) => (
                                        <option key={code} value={code}>
                                            {label}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                    )}
                </div>
            }
            guardians={
                <div className="grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <DniField name="guardian_dni" label="DNI del tutor" />
                        <label className="text-sm font-bold">
                            Teléfono del tutor
                            <input
                                className="field"
                                name="guardian_phone"
                                type="tel"
                                autoComplete="tel"
                                maxLength={35}
                                pattern={String.raw`\+?(?:[ \(\)\-]*[0-9]){7,15}[ \(\)\-]*`}
                                title="Ingresá un teléfono de 7 a 15 números."
                                required
                            />
                        </label>
                    </div>
                    <div className="grid gap-4">
                        <label className="flex items-center gap-2 text-sm font-bold">
                            <input
                                type="checkbox"
                                checked={hasAlternateGuardian}
                                onChange={(event) =>
                                    setHasAlternateGuardian(
                                        event.target.checked,
                                    )
                                }
                                className="size-4 accent-leaf"
                            />
                            Agregar segundo tutor
                        </label>
                        {contactGroups
                            .filter(
                                ({ key }) =>
                                    key !== 'student' &&
                                    (key !== 'alternate_guardian' ||
                                        hasAlternateGuardian),
                            )
                            .map(({ key, label, fields }) => (
                                <fieldset
                                    key={key}
                                    className="grid gap-3 rounded-lg border border-pine/15 p-3 sm:grid-cols-2"
                                >
                                    <legend className="px-1 text-sm font-bold">
                                        {label} · Datos de contacto
                                    </legend>
                                    {key === 'alternate_guardian' && (
                                        <DniField
                                            name="alternate_guardian_dni"
                                            label="DNI del segundo tutor"
                                        />
                                    )}
                                    {fields
                                        .filter(
                                            (field) =>
                                                !(
                                                    key === 'student' &&
                                                    field === 'name'
                                                ) &&
                                                !(
                                                    key === 'guardian' &&
                                                    field === 'phone'
                                                ),
                                        )
                                        .map((field) => (
                                            <ContactInput
                                                key={field}
                                                group={key}
                                                field={field}
                                            />
                                        ))}
                                </fieldset>
                            ))}
                    </div>
                </div>
            }
            documents={
                <div className="grid gap-4 sm:grid-cols-2">
                    <DocumentField name="debt" label="Libre Deuda 2026" />
                    <DocumentField
                        name="payment"
                        label="Comprobante de pago (opcional)"
                        required={false}
                    />
                </div>
            }
        />
    );
}
