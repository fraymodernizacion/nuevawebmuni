import { Form, Head } from '@inertiajs/react';
import {
    ArrowDownRight,
    ClipboardCheck,
    FileText,
    GraduationCap,
    Printer,
    Search,
} from 'lucide-react';
import { useState } from 'react';
import { ContactReviewDetails } from '@/components/education/ContactReview';
import type { ContactReviewStatus } from '@/components/education/ContactReview';
import {
    CourseOverview,
    courseLabel,
    levelLabels,
} from '@/components/education/CourseOverview';
import type { Overview } from '@/components/education/CourseOverview';
import {
    AttachmentActions,
    AttachmentPreview,
} from '@/components/education/EnrollmentAttachment';
import type { SelectedAttachment } from '@/components/education/EnrollmentAttachment';
import { EnrollmentForm } from '@/components/education/EnrollmentForm';
import type { Grades } from '@/components/education/EnrollmentForm';
import { EnrollmentStatus } from '@/components/education/EnrollmentStatus';
import { PaymentReview } from '@/components/education/PaymentReview';
import type { PaymentReviewRecord } from '@/components/education/PaymentReview';
import { Errors, Portal } from '@/components/education/Portal';
import { ProcedureAnswers } from '@/components/procedure-fields';
import type { ProcedureForm } from '@/components/procedure-fields';
import {
    assign,
    index,
    printCourse,
    printStudent,
} from '@/routes/education/secretary';
import type { Enrollment } from './enrollments';

type Entry = Enrollment & {
    studentDni: string;
    hasDebtDocument: boolean;
    paymentVersion: string | null;
    paymentReviews: PaymentReviewRecord[];
    source: string;
    contactChanges: string[];
    contactReviewStatus: ContactReviewStatus;
};
const queues = [
    { key: 'payment', title: 'Comprobantes por revisar', icon: ClipboardCheck },
    { key: 'academic', title: 'Asignaciones académicas', icon: GraduationCap },
    { key: 'documents', title: 'Documentación pendiente', icon: FileText },
] as const;
type Queue = (typeof queues)[number]['key'];

type Props = {
    enrollments: {
        data: Entry[];
        next_page_url: string | null;
        prev_page_url: string | null;
    };
    preOpen: boolean;
    paymentOpen: boolean;
    procedureForm: ProcedureForm | null;
    grades: Grades;
    modalities: Record<string, string>;
    overview: Overview;
    queues: Record<Queue, number>;
    divisions: string[];
    filters: {
        dni: string | null;
        q: string | null;
        status: string | null;
        level: string | null;
        grade: number | null;
        review: boolean;
        queue: Queue | null;
        division: string | null;
        modality: string | null;
    };
    notice?: string;
};

export default function Secretary({
    enrollments,
    preOpen,
    paymentOpen,
    procedureForm,
    grades,
    modalities,
    overview,
    queues: queueCounts,
    divisions,
    filters,
    notice,
}: Props) {
    const [attachment, setAttachment] = useState<SelectedAttachment | null>(
        null,
    );
    const { dni, q, status, level, grade, review, queue, division, modality } =
        filters;
    const activeCourse =
        level && grade !== null
            ? `${levelLabels[level]} · ${courseLabel(level, grade)}`
            : null;
    const hasFilters = Boolean(
        q ||
        dni ||
        status ||
        activeCourse ||
        review ||
        queue ||
        division ||
        modality,
    );
    const rosterQuery = { dni, q, level, grade, division, modality };

    return (
        <Portal signedIn>
            <Head title="Secretaría" />
            <h1 className="mb-4 text-3xl font-extrabold tracking-tight sm:mb-5 sm:text-4xl">
                Secretaría
            </h1>
            {notice && (
                <p
                    role="status"
                    className="mb-4 rounded-lg bg-leaf/12 p-3 font-bold text-leaf"
                >
                    {notice}
                </p>
            )}
            <section className="mb-5" aria-labelledby="secretary-queues">
                <h2
                    id="secretary-queues"
                    className="mb-3 text-xl font-extrabold"
                >
                    Bandeja de pendientes
                </h2>
                <div className="grid gap-3 sm:grid-cols-3">
                    {queues.map(({ key, title, icon: Icon }) => (
                        <a
                            key={key}
                            href={`${index.url({ query: { ...rosterQuery, queue: queue === key ? undefined : key } })}#padron`}
                            aria-current={queue === key ? 'true' : undefined}
                            className={`flex items-center gap-3 rounded-xl border p-3.5 transition hover:border-leaf hover:bg-paper ${queue === key ? 'border-leaf bg-paper' : 'border-pine/15 bg-white'}`}
                        >
                            <Icon
                                size={22}
                                className="shrink-0 text-leaf"
                                aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 font-bold">
                                {title}
                            </span>
                            <span className="text-xl font-extrabold text-leaf tabular-nums">
                                {queueCounts[key]}
                            </span>
                            <ArrowDownRight
                                size={16}
                                className="shrink-0 text-leaf"
                                aria-hidden="true"
                            />
                        </a>
                    ))}
                </div>
            </section>
            {preOpen && (
                <details className="panel mb-5">
                    <summary className="min-h-11 cursor-pointer text-lg font-bold sm:text-xl">
                        Registrar preinscripción presencial
                    </summary>
                    <div className="mt-4">
                        <EnrollmentForm
                            grades={grades}
                            inPerson
                            modalities={modalities}
                            procedureForm={procedureForm ?? undefined}
                        />
                    </div>
                </details>
            )}
            <CourseOverview overview={overview} />
            <section id="padron" className="panel scroll-mt-4">
                <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-xl font-bold">
                        Padrón e inscripciones
                    </h2>
                    {activeCourse && (
                        <span className="rounded-md bg-paper px-2 py-1 text-sm font-bold">
                            {activeCourse}
                        </span>
                    )}
                    {queue && (
                        <span className="rounded-md bg-paper px-2 py-1 text-sm font-bold">
                            {queues.find(({ key }) => key === queue)?.title}
                        </span>
                    )}
                    {review && queue !== 'academic' && (
                        <span className="rounded-md bg-amber-50 px-2 py-1 text-sm font-bold text-amber-950">
                            En revisión académica
                        </span>
                    )}
                    {level && grade !== null && (
                        <a
                            className="button-outline sm:ml-auto"
                            href={printCourse.url({ query: { level, grade } })}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <Printer size={16} aria-hidden="true" />
                            Imprimir curso completo
                        </a>
                    )}
                </div>
                <Form
                    key={JSON.stringify(filters)}
                    {...index.form()}
                    options={{ preserveScroll: true }}
                    className="my-4"
                >
                    {({ errors, processing }) => (
                        <>
                            {activeCourse && (
                                <>
                                    <input
                                        type="hidden"
                                        name="level"
                                        value={level ?? ''}
                                    />
                                    <input
                                        type="hidden"
                                        name="grade"
                                        value={grade ?? ''}
                                    />
                                </>
                            )}
                            {review && (
                                <input type="hidden" name="review" value="1" />
                            )}
                            {queue && (
                                <input
                                    type="hidden"
                                    name="queue"
                                    value={queue}
                                />
                            )}
                            <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
                                <label className="max-w-xl min-w-0 flex-1 text-sm font-bold">
                                    Buscar en el padrón
                                    <input
                                        name="q"
                                        type="search"
                                        className="field"
                                        maxLength={120}
                                        placeholder="Nombre, DNI del alumno o tutor, teléfono o referencia"
                                        defaultValue={q ?? dni ?? ''}
                                    />
                                </label>
                                <label className="text-sm font-bold">
                                    Estado
                                    <select
                                        name="status"
                                        className="field"
                                        defaultValue={status ?? ''}
                                    >
                                        <option value="">Todos</option>
                                        <option value="submitted">
                                            Preinscriptos
                                        </option>
                                        <option value="pending">
                                            Pendientes
                                        </option>
                                        <option value="paid">
                                            Con pago cargado
                                        </option>
                                        <option value="approved">
                                            Comprobante aprobado
                                        </option>
                                        <option value="correction_requested">
                                            Comprobante a corregir
                                        </option>
                                    </select>
                                </label>
                                <label className="text-sm font-bold">
                                    División
                                    <select
                                        name="division"
                                        className="field"
                                        defaultValue={division ?? ''}
                                    >
                                        <option value="">Todas</option>
                                        {divisions.map((item) => (
                                            <option key={item} value={item}>
                                                {item}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="text-sm font-bold">
                                    Modalidad
                                    <select
                                        name="modality"
                                        className="field"
                                        defaultValue={modality ?? ''}
                                    >
                                        <option value="">Todas</option>
                                        {Object.entries(modalities).map(
                                            ([code, label]) => (
                                                <option key={code} value={code}>
                                                    {label}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </label>
                                <button
                                    className="button-outline w-full sm:w-auto"
                                    disabled={processing}
                                >
                                    <Search size={16} aria-hidden="true" />
                                    Buscar
                                </button>
                                {hasFilters && (
                                    <a
                                        href={`${index.url()}#padron`}
                                        className="inline-flex min-h-11 items-center justify-center px-2 text-sm font-bold text-leaf underline"
                                    >
                                        Ver todas las fichas
                                    </a>
                                )}
                            </div>
                            <Errors errors={errors} />
                        </>
                    )}
                </Form>
                {enrollments.data.length === 0 ? (
                    <p className="text-pine/80">No hay fichas para mostrar.</p>
                ) : (
                    <table
                        className="block w-full text-left text-sm lg:table"
                        role="table"
                        aria-label="Fichas del padrón"
                    >
                        <thead
                            className="hidden bg-paper lg:table-header-group"
                            role="rowgroup"
                        >
                            <tr role="row">
                                {[
                                    'Alumno',
                                    'Curso y modalidad',
                                    'Estado',
                                    'Documentos',
                                ].map((label) => (
                                    <th key={label} scope="col" className="p-3">
                                        {label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody
                            className="grid gap-4 lg:table-row-group"
                            role="rowgroup"
                        >
                            {enrollments.data.map((entry) => (
                                <tr
                                    key={entry.reference}
                                    role="row"
                                    className="grid min-w-0 gap-3 rounded-xl border border-pine/15 bg-paper/60 p-4 lg:table-row lg:rounded-none lg:border-0 lg:border-b lg:bg-white lg:p-0"
                                >
                                    <th
                                        scope="row"
                                        role="rowheader"
                                        className="block min-w-0 text-left lg:table-cell lg:p-3 lg:align-top"
                                    >
                                        <span className="block text-base font-bold break-words lg:text-sm">
                                            {entry.studentName}
                                        </span>
                                        <span className="block font-normal text-pine/75">
                                            <span className="lg:sr-only">
                                                DNI{' '}
                                            </span>
                                            {entry.studentDni}
                                        </span>
                                    </th>
                                    <td
                                        role="cell"
                                        className="block min-w-0 text-pine/85 lg:table-cell lg:p-3 lg:align-top"
                                    >
                                        {entry.course ?? 'Curso pendiente'}
                                        {entry.modality && (
                                            <span className="block">
                                                {entry.modality}
                                            </span>
                                        )}
                                    </td>
                                    <td
                                        role="cell"
                                        className="block min-w-0 lg:table-cell lg:p-3 lg:align-top"
                                    >
                                        <EnrollmentStatus
                                            received={entry.preRegistered}
                                            paid={entry.paymentUploaded}
                                            paymentReviewStatus={
                                                entry.paymentReviewStatus
                                            }
                                        />
                                        {entry.academicReview && (
                                            <Assignment
                                                entry={entry}
                                                grades={grades}
                                                modalities={modalities}
                                            />
                                        )}
                                        <ProcedureAnswers
                                            submission={entry.portalForm}
                                        />
                                        {entry.contactProfile && (
                                            <ContactReviewDetails
                                                profile={entry.contactProfile}
                                                changes={entry.contactChanges}
                                                status={
                                                    entry.contactReviewStatus
                                                }
                                            />
                                        )}
                                    </td>
                                    <td
                                        role="cell"
                                        className="block min-w-0 lg:table-cell lg:p-3 lg:align-top"
                                    >
                                        <a
                                            className="button-outline mb-2"
                                            href={printStudent.url({
                                                enrollment: entry.reference,
                                            })}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <Printer
                                                size={16}
                                                aria-hidden="true"
                                            />
                                            Imprimir ficha
                                            <span className="sr-only">
                                                {' '}
                                                de {entry.studentName}
                                            </span>
                                        </a>
                                        {entry.hasDebtDocument ||
                                        entry.paymentUploaded ? (
                                            <div className="grid gap-3 border-t border-pine/15 pt-3 lg:gap-2 lg:border-0 lg:pt-0">
                                                {entry.hasDebtDocument && (
                                                    <AttachmentActions
                                                        attachment={{
                                                            enrollment:
                                                                entry.reference,
                                                            studentName:
                                                                entry.studentName,
                                                            kind: 'debt',
                                                        }}
                                                        onPreview={
                                                            setAttachment
                                                        }
                                                    />
                                                )}
                                                {entry.paymentUploaded && (
                                                    <AttachmentActions
                                                        attachment={{
                                                            enrollment:
                                                                entry.reference,
                                                            studentName:
                                                                entry.studentName,
                                                            kind: 'payment',
                                                        }}
                                                        onPreview={
                                                            setAttachment
                                                        }
                                                    />
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-pine/70">
                                                Sin adjuntos
                                            </span>
                                        )}
                                        {queue === 'documents' && (
                                            <ul className="my-2 grid gap-1 text-sm font-semibold text-amber-950">
                                                {!entry.hasDebtDocument && (
                                                    <li>Falta Libre Deuda</li>
                                                )}
                                                {paymentOpen &&
                                                    entry.preRegistered &&
                                                    !entry.paymentUploaded && (
                                                        <li>
                                                            Falta comprobante de
                                                            pago
                                                        </li>
                                                    )}
                                            </ul>
                                        )}
                                        <div className="mt-2 grid gap-2">
                                            <PaymentReview
                                                key={
                                                    entry.paymentVersion ??
                                                    'no-payment'
                                                }
                                                reference={entry.reference}
                                                version={
                                                    entry.preRegistered
                                                        ? entry.paymentVersion
                                                        : null
                                                }
                                                status={
                                                    entry.paymentReviewStatus
                                                }
                                                reviews={entry.paymentReviews}
                                            />
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                {(enrollments.prev_page_url || enrollments.next_page_url) && (
                    <nav
                        className="mt-4 flex flex-wrap gap-3"
                        aria-label="Paginación"
                    >
                        {enrollments.prev_page_url && (
                            <a
                                className="button-outline"
                                href={`${enrollments.prev_page_url}#padron`}
                            >
                                Anterior
                            </a>
                        )}
                        {enrollments.next_page_url && (
                            <a
                                className="button-outline"
                                href={`${enrollments.next_page_url}#padron`}
                            >
                                Siguiente
                            </a>
                        )}
                    </nav>
                )}
            </section>
            {attachment && (
                <AttachmentPreview
                    attachment={attachment}
                    onClose={() => setAttachment(null)}
                />
            )}
        </Portal>
    );
}

function Assignment({
    entry,
    grades,
    modalities,
}: {
    entry: Entry;
    grades: Grades;
    modalities: Record<string, string>;
}) {
    const [level, setLevel] = useState(entry.level ?? 'secundario');
    const [grade, setGrade] = useState(entry.grade ?? grades[level][0]);
    const courseFixed =
        entry.preRegistered && entry.level !== null && entry.grade !== null;

    return (
        <details className="mt-1">
            <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-amber-800 lg:min-h-0 lg:py-1">
                Revisión académica
            </summary>
            <Form
                {...assign.form({ enrollment: entry.reference })}
                errorBag={`assignment-${entry.reference}`}
                className="mt-2 grid gap-2"
            >
                {({ errors, processing }) => (
                    <>
                        {courseFixed ? (
                            <>
                                <input
                                    type="hidden"
                                    name="level"
                                    value={level}
                                />
                                <input
                                    type="hidden"
                                    name="grade"
                                    value={grade}
                                />
                            </>
                        ) : (
                            <>
                                <label className="font-bold">
                                    Nivel
                                    <select
                                        className="field"
                                        name="level"
                                        value={level}
                                        onChange={(event) => {
                                            setLevel(event.target.value);
                                            setGrade(
                                                grades[event.target.value][0],
                                            );
                                        }}
                                    >
                                        <option value="inicial">Inicial</option>
                                        <option value="primario">
                                            Primario
                                        </option>
                                        <option value="secundario">
                                            Secundario
                                        </option>
                                    </select>
                                </label>
                                <label className="font-bold">
                                    Sala, grado o año
                                    <select
                                        className="field"
                                        name="grade"
                                        value={grade}
                                        onChange={(event) =>
                                            setGrade(Number(event.target.value))
                                        }
                                    >
                                        {grades[level].map((value) => (
                                            <option key={value} value={value}>
                                                {value}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </>
                        )}
                        {level === 'secundario' && grade > 1 && (
                            <label className="font-bold">
                                Modalidad cursada
                                <select
                                    className="field"
                                    name="modality"
                                    defaultValue=""
                                    required
                                >
                                    <option value="" disabled>
                                        Seleccioná la modalidad
                                    </option>
                                    {Object.entries(modalities).map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </label>
                        )}
                        <Errors errors={errors} />
                        <button
                            disabled={processing}
                            className="button-outline"
                        >
                            Guardar asignación
                        </button>
                    </>
                )}
            </Form>
        </details>
    );
}
