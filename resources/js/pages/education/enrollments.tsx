import { Form, Head } from '@inertiajs/react';
import { ArrowUpRight, CheckCircle2, FileText, UserRound } from 'lucide-react';
import { ContactReview } from '@/components/education/ContactReview';
import type { ContactProfile } from '@/components/education/ContactReview';
import {
    DocumentField,
    EnrollmentForm,
} from '@/components/education/EnrollmentForm';
import type { Grades } from '@/components/education/EnrollmentForm';
import { EnrollmentStatus } from '@/components/education/EnrollmentStatus';
import type { PaymentReviewStatus } from '@/components/education/EnrollmentStatus';
import { DebtHelp, Errors, Portal } from '@/components/education/Portal';
import { ProcedureFields } from '@/components/procedure-fields';
import type {
    ProcedureForm,
    ProcedureSubmission,
} from '@/components/procedure-fields';
import {
    choose,
    download,
    payment,
    submit,
} from '@/routes/education/enrollment';

export type Enrollment = {
    reference: string;
    studentName: string;
    course: string | null;
    level: string | null;
    grade: number | null;
    preRegistered: boolean;
    paymentUploaded: boolean;
    paymentReviewStatus: PaymentReviewStatus;
    paymentReviewReason: string | null;
    firstYear: boolean;
    academicReview: boolean;
    modality: string | null;
    contactProfile: ContactProfile | null;
    portalForm?: ProcedureSubmission | null;
};

type Modalities = Record<string, { label: string; available: number }>;

type Props = {
    procedureForm: ProcedureForm;
    registrationsPaused: boolean;
    name: string;
    preOpen: boolean;
    paymentOpen: boolean;
    enrollments: Enrollment[];
    grades: Grades;
    modalities: Modalities;
    notice?: string;
};

export default function Enrollments({
    name,
    procedureForm,
    registrationsPaused,
    preOpen,
    paymentOpen,
    enrollments,
    grades,
    modalities,
    notice,
}: Props) {
    return (
        <Portal signedIn>
            <Head title="Mis inscripciones" />
            <div className="mb-6">
                <p className="mb-1 flex items-center gap-2 text-sm font-bold text-leaf">
                    <UserRound size={17} aria-hidden="true" /> Hola, {name}
                </p>
                <h1 className="text-4xl font-extrabold tracking-tight">
                    Mis inscripciones
                </h1>
            </div>
            {notice && (
                <p
                    role="status"
                    className="mb-5 flex items-center gap-2 rounded-xl bg-leaf/12 p-4 font-bold text-leaf"
                >
                    <CheckCircle2 size={19} aria-hidden="true" />
                    {notice}
                </p>
            )}
            {!preOpen && (
                <p className="panel mb-5">
                    {registrationsPaused
                        ? 'La recepción de nuevas preinscripciones está pausada.'
                        : 'La preinscripción se habilita el 4 de diciembre de 2026.'}
                </p>
            )}
            {!enrollments.length && (
                <p className="panel mb-5">
                    Todavía no hay fichas asociadas a tu identidad. Si ya
                    cursaste el trámite en 2026 y tu ficha no aparece, consultá
                    con Secretaría.
                </p>
            )}
            <div className="grid gap-4">
                {enrollments.map((entry) => (
                    <StudentCard
                        key={entry.reference}
                        entry={entry}
                        procedureForm={procedureForm}
                        preOpen={preOpen}
                        paymentOpen={paymentOpen}
                        modalities={modalities}
                    />
                ))}
            </div>
            {preOpen && (
                <details className="panel mt-5" open={enrollments.length === 0}>
                    <summary className="cursor-pointer text-xl font-bold">
                        Nuevo ingreso
                    </summary>
                    <div className="mt-3 grid gap-4">
                        <p className="text-pine/80">
                            Si el DNI del ingresante todavía no figura en
                            Rentas, realizá la inscripción presencialmente.
                        </p>
                        <EnrollmentForm
                            grades={grades}
                            procedureForm={procedureForm}
                        />
                    </div>
                </details>
            )}
        </Portal>
    );
}

function StudentCard({
    entry,
    procedureForm,
    preOpen,
    paymentOpen,
    modalities,
}: {
    entry: Enrollment;
    procedureForm: ProcedureForm;
    preOpen: boolean;
    paymentOpen: boolean;
    modalities: Modalities;
}) {
    const target = { enrollment: entry.reference };

    return (
        <article className="panel grid gap-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2 className="text-2xl font-bold">{entry.studentName}</h2>
                    <p className="text-pine/80">
                        {entry.course ?? 'Curso pendiente de asignación'}
                        {entry.modality && ` · ${entry.modality}`}
                    </p>
                </div>
                <EnrollmentStatus
                    received={entry.preRegistered}
                    paid={entry.paymentUploaded}
                    paymentReviewStatus={entry.paymentReviewStatus}
                />
            </div>
            {entry.academicReview && (
                <p className="rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-950">
                    Tu asignación académica requiere revisión de Secretaría.
                </p>
            )}
            {preOpen && !entry.preRegistered && entry.contactProfile && (
                <Form
                    {...submit.form(target)}
                    errorBag={`renewal-${entry.reference}`}
                    className="grid gap-4"
                >
                    {({ errors, processing }) => (
                        <>
                            {entry.contactProfile && (
                                <ContactReview
                                    profile={entry.contactProfile}
                                    id={entry.reference}
                                />
                            )}
                            <DocumentField
                                name="debt"
                                label="Libre Deuda 2026"
                            />
                            <ProcedureFields
                                form={procedureForm}
                                errors={errors}
                            />
                            <DebtHelp />
                            <Errors errors={errors} />
                            <button
                                disabled={processing}
                                className="button justify-self-start"
                            >
                                Confirmar preinscripción
                            </button>
                        </>
                    )}
                </Form>
            )}
            {entry.preRegistered && (
                <>
                    {entry.paymentReviewStatus === 'correction_requested' && (
                        <div className="rounded-lg border border-orange-400 bg-orange-50 p-4 text-sm text-orange-950">
                            <p className="font-bold">
                                Secretaría pidió corregir el comprobante
                            </p>
                            <p className="mt-1 wrap-anywhere whitespace-pre-wrap">
                                {entry.paymentReviewReason}
                            </p>
                        </div>
                    )}
                    <p className="text-sm break-all text-pine/80">
                        Número de trámite {entry.reference}
                    </p>
                    <div className="flex flex-wrap gap-3 text-sm font-bold text-leaf">
                        <a
                            className="flex items-center gap-1 hover:underline"
                            href={download.url({ ...target, kind: 'debt' })}
                        >
                            <FileText size={16} aria-hidden="true" /> Libre
                            Deuda 2026{' '}
                            <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                        {entry.paymentUploaded && (
                            <a
                                className="flex items-center gap-1 hover:underline"
                                href={download.url({
                                    ...target,
                                    kind: 'payment',
                                })}
                            >
                                <FileText size={16} aria-hidden="true" />{' '}
                                Comprobante de pago{' '}
                                <ArrowUpRight size={14} aria-hidden="true" />
                            </a>
                        )}
                    </div>
                    {!paymentOpen && !entry.paymentUploaded && (
                        <p className="rounded-lg bg-paper p-3 text-sm">
                            La carga del comprobante se habilita el 15 de
                            febrero de 2027 a las 00:00, hora de Catamarca.
                        </p>
                    )}
                    {paymentOpen &&
                        entry.paymentReviewStatus !== 'approved' && (
                            <Form
                                {...payment.form(target)}
                                className="grid gap-3"
                                resetOnSuccess
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <DocumentField
                                            name="payment"
                                            label="Comprobante de pago de inscripción 2027"
                                        />
                                        <Errors errors={errors} />
                                        <button
                                            className="button-outline justify-self-start"
                                            disabled={processing}
                                        >
                                            {entry.paymentReviewStatus ===
                                            'correction_requested'
                                                ? 'Subir comprobante corregido'
                                                : entry.paymentUploaded
                                                  ? 'Reemplazar comprobante'
                                                  : 'Adjuntar comprobante'}
                                        </button>
                                    </>
                                )}
                            </Form>
                        )}
                    {paymentOpen &&
                        entry.paymentUploaded &&
                        entry.firstYear &&
                        !entry.modality && (
                            <Form
                                {...choose.form(target)}
                                className="grid gap-3 border-t border-pine/12 pt-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <fieldset>
                                            <legend className="mb-2 text-lg font-bold">
                                                Elegí modalidad
                                            </legend>
                                            <div className="grid gap-3 sm:grid-cols-2">
                                                {Object.entries(modalities).map(
                                                    ([code, item]) => (
                                                        <label
                                                            key={code}
                                                            className="flex items-start gap-2 rounded-lg border border-pine/20 p-3 has-checked:border-leaf has-checked:bg-leaf/5"
                                                        >
                                                            <input
                                                                className="mt-1 accent-leaf"
                                                                type="radio"
                                                                name="modality"
                                                                value={code}
                                                                disabled={
                                                                    item.available ===
                                                                    0
                                                                }
                                                                required
                                                            />
                                                            <span className="font-bold">
                                                                {item.label}
                                                                <span className="block text-sm font-normal text-pine/75">
                                                                    {item.available ===
                                                                    0
                                                                        ? 'Sin cupos'
                                                                        : `${item.available} lugares disponibles`}
                                                                </span>
                                                            </span>
                                                        </label>
                                                    ),
                                                )}
                                            </div>
                                        </fieldset>
                                        <Errors errors={errors} />
                                        <button
                                            className="button justify-self-start"
                                            disabled={
                                                processing ||
                                                !Object.values(modalities).some(
                                                    (item) =>
                                                        item.available > 0,
                                                )
                                            }
                                        >
                                            Confirmar modalidad y reservar cupo
                                        </button>
                                    </>
                                )}
                            </Form>
                        )}
                </>
            )}
        </article>
    );
}
