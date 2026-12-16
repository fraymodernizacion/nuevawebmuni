import { Head } from '@inertiajs/react';
import { Printer } from 'lucide-react';
import {
    contactFields,
    contactGroups,
} from '@/components/education/ContactReview';
import type { ContactProfile } from '@/components/education/ContactReview';
import {
    courseLabel,
    levelLabels,
} from '@/components/education/CourseOverview';
import { paymentStatusLabel } from '@/components/education/EnrollmentStatus';
import type { PaymentReviewStatus } from '@/components/education/EnrollmentStatus';
import type { ProcedureSubmission } from '@/components/procedure-fields';

type Entry = {
    reference: string;
    studentName: string;
    studentDni: string;
    guardianDni: string;
    alternateGuardianDni: string | null;
    course: string | null;
    awaitingPlacement: boolean;
    division: string | null;
    modality: string | null;
    source: string;
    priorReference: string | null;
    preRegistered: boolean;
    academicReview: boolean;
    hasDebtDocument: boolean;
    paymentUploaded: boolean;
    paymentReviewStatus: PaymentReviewStatus;
    paymentReviewReason: string | null;
    submittedAt: string | null;
    contactReviewedAt: string | null;
    modalityChosenAt: string | null;
    contactProfile: ContactProfile;
    portalForm: ProcedureSubmission | null;
};

const sources: Record<string, string> = {
    roster: 'Padrón anterior',
    new: 'Portal de tutores',
    presential: 'Secretaría',
};

function PrintField({
    label,
    value,
}: {
    label: string;
    value?: string | null;
}) {
    return (
        <div className="min-w-0 break-inside-avoid-page">
            <dt className="font-semibold">{label}</dt>
            <dd className="wrap-anywhere whitespace-pre-wrap">
                {value || '—'}
            </dd>
        </div>
    );
}

export default function EducationPrint({
    cycle,
    course,
    entries,
}: {
    cycle: number;
    course: { level: string; grade: number } | null;
    entries: Entry[];
}) {
    const title = course
        ? `Planilla de ${courseLabel(course.level, course.grade)} · ${levelLabels[course.level]}`
        : 'Ficha individual del alumno';

    return (
        <main className="min-h-screen bg-slate-100 text-slate-950 print:bg-white print:text-black">
            <Head title={title} />
            <style>{'@page { size: A4; margin: 14mm; }'}</style>
            <header className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 print:hidden">
                <div>
                    <h1 className="text-xl font-bold">{title}</h1>
                    <p className="text-sm">
                        Ciclo {cycle} · {entries.length}{' '}
                        {entries.length === 1 ? 'ficha' : 'fichas'}
                    </p>
                </div>
                <button
                    className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    type="button"
                    onClick={() => window.print()}
                    disabled={entries.length === 0}
                >
                    <Printer size={17} aria-hidden="true" />
                    Imprimir
                </button>
            </header>
            <div className="mx-auto grid max-w-4xl gap-4 px-4 pb-6 print:block print:max-w-none print:p-0">
                {entries.length === 0 && (
                    <p className="rounded bg-white p-4">
                        No hay fichas para este curso.
                    </p>
                )}
                {entries.map((entry) => (
                    <article
                        key={entry.reference}
                        className="space-y-4 rounded-lg bg-white p-5 shadow-sm sm:p-8 print:break-before-page print:p-0 print:shadow-none print:first:break-before-auto"
                    >
                        <header className="border-b border-slate-300 pb-3">
                            <p className="text-xs font-semibold">
                                Escuela Municipal N.º 1 “Fray Mamerto Esquiú” ·
                                Secretaría · Ciclo {cycle}
                            </p>
                            <h2 className="mt-1 text-xl font-bold">
                                {entry.studentName}
                            </h2>
                            <p className="text-sm">
                                {entry.course ?? 'Curso pendiente'}
                            </p>
                        </header>

                        {contactGroups.map(({ key, label, fields }) => {
                            const profile = entry.contactProfile[key];
                            const dni = {
                                student: entry.studentDni,
                                guardian: entry.guardianDni,
                                alternate_guardian: entry.alternateGuardianDni,
                            }[key];

                            return (
                                <section key={key}>
                                    <h3 className="mb-1 border-b border-slate-200 text-sm font-bold print:break-after-avoid-page">
                                        {label}
                                    </h3>
                                    {key === 'alternate_guardian' &&
                                    !profile &&
                                    !dni ? (
                                        <p className="text-sm">
                                            Sin segundo tutor registrado.
                                        </p>
                                    ) : (
                                        <dl className="grid gap-x-5 gap-y-1.5 text-sm sm:grid-cols-2 print:grid-cols-2">
                                            <PrintField
                                                label="DNI"
                                                value={dni}
                                            />
                                            {fields.map((field) => (
                                                <PrintField
                                                    key={field}
                                                    label={
                                                        contactFields[field]
                                                            .label
                                                    }
                                                    value={profile?.[field]}
                                                />
                                            ))}
                                        </dl>
                                    )}
                                </section>
                            );
                        })}

                        <section>
                            <h3 className="mb-1 border-b border-slate-200 text-sm font-bold print:break-after-avoid-page">
                                Datos de PRE INSCRIPCIÓN
                            </h3>
                            <dl className="grid gap-x-5 gap-y-1.5 text-sm sm:grid-cols-2 print:grid-cols-2">
                                <PrintField
                                    label="Referencia de la ficha"
                                    value={entry.reference}
                                />
                                <PrintField
                                    label="Referencia anterior"
                                    value={entry.priorReference}
                                />
                                <PrintField
                                    label="Curso"
                                    value={entry.course}
                                />
                                {!entry.awaitingPlacement && (
                                    <>
                                        <PrintField
                                            label="División"
                                            value={entry.division}
                                        />
                                        <PrintField
                                            label="Modalidad"
                                            value={entry.modality}
                                        />
                                        <PrintField
                                            label="Modalidad confirmada el"
                                            value={entry.modalityChosenAt}
                                        />
                                    </>
                                )}
                                <PrintField
                                    label="Origen"
                                    value={
                                        sources[entry.source] ?? entry.source
                                    }
                                />
                                <PrintField
                                    label="Estado"
                                    value={
                                        entry.preRegistered
                                            ? 'Preinscripto'
                                            : 'Pendiente'
                                    }
                                />
                                <PrintField
                                    label="PRE INSCRIPCIÓN enviada el"
                                    value={entry.submittedAt}
                                />
                                <PrintField
                                    label="Revisión académica"
                                    value={
                                        entry.academicReview
                                            ? 'Pendiente'
                                            : 'Sin pendientes'
                                    }
                                />
                                <PrintField
                                    label="Datos de contacto revisados el"
                                    value={entry.contactReviewedAt}
                                />
                                <PrintField
                                    label="Libre Deuda 2026"
                                    value={
                                        entry.hasDebtDocument
                                            ? 'Adjunto'
                                            : 'Sin adjunto'
                                    }
                                />
                                <PrintField
                                    label="Comprobante de pago"
                                    value={
                                        entry.paymentUploaded
                                            ? paymentStatusLabel(
                                                  entry.paymentReviewStatus,
                                              )
                                            : 'Sin adjunto'
                                    }
                                />
                                {entry.paymentReviewStatus ===
                                    'correction_requested' && (
                                    <PrintField
                                        label="Motivo de corrección del comprobante"
                                        value={entry.paymentReviewReason}
                                    />
                                )}
                            </dl>
                        </section>

                        {entry.portalForm &&
                            entry.portalForm.fields.length > 0 && (
                                <section>
                                    <h3 className="mb-1 border-b border-slate-200 text-sm font-bold print:break-after-avoid-page">
                                        Respuestas complementarias · Versión{' '}
                                        {entry.portalForm.version}
                                    </h3>
                                    <dl className="grid gap-2 text-sm">
                                        {entry.portalForm.fields.map(
                                            (field) => (
                                                <PrintField
                                                    key={field.id}
                                                    label={field.label}
                                                    value={
                                                        entry.portalForm
                                                            ?.answers[field.id]
                                                    }
                                                />
                                            ),
                                        )}
                                    </dl>
                                </section>
                            )}
                    </article>
                ))}
            </div>
        </main>
    );
}
