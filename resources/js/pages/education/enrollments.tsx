import { Form, Head } from '@inertiajs/react';
import { ArrowUpRight, CheckCircle2, FileText, UserRound } from 'lucide-react';
import {
    ContactReview,
    ReviewConfirmation,
} from '@/components/education/ContactReview';
import type { ContactProfile } from '@/components/education/ContactReview';
import { DocumentField } from '@/components/education/EnrollmentForm';
import { EnrollmentStatus } from '@/components/education/EnrollmentStatus';
import type { PaymentReviewStatus } from '@/components/education/EnrollmentStatus';
import { EnrollmentWizard } from '@/components/education/EnrollmentWizard';
import { DebtHelp, Errors, Portal } from '@/components/education/Portal';
import type {
    ProcedureForm,
    ProcedureSubmission,
} from '@/components/procedure-fields';
import {
    choose,
    download,
    payment,
    replaceDebt,
    submit,
} from '@/routes/education/enrollment';

export type Enrollment = {
    reference: string;
    studentName: string;
    course: string | null;
    level: string | null;
    grade: number | null;
    preRegistered: boolean;
    hasDebtDocument: boolean;
    debtReviewStatus: PaymentReviewStatus;
    debtReviewReason: string | null;
    paymentUploaded: boolean;
    paymentReviewStatus: PaymentReviewStatus;
    paymentReviewReason: string | null;
    firstYear: boolean;
    awaitingPlacement: boolean;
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
    modalities,
    notice,
}: Props) {
    return (
        <Portal signedIn>
            <Head title="Mis preinscripciones" />
            <div className="mb-6">
                <p className="mb-1 flex items-center gap-2 text-sm font-bold text-leaf">
                    <UserRound size={17} aria-hidden="true" /> Hola, {name}
                </p>
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                    Mis preinscripciones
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
                        ? 'La recepción de nuevas PRE INSCRIPCIONES está pausada.'
                        : 'La PRE INSCRIPCIÓN se habilita el 4 de diciembre de 2026.'}
                </p>
            )}
            {!enrollments.length && (
                <p className="panel mb-5">
                    No hay alumnos vinculados a tu DNI para el ciclo 2027.
                    Consultá con Secretaría para revisar el padrón.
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
        <article className="panel grid min-w-0 grid-cols-1 gap-4 wrap-anywhere">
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
                <EnrollmentWizard
                    action={submit.form(target).action}
                    errorBag={`renewal-${entry.reference}`}
                    procedureForm={procedureForm}
                    student={
                        <ContactReview profile={entry.contactProfile} student />
                    }
                    guardians={<ContactReview profile={entry.contactProfile} />}
                    documents={
                        <>
                            <DocumentField
                                name="debt"
                                label="Libre Deuda 2026"
                            />
                            <DebtHelp />
                        </>
                    }
                    confirmation={<ReviewConfirmation />}
                />
            )}
            {entry.preRegistered && (
                <>
                    {entry.debtReviewStatus === 'correction_requested' && (
                        <Form
                            {...replaceDebt.form(target)}
                            errorBag={'debt-' + entry.reference}
                            className="grid gap-3 rounded-xl border border-orange-400 bg-orange-50 p-4 text-orange-950"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <h3 className="text-lg font-bold">
                                        Corregí el Libre Deuda 2026
                                    </h3>
                                    <p className="wrap-anywhere whitespace-pre-wrap">
                                        {entry.debtReviewReason}
                                    </p>
                                    <p className="text-sm">
                                        Tu pre inscripción se conserva. Adjuntá
                                        únicamente el archivo corregido.
                                    </p>
                                    <DocumentField
                                        name="debt"
                                        label="Nuevo Libre Deuda"
                                    />
                                    <Errors errors={errors} />
                                    <button
                                        className="button justify-self-start"
                                        disabled={processing}
                                    >
                                        Enviar Libre Deuda corregido
                                    </button>
                                </>
                            )}
                        </Form>
                    )}
                    {entry.debtReviewStatus === 'approved' && (
                        <p className="text-sm font-bold text-leaf">
                            Libre Deuda aprobado
                        </p>
                    )}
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
                        {entry.hasDebtDocument && (
                            <a
                                className="flex items-center gap-1 hover:underline"
                                href={download.url({ ...target, kind: 'debt' })}
                            >
                                <FileText size={16} aria-hidden="true" /> Libre
                                Deuda 2026{' '}
                                <ArrowUpRight size={14} aria-hidden="true" />
                            </a>
                        )}{' '}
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
                    {!paymentOpen &&
                        !entry.paymentUploaded &&
                        entry.paymentReviewStatus !==
                            'correction_requested' && (
                            <p className="rounded-lg bg-paper p-3 text-sm">
                                La carga del comprobante se habilita el 15 de
                                febrero de 2027 a las 00:00, hora de Catamarca.
                            </p>
                        )}
                    {(paymentOpen ||
                        entry.paymentReviewStatus === 'correction_requested') &&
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
                                            label="Comprobante de pago de PRE INSCRIPCIÓN 2027"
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
