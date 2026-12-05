import { Form } from '@inertiajs/react';
import { useId, useState } from 'react';
import { ProcedureFields } from '@/components/procedure-fields';
import type { ProcedureForm } from '@/components/procedure-fields';
import { store as enroll } from '@/routes/education/enrollment';
import { store as enrollInPerson } from '@/routes/education/secretary';
import { ContactInput, contactGroups } from './ContactReview';
import { DebtHelp, Errors } from './Portal';

export type Grades = Record<string, number[]>;

const levels: Record<string, string> = {
    inicial: 'Inicial',
    primario: 'Primario',
    secundario: 'Secundario',
};

function DniField({ name, label }: { name: string; label: string }) {
    const hint = useId();

    return (
        <label className="text-sm font-bold">
            {label}
            <input
                className="field"
                name={name}
                inputMode="numeric"
                pattern="[0-9]{7,8}"
                aria-describedby={hint}
                title="Ingresá 7 u 8 números."
                onInput={(event) => {
                    const input = event.currentTarget;
                    input.value = input.value.replace(/[^0-9]/g, '');
                }}
                required
            />
            <span id={hint} className="mt-1 block font-normal text-pine/75">
                7 u 8 números, sin puntos ni espacios.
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
        <label className="block text-sm font-bold">
            {label}
            <input
                type="file"
                name={name}
                accept=".pdf,.jpg,.jpeg,.png"
                className="field file:mr-3 file:rounded file:bg-paper file:px-2 file:py-1 file:text-sm file:font-semibold"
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
    grades,
    inPerson = false,
    procedureForm,
    modalities,
}: {
    grades: Grades;
    inPerson?: boolean;
    procedureForm?: ProcedureForm;
    modalities?: Record<string, string>;
}) {
    const [level, setLevel] = useState('');
    const [grade, setGrade] = useState('');
    const [hasAlternateGuardian, setHasAlternateGuardian] = useState(false);

    return (
        <Form
            {...(inPerson ? enrollInPerson.form() : enroll.form())}
            className="grid gap-4"
            resetOnSuccess
            onSuccess={() => {
                setLevel('');
                setGrade('');
                setHasAlternateGuardian(false);
            }}
        >
            {({ errors, processing, progress }) => (
                <>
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
                        {inPerson && (
                            <DniField
                                name="guardian_dni"
                                label="DNI del tutor"
                            />
                        )}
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
                                {Object.entries(levels).map(
                                    ([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                        <label className="text-sm font-bold">
                            Curso 2027
                            <select
                                className="field"
                                name="grade"
                                value={grade}
                                onChange={(event) =>
                                    setGrade(event.target.value)
                                }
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
                        {inPerson && (
                            <>
                                <label className="text-sm font-bold">
                                    División (opcional)
                                    <input
                                        name="division"
                                        className="field"
                                        maxLength={12}
                                    />
                                </label>
                                <label className="text-sm font-bold">
                                    Referencia anterior (opcional)
                                    <input
                                        name="prior_reference"
                                        className="field"
                                        maxLength={100}
                                    />
                                </label>
                                {level === 'secundario' &&
                                    Number(grade) > 1 && (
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
                                                {Object.entries(
                                                    modalities ?? {},
                                                ).map(([code, label]) => (
                                                    <option
                                                        key={code}
                                                        value={code}
                                                    >
                                                        {label}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                    )}
                            </>
                        )}
                    </div>
                    {inPerson && (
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
                                        key !== 'alternate_guardian' ||
                                        hasAlternateGuardian,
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
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <DocumentField name="debt" label="Libre Deuda 2026" />
                        {inPerson && (
                            <DocumentField
                                name="payment"
                                label="Comprobante de pago (opcional)"
                                required={false}
                            />
                        )}
                    </div>
                    {procedureForm && (
                        <ProcedureFields form={procedureForm} errors={errors} />
                    )}
                    {!inPerson && <DebtHelp />}
                    <Errors errors={errors} />
                    {progress && (
                        <progress
                            className="w-full"
                            value={progress.percentage}
                            max={100}
                            aria-label="Subiendo documento"
                        />
                    )}
                    <button
                        className="button justify-self-start"
                        disabled={processing}
                    >
                        {inPerson
                            ? 'Guardar preinscripción presencial'
                            : 'Enviar preinscripción'}
                    </button>
                </>
            )}
        </Form>
    );
}
