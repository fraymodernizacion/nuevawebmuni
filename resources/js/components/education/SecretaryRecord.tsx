import { Form } from '@inertiajs/react';
import { Printer, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ProcedureAnswers } from '@/components/procedure-fields';
import type { Enrollment } from '@/pages/education/enrollments';
import {
    note,
    printStudent,
    reviewDocument,
    update,
} from '@/routes/education/secretary';
import {
    ContactInput,
    ContactReviewDetails,
    contactGroups,
} from './ContactReview';
import type { ContactReviewStatus } from './ContactReview';
import { courseLabel, levelLabels } from './CourseOverview';
import { AttachmentActions, AttachmentPreview } from './EnrollmentAttachment';
import type { SelectedAttachment } from './EnrollmentAttachment';
import { DniField } from './EnrollmentForm';
import type { Grades } from './EnrollmentForm';
import { PaymentReview } from './PaymentReview';
import type { PaymentReviewRecord } from './PaymentReview';
import { Errors } from './Portal';

export type Movement = {
    id: number;
    student: string;
    reference: string;
    actor: string;
    action: string;
    date: string;
    details: {
        reason?: string;
        changes?: Record<string, [string | null, string | null]>;
    };
};
export type Entry = Enrollment & {
    studentDni: string;
    guardianDni: string;
    alternateGuardianDni: string | null;
    division: string | null;
    modalityCode: string | null;
    version: string;
    debtVersion: string | null;
    paymentVersion: string | null;
    paymentReviews: PaymentReviewRecord[];
    contactChanges: string[];
    contactReviewStatus: ContactReviewStatus;
    history: Movement[];
};
type Options = {
    grades: Grades;
    modalities: Record<string, string>;
    restrictedLevels?: boolean;
};

export function Drawer({
    title,
    children,
    onClose,
}: {
    title: string;
    children: ReactNode;
    onClose: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    return (
        <dialog
            ref={dialog}
            aria-labelledby="record-title"
            onClose={onClose}
            className="fixed inset-y-0 right-0 m-0 ml-auto h-dvh max-h-dvh w-full max-w-2xl overflow-y-auto overscroll-contain bg-white text-pine shadow-xl backdrop:bg-pine/50"
        >
            <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-pine/15 bg-white px-5 py-4">
                <h2 id="record-title" className="text-xl font-extrabold">
                    {title}
                </h2>
                <button
                    aria-label="Cerrar panel"
                    className="rounded-full bg-paper p-2"
                    onClick={() => dialog.current?.close()}
                >
                    <X />
                </button>
            </header>
            <div className="grid gap-5 p-5 sm:p-7">{children}</div>
        </dialog>
    );
}

const labels: Record<string, string> = {
    student_dni: 'DNI del alumno',
    guardian_dni: 'DNI del tutor',
    alternate_guardian_dni: 'DNI del segundo tutor',
    level: 'Nivel',
    grade: 'Curso',
    division: 'División',
    modality: 'Modalidad',
    student: 'Alumno',
    guardian: 'Tutor',
    alternate_guardian: 'Segundo tutor',
    name: 'Nombre',
    phone: 'Teléfono',
    address: 'Domicilio',
    birth_date: 'Nacimiento',
    email: 'Correo',
    alternate_phone: 'Otro teléfono',
    relationship: 'Parentesco',
};
export function Timeline({
    events,
    global = false,
}: {
    events: Movement[];
    global?: boolean;
}) {
    if (!events.length) {
        return (
            <p className="text-sm text-pine/70">Sin movimientos registrados.</p>
        );
    }

    return (
        <ol className="divide-y divide-pine/10">
            {events.map((event) => (
                <li
                    key={event.id}
                    className="grid gap-1 py-3 text-sm wrap-anywhere"
                >
                    <p className="font-bold">
                        {global && event.student + ' · '}
                        {event.action}
                    </p>
                    <p className="text-xs text-pine/70">
                        {event.date} · {event.actor}
                    </p>
                    {event.details.reason && (
                        <p className="whitespace-pre-wrap">
                            {event.details.reason}
                        </p>
                    )}
                    {Object.entries(event.details.changes ?? {}).map(
                        ([key, [from, to]]) => (
                            <p key={key}>
                                {key.startsWith('answers.')
                                    ? key.slice(8).replace(/ \([^)]*\)$/, '')
                                    : key
                                          .split('.')
                                          .filter((k) => k !== 'contact')
                                          .map((k) => labels[k] ?? k)
                                          .join(' · ')}{' '}
                                <span className="text-pine/60">
                                    {from || '—'}
                                </span>{' '}
                                → <strong>{to || '—'}</strong>
                            </p>
                        ),
                    )}
                </li>
            ))}
        </ol>
    );
}

function EditRecord({
    entry,
    grades,
    restrictedLevels,
    modalities,
    done,
}: Options & { entry: Entry; done: () => void }) {
    const [level, setLevel] = useState(entry.level ?? '');
    const [grade, setGrade] = useState(String(entry.grade ?? ''));
    const hidePlacement =
        level === 'secundario' &&
        grade === '1' &&
        (!entry.firstYear || entry.awaitingPlacement);
    const [alternate, setAlternate] = useState(
        entry.alternateGuardianDni ?? '',
    );

    return (
        <Form
            {...update.form(entry.reference)}
            onSuccess={done}
            options={{ preserveScroll: true }}
            className="grid gap-4"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="version" value={entry.version} />
                    <h3 className="font-bold">Datos académicos</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label>
                            Nivel
                            <select
                                className="field"
                                name="level"
                                value={level}
                                required={
                                    entry.preRegistered || restrictedLevels
                                }
                                onChange={(e) => {
                                    setLevel(e.target.value);
                                    setGrade('');
                                }}
                            >
                                {!restrictedLevels && (
                                    <option value="">Pendiente</option>
                                )}
                                {Object.entries(levelLabels)
                                    .filter(([level]) => level in grades)
                                    .map(([k, v]) => (
                                        <option value={k} key={k}>
                                            {v}
                                        </option>
                                    ))}
                            </select>
                        </label>
                        <label>
                            Curso
                            <select
                                className="field"
                                name="grade"
                                value={grade}
                                required={!!level}
                                onChange={(e) => setGrade(e.target.value)}
                            >
                                <option value="">Elegir curso</option>
                                {grades[level]?.map((n) => (
                                    <option key={n} value={n}>
                                        {courseLabel(level, n)}
                                    </option>
                                ))}
                            </select>
                        </label>
                        {!hidePlacement && (
                            <label>
                                División
                                <input
                                    className="field"
                                    name="division"
                                    maxLength={12}
                                    defaultValue={entry.division ?? ''}
                                />
                            </label>
                        )}
                        {level === 'secundario' && !hidePlacement && (
                            <label>
                                Modalidad
                                <select
                                    key={grade}
                                    className="field"
                                    name="modality"
                                    defaultValue={
                                        Number(grade) === entry.grade
                                            ? (entry.modalityCode ?? '')
                                            : ''
                                    }
                                >
                                    <option value="">Sin asignar</option>
                                    {Object.entries(modalities).map(
                                        ([k, v]) => (
                                            <option key={k} value={k}>
                                                {v}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </label>
                        )}
                    </div>
                    {entry.firstYear && entry.modality && (
                        <p className="rounded-lg bg-amber-50 p-3 text-sm">
                            Cambiar el curso o la modalidad puede liberar el
                            cupo reservado en {entry.modality}.
                        </p>
                    )}
                    {contactGroups.map(({ key, label, fields }) => (
                        <fieldset
                            className="grid gap-3 rounded-xl border border-pine/15 p-4 sm:grid-cols-2"
                            key={key}
                        >
                            <legend className="px-1 font-bold">{label}</legend>
                            {key === 'student' ? (
                                <DniField
                                    name="student_dni"
                                    label="DNI del alumno"
                                    original={entry.studentDni}
                                />
                            ) : key === 'guardian' ? (
                                <DniField
                                    name="guardian_dni"
                                    label="DNI del tutor"
                                    original={entry.guardianDni}
                                />
                            ) : (
                                <label className="text-sm font-bold">
                                    DNI (opcional)
                                    <input
                                        name="alternate_guardian_dni"
                                        inputMode="numeric"
                                        pattern="[0-9]{7,8}"
                                        className="field"
                                        value={alternate}
                                        onChange={(e) =>
                                            setAlternate(e.target.value)
                                        }
                                    />
                                </label>
                            )}
                            {(key !== 'alternate_guardian' || alternate) &&
                                fields.map((f) => (
                                    <ContactInput
                                        key={f}
                                        group={key}
                                        field={f}
                                        value={entry.contactProfile?.[key]?.[f]}
                                    />
                                ))}
                        </fieldset>
                    ))}
                    {entry.portalForm?.fields.map((f) => (
                        <label className="font-bold" key={f.id}>
                            {f.label}
                            <textarea
                                className="field"
                                required={f.required}
                                name={'answers[' + f.id + ']'}
                                defaultValue={
                                    entry.portalForm?.answers[f.id] ?? ''
                                }
                                maxLength={f.kind === 'textarea' ? 2000 : 250}
                            />
                        </label>
                    ))}
                    <label className="flex items-start gap-3 rounded-lg bg-amber-50 p-4 text-sm">
                        <input
                            type="checkbox"
                            name="confirmed"
                            value="1"
                            required
                            className="mt-1 size-5 shrink-0"
                        />
                        Verifiqué los cambios. Los DNI de los tutores determinan
                        quién puede acceder a esta ficha y a sus documentos.
                    </label>
                    <Errors errors={errors} />
                    <button className="button" disabled={processing}>
                        Guardar cambios
                    </button>
                </>
            )}
        </Form>
    );
}

export function Badge({
    status,
    uploaded,
}: {
    status: Entry['debtReviewStatus'];
    uploaded: boolean;
}) {
    const [text, color] =
        status === 'approved'
            ? ['Aprobado', 'bg-emerald-50 text-emerald-800']
            : status === 'correction_requested'
              ? ['A corregir', 'bg-orange-100 text-orange-900']
              : uploaded
                ? ['Por revisar', 'bg-sky-50 text-sky-800']
                : ['Sin archivo', 'bg-slate-100 text-slate-600'];

    return (
        <span
            className={
                'inline-flex rounded-md px-2 py-1 text-xs font-bold ' + color
            }
        >
            {text}
        </span>
    );
}

function DocumentReview({
    entry,
    kind,
    onPreview,
}: {
    entry: Entry;
    kind: SelectedAttachment['kind'];
    onPreview: (file: SelectedAttachment) => void;
}) {
    const debt = kind === 'debt';
    const version = debt ? entry.debtVersion : entry.paymentVersion;
    const status = debt ? entry.debtReviewStatus : entry.paymentReviewStatus;
    const reason = debt ? entry.debtReviewReason : entry.paymentReviewReason;
    const [decision, setDecision] = useState('');

    return (
        <section className="grid gap-3 rounded-xl border border-pine/15 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold">
                    {debt ? 'Libre Deuda 2026' : 'Comprobante de pago'}
                </h3>
                <Badge status={status} uploaded={!!version} />
            </div>
            {reason && (
                <p className="rounded-md bg-orange-50 p-3 text-sm wrap-anywhere">
                    {reason}
                </p>
            )}
            {version && (
                <AttachmentActions
                    attachment={{
                        enrollment: entry.reference,
                        kind,
                        studentName: entry.studentName,
                    }}
                    onPreview={onPreview}
                />
            )}
            {!debt && (
                <PaymentReview
                    reference={entry.reference}
                    version={entry.preRegistered ? version : null}
                    status={status}
                    reviews={entry.paymentReviews}
                />
            )}
            {entry.preRegistered && version && (
                <Form
                    {...reviewDocument.form({
                        enrollment: entry.reference,
                        kind,
                    })}
                    errorBag={'review-' + kind}
                    className="grid gap-3"
                    options={{ preserveScroll: true }}
                >
                    {({ errors, processing }) => (
                        <>
                            <input
                                type="hidden"
                                name="version"
                                value={version}
                            />
                            <label className="text-sm font-bold">
                                Acción sobre el archivo
                                <select
                                    name="decision"
                                    className="field"
                                    value={decision}
                                    onChange={(e) =>
                                        setDecision(e.target.value)
                                    }
                                >
                                    <option value="">Elegir acción</option>
                                    {debt && !status && (
                                        <>
                                            <option value="approved">
                                                Aprobar Libre Deuda
                                            </option>
                                            <option value="correction_requested">
                                                Solicitar corrección
                                            </option>
                                        </>
                                    )}
                                    <option value="remove">
                                        Eliminar y pedir nueva carga
                                    </option>
                                </select>
                            </label>
                            {decision && decision !== 'approved' && (
                                <label className="text-sm font-bold">
                                    Motivo visible para el tutor
                                    <textarea
                                        className="field"
                                        name="reason"
                                        required
                                        maxLength={500}
                                    />
                                </label>
                            )}
                            {decision === 'remove' && (
                                <label className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-900">
                                    <input
                                        type="checkbox"
                                        required
                                        name="confirm"
                                        value="1"
                                    />
                                    Confirmo que quiero eliminar este archivo
                                    definitivamente. Se conserva la pre
                                    inscripción y se habilita una nueva carga.
                                </label>
                            )}
                            {decision === 'correction_requested' && (
                                <p className="text-sm">
                                    El archivo se conservará hasta que el tutor
                                    lo reemplace.
                                </p>
                            )}
                            <Errors errors={errors} />
                            {decision && (
                                <button
                                    disabled={processing}
                                    className={
                                        decision === 'remove'
                                            ? 'button !bg-red-800'
                                            : 'button'
                                    }
                                >
                                    {decision === 'remove'
                                        ? 'Eliminar archivo'
                                        : 'Confirmar revisión'}
                                </button>
                            )}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}

export function SecretaryRecord({
    entry,
    notice,
    onClose,
    ...options
}: Options & { entry: Entry; notice?: string; onClose: () => void }) {
    const [tab, setTab] = useState('Ficha');
    const [preview, setPreview] = useState<SelectedAttachment | null>(null);

    return (
        <Drawer title={entry.studentName} onClose={onClose}>
            <div>
                <p className="text-sm font-semibold">
                    DNI {entry.studentDni} · {entry.course ?? 'Curso pendiente'}
                </p>
                <p className="text-sm">{entry.modality}</p>
            </div>
            <nav className="flex flex-wrap gap-2">
                {['Ficha', 'Editar ficha', 'Historial y notas'].map((t) => (
                    <button
                        className={t === tab ? 'button' : 'button-outline'}
                        key={t}
                        onClick={() => setTab(t)}
                    >
                        {t}
                    </button>
                ))}
            </nav>
            {notice && (
                <p
                    role="status"
                    className="rounded-lg bg-emerald-50 p-3 text-sm"
                >
                    {notice}
                </p>
            )}
            {tab === 'Editar ficha' ? (
                <EditRecord
                    {...options}
                    entry={entry}
                    done={() => setTab('Ficha')}
                />
            ) : tab === 'Historial y notas' ? (
                <>
                    <Form
                        {...note.form(entry.reference)}
                        resetOnSuccess
                        className="grid gap-3"
                    >
                        {({ errors, processing }) => (
                            <>
                                <label className="font-bold">
                                    Nota interna de Secretaría
                                    <textarea
                                        className="field"
                                        name="note"
                                        required
                                        rows={3}
                                        maxLength={1500}
                                        placeholder="Solo la verá el personal autorizado"
                                    />
                                </label>
                                <Errors errors={errors} />
                                <button
                                    disabled={processing}
                                    className="button justify-self-start"
                                >
                                    Guardar nota
                                </button>
                            </>
                        )}
                    </Form>
                    <Timeline events={entry.history} />
                </>
            ) : (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold">
                            {entry.preRegistered
                                ? 'Pre inscripción recibida'
                                : 'Pre inscripción pendiente'}
                        </p>
                        <a
                            className="button-outline"
                            href={printStudent.url(entry.reference)}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <Printer size={16} />
                            Imprimir ficha
                        </a>
                    </div>
                    {entry.academicReview && (
                        <button
                            onClick={() => setTab('Editar ficha')}
                            className="rounded-lg bg-amber-100 p-3 font-bold"
                        >
                            Completar asignación académica →
                        </button>
                    )}
                    <p className="text-sm">
                        DNI del tutor {entry.guardianDni}
                        {entry.alternateGuardianDni &&
                            ' · Segundo tutor ' + entry.alternateGuardianDni}
                    </p>
                    {entry.contactProfile && (
                        <ContactReviewDetails
                            profile={entry.contactProfile}
                            changes={entry.contactChanges}
                            status={entry.contactReviewStatus}
                        />
                    )}
                    <ProcedureAnswers submission={entry.portalForm} />
                    {(['debt', 'payment'] as const).map((kind) => (
                        <DocumentReview
                            key={kind + entry.version}
                            entry={entry}
                            kind={kind}
                            onPreview={setPreview}
                        />
                    ))}
                </>
            )}
            {preview && (
                <AttachmentPreview
                    attachment={preview}
                    onClose={() => setPreview(null)}
                />
            )}
        </Drawer>
    );
}
