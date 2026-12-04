import { Form } from '@inertiajs/react';
import { useId, useState } from 'react';
import { ProcedureFields } from '@/components/procedure-fields';
import type { ProcedureForm } from '@/components/procedure-fields';
import { store as enroll } from '@/routes/education/enrollment';
import { store as enrollInPerson } from '@/routes/education/secretary';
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
}: {
    name: string;
    label: string;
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
                    } else if (file && file.size > 4 * 1024 * 1024) {
                        error = 'El archivo debe pesar como máximo 4 MB.';
                    }

                    input.setCustomValidity(error);

                    if (error) {
                        input.reportValidity();
                    }
                }}
                required
            />
            <span className="mt-1 block font-normal text-pine/75">
                PDF, JPG o PNG de hasta 4 MB.
            </span>
        </label>
    );
}

export function EnrollmentForm({
    grades,
    inPerson = false,
    procedureForm,
}: {
    grades: Grades;
    inPerson?: boolean;
    procedureForm?: ProcedureForm;
}) {
    const [level, setLevel] = useState('');

    return (
        <Form
            {...(inPerson ? enrollInPerson.form() : enroll.form())}
            className="grid gap-4"
            resetOnSuccess
            onSuccess={() => setLevel('')}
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
                                onChange={(event) =>
                                    setLevel(event.target.value)
                                }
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
                                key={level}
                                className="field"
                                name="grade"
                                defaultValue=""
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
                    </div>
                    <DocumentField name="debt" label="Libre Deuda 2026" />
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
