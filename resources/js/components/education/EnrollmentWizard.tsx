import { Form } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    FileText,
    GraduationCap,
    ShieldCheck,
    UsersRound,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ProcedureFields } from '@/components/procedure-fields';
import type { ProcedureForm } from '@/components/procedure-fields';
import { RegistrationSteps } from '@/components/registration-steps';
import { enrollmentSummary, fieldName } from './enrollment-fields';
import { Errors } from './Portal';

const steps = [
    {
        label: 'Alumno',
        short: 'Alumno',
        icon: GraduationCap,
        title: 'Datos del alumno',
    },
    {
        label: 'Tutores',
        short: 'Tutores',
        icon: UsersRound,
        title: 'Datos de contacto',
    },
    {
        label: 'Documentación',
        short: 'Archivos',
        icon: FileText,
        title: 'Documentación',
    },
    {
        label: 'Confirmación',
        short: 'Envío',
        icon: ShieldCheck,
        title: 'Revisá y confirmá',
    },
];

type Props = {
    action: string;
    errorBag?: string;
    student: ReactNode;
    guardians: ReactNode;
    documents: ReactNode;
    confirmation?: ReactNode;
    procedureForm?: ProcedureForm;
    onSaved?: () => void;
};

export function EnrollmentWizard({
    action,
    errorBag,
    student,
    guardians,
    documents,
    confirmation,
    procedureForm,
    onSaved,
}: Props) {
    const [step, setStep] = useState(0);
    const [summary, setSummary] = useState<
        ReturnType<typeof enrollmentSummary>
    >([]);
    const root = useRef<HTMLDivElement>(null);
    const last = steps.length - 1;
    function navigate(
        index: number,
        field?: HTMLElement | null,
        invalid = false,
    ) {
        setStep(index);
        requestAnimationFrame(() => {
            const target = field ?? root.current;
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: field ? 'center' : 'start' });

            if (
                invalid &&
                field &&
                'reportValidity' in field &&
                typeof field.reportValidity === 'function'
            ) {
                field.reportValidity();
            }
        });
    }

    return (
        <div
            ref={root}
            tabIndex={-1}
            className="min-w-0 scroll-mt-4 outline-none"
            onSubmitCapture={(event) => {
                const form = event.target;

                if (!(form instanceof HTMLFormElement)) {
                    return;
                }

                const inputs = Array.from(
                    form.querySelectorAll<
                        | HTMLInputElement
                        | HTMLSelectElement
                        | HTMLTextAreaElement
                    >('input,select,textarea'),
                );
                const invalid = inputs.find(
                    (input) =>
                        input.willValidate &&
                        !input.validity.valid &&
                        Number(
                            input
                                .closest('[data-stage]')
                                ?.getAttribute('data-stage'),
                        ) <= step,
                );

                if (!invalid && step === last) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();

                if (invalid) {
                    navigate(
                        Number(
                            invalid
                                .closest('[data-stage]')
                                ?.getAttribute('data-stage'),
                        ),
                        invalid,
                        true,
                    );

                    return;
                }

                if (step === last - 1) {
                    setSummary(enrollmentSummary(new FormData(form)));
                }

                navigate(step + 1);
            }}
        >
            <Form
                action={action}
                method="post"
                noValidate
                errorBag={errorBag}
                className="grid min-w-0 grid-cols-1 gap-5"
                resetOnSuccess
                onSuccess={() => {
                    setStep(0);
                    onSaved?.();
                }}
                onError={(errors) => {
                    const form = root.current?.querySelector('form');

                    for (const key of Object.keys(errors)) {
                        const field = form?.elements.namedItem(fieldName(key));

                        if (field instanceof HTMLElement) {
                            navigate(
                                Number(
                                    field
                                        .closest('[data-stage]')
                                        ?.getAttribute('data-stage'),
                                ),
                                field,
                            );

                            return;
                        }
                    }

                    navigate(step);
                }}
            >
                {({ errors, processing, progress }) => (
                    <>
                        <RegistrationSteps
                            steps={steps}
                            step={step}
                            processing={processing}
                            goTo={navigate}
                        />
                        <div aria-live="polite">
                            <p className="text-xs font-semibold text-pine/75">
                                Paso {step + 1} de {steps.length}
                            </p>
                            <h3 className="text-xl font-bold">
                                {steps[step].title}
                            </h3>
                        </div>
                        <div data-stage={0} hidden={step !== 0}>
                            {student}
                        </div>
                        <div data-stage={1} hidden={step !== 1}>
                            {guardians}
                        </div>
                        <div data-stage={2} hidden={step !== 2}>
                            <div className="grid min-w-0 grid-cols-1 gap-4">
                                {documents}
                                {procedureForm && (
                                    <ProcedureFields
                                        form={procedureForm}
                                        errors={errors}
                                    />
                                )}
                            </div>
                        </div>
                        <div data-stage={3} hidden={step !== 3}>
                            <div className="grid gap-4">
                                <dl className="grid gap-3 rounded-xl border border-pine/15 bg-paper p-4 sm:grid-cols-2">
                                    {summary.map(({ label, value }) => (
                                        <div
                                            key={label}
                                            className="min-w-0 wrap-anywhere"
                                        >
                                            <dt className="text-sm text-pine/75">
                                                {label}
                                            </dt>
                                            <dd className="font-semibold">
                                                {value}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                                {confirmation}
                            </div>
                        </div>
                        <Errors errors={errors} />
                        {progress && (
                            <progress
                                className="w-full"
                                value={progress.percentage}
                                max={100}
                                aria-label="Subiendo documentación"
                            />
                        )}
                        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-t-xl border-t bg-white py-3 sm:static">
                            {step > 0 && (
                                <button
                                    className="button-outline"
                                    type="button"
                                    disabled={processing}
                                    onClick={() => navigate(step - 1)}
                                >
                                    <ArrowLeft size={16} />
                                    Volver
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={processing}
                                className="button min-w-0 flex-1 sm:ml-auto sm:flex-none"
                            >
                                {processing
                                    ? 'Enviando…'
                                    : step === last
                                      ? confirmation
                                          ? 'Confirmar preinscripción'
                                          : 'Guardar alta presencial'
                                      : [
                                            'Ir a tutores',
                                            'Ir a documentos',
                                            'Revisar datos',
                                        ][step]}
                                {step < last && <ArrowRight size={16} />}
                            </button>
                        </div>
                    </>
                )}
            </Form>
        </div>
    );
}
