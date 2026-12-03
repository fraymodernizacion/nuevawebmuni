import { ProcedureAnswers } from '@/components/procedure-fields';
import { Form, Head } from '@inertiajs/react';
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
import { Errors, Portal } from '@/components/education/Portal';
import { assign, index } from '@/routes/education/secretary';
import type { Enrollment } from './enrollments';

type Entry = Enrollment & {
    studentDni: string;
    source: string;
    contactChanges: string[];
    contactReviewStatus: ContactReviewStatus;
};
type Props = {
    enrollments: {
        data: Entry[];
        next_page_url: string | null;
        prev_page_url: string | null;
    };
    preOpen: boolean;
    grades: Grades;
    modalities: Record<string, string>;
    overview: Overview;
    filters: {
        dni: string | null;
        level: string | null;
        grade: number | null;
        review: boolean;
    };
    notice?: string;
};

export default function Secretary({
    enrollments,
    preOpen,
    grades,
    modalities,
    overview,
    filters,
    notice,
}: Props) {
    const [attachment, setAttachment] = useState<SelectedAttachment | null>(
        null,
    );
    const { dni, level, grade, review } = filters;
    const activeCourse =
        level && grade !== null
            ? `${levelLabels[level]} · ${courseLabel(level, grade)}`
            : null;
    const hasFilters = Boolean(dni || activeCourse || review);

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
            <CourseOverview overview={overview} />
            {preOpen && (
                <details className="panel mb-5">
                    <summary className="min-h-11 cursor-pointer text-lg font-bold sm:text-xl">
                        Registrar preinscripción presencial
                    </summary>
                    <div className="mt-4">
                        <EnrollmentForm grades={grades} inPerson />
                    </div>
                </details>
            )}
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
                    {review && (
                        <span className="rounded-md bg-amber-50 px-2 py-1 text-sm font-bold text-amber-950">
                            En revisión académica
                        </span>
                    )}
                </div>
                <Form
                    {...index.form()}
                    options={{ preserveScroll: true }}
                    className="my-4 max-w-lg"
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
                            <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
                                <label className="text-sm font-bold">
                                    DNI del alumno
                                    <input
                                        name="dni"
                                        className="field"
                                        inputMode="numeric"
                                        pattern="[0-9]{7,8}"
                                        defaultValue={dni ?? ''}
                                    />
                                </label>
                                <button
                                    className="button-outline w-full sm:w-auto"
                                    disabled={processing}
                                >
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
                                        <span
                                            className={`inline-flex rounded-md px-2 py-1 font-bold ${entry.preRegistered ? 'bg-leaf/10 text-leaf' : 'bg-amber-50 text-amber-950'}`}
                                        >
                                            {entry.preRegistered
                                                ? 'Preinscripto'
                                                : 'Pendiente'}
                                        </span>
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
                                        {entry.preRegistered ||
                                        entry.paymentUploaded ? (
                                            <div className="grid gap-3 border-t border-pine/15 pt-3 lg:gap-2 lg:border-0 lg:pt-0">
                                                {entry.preRegistered && (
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
