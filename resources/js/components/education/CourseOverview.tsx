import {
    ArrowDownRight,
    BookOpen,
    ChevronDown,
    Layers3,
    Printer,
} from 'lucide-react';
import { useState } from 'react';
import { index, printCourse } from '@/routes/education/secretary';

type Counts = {
    total: number;
    preRegistered: number;
    pending: number;
    payments: number;
    review: number;
};

type Course = Counts & { grade: number; modalities: Record<string, number> };

export type Overview = {
    totals: Counts;
    levels: Record<string, { totals: Counts; courses: Course[] }>;
    capacities: {
        code: string;
        label: string;
        reserved: number;
        available: number;
        limit: number;
    }[];
};

export const levelLabels: Record<string, string> = {
    inicial: 'Nivel Inicial',
    primario: 'Nivel Primario',
    secundario: 'Nivel Secundario',
};

export function courseLabel(level: string, grade: number) {
    if (level === 'inicial') {
        return `Sala de ${grade} años`;
    }

    return `${grade}.º ${level === 'primario' ? 'grado' : 'año'}`;
}

const metrics: { key: keyof Counts; label: string; column: string }[] = [
    { key: 'total', label: 'Fichas en el padrón', column: 'Fichas' },
    {
        key: 'preRegistered',
        label: 'PRE INSCRIPCIONES recibidas',
        column: 'Preinscriptos',
    },
    {
        key: 'pending',
        label: 'PRE INSCRIPCIONES pendientes',
        column: 'Por enviar',
    },
    {
        key: 'payments',
        label: 'Comprobantes de pago cargados',
        column: 'Con pago cargado',
    },
    { key: 'review', label: 'En revisión académica', column: 'En revisión' },
];

export function CourseOverview({ overview }: { overview: Overview }) {
    const [wideLayout] = useState(
        () =>
            typeof window !== 'undefined' &&
            window.matchMedia('(min-width: 48rem)').matches,
    );
    const defaultLevel =
        Object.entries(overview.levels).find(
            ([, level]) => level.totals.total > 0,
        )?.[0] ?? Object.keys(overview.levels)[0];

    return (
        <section className="mb-6 grid gap-4" aria-labelledby="school-overview">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                    id="school-overview"
                    className="flex items-center gap-2 text-2xl font-extrabold"
                >
                    <Layers3 aria-hidden="true" size={22} /> Resumen general
                    2027
                </h2>
                <a
                    className="button-outline w-full sm:w-auto"
                    href={index.url() + '#padron'}
                >
                    Ir al padrón <ArrowDownRight aria-hidden="true" size={17} />
                </a>
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {metrics.map(({ key, label }) => (
                    <div
                        key={key}
                        className={`rounded-xl border border-pine/12 bg-white p-3.5 sm:p-4 ${key === 'total' ? 'col-span-2 sm:col-span-1' : ''}`}
                    >
                        <dt className="text-sm font-bold text-pine/75">
                            {label}
                        </dt>
                        <dd className="mt-1 text-3xl font-extrabold tabular-nums">
                            {key === 'review' ? (
                                <a
                                    className="inline-flex min-h-11 items-center text-leaf hover:underline sm:min-h-0"
                                    href={`${index.url({ query: { review: 1 } })}#padron`}
                                    aria-label={`Ver fichas en revisión académica (${overview.totals.review})`}
                                >
                                    {overview.totals.review}
                                </a>
                            ) : (
                                overview.totals[key]
                            )}
                        </dd>
                    </div>
                ))}
            </dl>

            {!!overview.capacities.length && (
                <section className="panel" aria-labelledby="capacity">
                    <h3 id="capacity" className="text-lg font-bold">
                        Cupos de modalidad · 1.º de secundaria
                    </h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {overview.capacities.map(
                            ({ code, label, reserved, available, limit }) => (
                                <div
                                    className="rounded-lg bg-paper p-3"
                                    key={code}
                                >
                                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                                        <p className="font-bold">{label}</p>
                                        <p className="tabular-nums">
                                            {reserved} de {limit} reservados
                                        </p>
                                    </div>
                                    <progress
                                        aria-label={`Cupos reservados de ${label}`}
                                        value={reserved}
                                        max={limit}
                                        className="mt-2 h-2 w-full accent-leaf"
                                    />
                                    <p className="text-sm font-semibold text-leaf">
                                        {available} disponibles
                                    </p>
                                </div>
                            ),
                        )}
                    </div>
                </section>
            )}

            <div className="grid gap-3">
                {Object.entries(overview.levels).map(
                    ([level, { totals, courses }]) => (
                        <details
                            key={level}
                            open={wideLayout || level === defaultLevel}
                            className="panel group"
                        >
                            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg [&::-webkit-details-marker]:hidden">
                                <BookOpen
                                    aria-hidden="true"
                                    size={18}
                                    className="shrink-0 text-leaf"
                                />
                                <span className="min-w-0 flex-1 text-base font-bold sm:text-lg">
                                    {levelLabels[level]}
                                </span>
                                <span className="shrink-0 text-sm text-pine/75">
                                    {totals.total}{' '}
                                    {totals.total === 1 ? 'ficha' : 'fichas'}
                                </span>
                                <ChevronDown
                                    aria-hidden="true"
                                    size={18}
                                    className="shrink-0 transition-transform group-open:rotate-180"
                                />
                            </summary>
                            <table
                                className="mt-2 block w-full text-sm md:table"
                                role="table"
                                aria-label={`Resumen por curso de ${levelLabels[level]}`}
                            >
                                <thead
                                    className="hidden bg-paper md:table-header-group"
                                    role="rowgroup"
                                >
                                    <tr role="row">
                                        <th
                                            scope="col"
                                            className="p-2.5 text-left"
                                        >
                                            Curso
                                        </th>
                                        {metrics.map(({ key, column }) => (
                                            <th
                                                key={key}
                                                scope="col"
                                                className="px-2 py-2.5 text-right"
                                            >
                                                {column}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody
                                    className="grid gap-3 md:table-row-group"
                                    role="rowgroup"
                                >
                                    {courses.map((course) => (
                                        <tr
                                            key={course.grade}
                                            role="row"
                                            className="grid grid-cols-6 gap-x-2 gap-y-2 rounded-xl border border-pine/12 bg-paper/60 p-3 md:table-row md:rounded-none md:border-0 md:border-b md:bg-white md:p-0 md:last:border-0"
                                        >
                                            <th
                                                scope="row"
                                                role="rowheader"
                                                className="col-span-6 block min-w-0 text-left md:table-cell md:p-2.5"
                                            >
                                                <a
                                                    href={`${index.url({ query: { level, grade: course.grade } })}#padron`}
                                                    className="flex min-h-11 items-center justify-between gap-2 rounded-md text-base font-bold text-leaf hover:underline md:inline-flex md:min-h-0 md:text-sm"
                                                    aria-label={`Ver padrón de ${courseLabel(level, course.grade)}, ${levelLabels[level]}`}
                                                >
                                                    {courseLabel(
                                                        level,
                                                        course.grade,
                                                    )}
                                                    <ArrowDownRight
                                                        size={17}
                                                        aria-hidden="true"
                                                        className="shrink-0 md:hidden"
                                                    />
                                                </a>
                                                {course.total > 0 && (
                                                    <a
                                                        href={printCourse.url({
                                                            query: {
                                                                level,
                                                                grade: course.grade,
                                                            },
                                                        })}
                                                        className="ml-2 inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 text-xs font-bold text-leaf hover:underline"
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        aria-label={`Imprimir planilla de ${courseLabel(level, course.grade)}, ${levelLabels[level]}`}
                                                    >
                                                        <Printer
                                                            size={15}
                                                            aria-hidden="true"
                                                        />
                                                        Imprimir
                                                    </a>
                                                )}
                                                {level === 'secundario' &&
                                                    Object.keys(
                                                        course.modalities,
                                                    ).length > 0 && (
                                                        <p className="mt-0.5 text-sm font-normal text-pine/75">
                                                            MMO{' '}
                                                            {course.modalities
                                                                .MMO ?? 0}{' '}
                                                            · Agropecuaria{' '}
                                                            {course.modalities
                                                                .AGRO ?? 0}
                                                        </p>
                                                    )}
                                            </th>
                                            {metrics.map(({ key, column }) => (
                                                <td
                                                    key={key}
                                                    role="cell"
                                                    className={`${key === 'payments' || key === 'review' ? 'col-span-3' : 'col-span-2'} block min-w-0 rounded-md bg-white px-2 py-1.5 text-left tabular-nums md:table-cell md:rounded-none md:bg-transparent md:py-2.5 md:text-right`}
                                                >
                                                    <span className="block text-xs leading-tight text-pine/80 md:hidden">
                                                        {column}
                                                    </span>
                                                    <span className="font-bold md:font-normal">
                                                        {course[key]}
                                                    </span>
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </details>
                    ),
                )}
            </div>
        </section>
    );
}
