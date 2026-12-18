import { Head, Link, router } from '@inertiajs/react';
import {
    ChartColumn,
    ChevronRight,
    ClipboardList,
    FileSpreadsheet,
    History,
    Inbox,
    Mail,
    GraduationCap,
    AlertCircle,
    Wallet,
    FileCheck,
    Plus,
    Printer,
    Search,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    CourseOverview,
    courseLabel,
    levelLabels,
} from '@/components/education/CourseOverview';
import type { Overview } from '@/components/education/CourseOverview';
import { EnrollmentForm } from '@/components/education/EnrollmentForm';
import type { Grades } from '@/components/education/EnrollmentForm';
import { Portal } from '@/components/education/Portal';
import {
    Badge,
    Drawer,
    SecretaryRecord,
    Timeline,
} from '@/components/education/SecretaryRecord';
import type { Entry, Movement } from '@/components/education/SecretaryRecord';
import type { ProcedureForm } from '@/components/procedure-fields';
import { index as mailSettings } from '@/routes/admin/mail';
import { index, printCourse } from '@/routes/education/secretary';

const queues = {
    debt: 'Libres de deuda por revisar',
    payment: 'Pagos por revisar',
    corrections: 'A corregir',
    academic: 'Datos académicos',
    documents: 'Faltan archivos',
    pending: 'Sin enviar',
};
type Queue = keyof typeof queues;
type Page<T> = {
    data: T[];
    total: number;
    current_page: number;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};
type Props = {
    enrollments: Page<Entry>;
    history: Page<Movement> | null;
    preOpen: boolean;
    procedureForm: ProcedureForm | null;
    grades: Grades;
    modalities: Record<string, string>;
    overview: Overview;
    queues: Record<Queue, number>;
    hidePlacement: boolean;
    restrictedLevels: boolean;
    divisions: string[];
    filters: {
        dni: string | null;
        q: string | null;
        level: string | null;
        grade: number | null;
        division: string | null;
        modality: string | null;
        status: string | null;
        queue: Queue | null;
        review: boolean;
    };
    notice?: string;
};
function Pagination({ page }: { page: Page<unknown> }) {
    return (
        page.last_page > 1 && (
            <nav className="flex items-center justify-between gap-2 p-4 text-sm">
                {page.prev_page_url ? (
                    <Link
                        className="button-outline"
                        href={page.prev_page_url + '#padron'}
                    >
                        Anterior
                    </Link>
                ) : (
                    <span />
                )}
                {page.current_page} de {page.last_page}
                {page.next_page_url ? (
                    <Link
                        className="button-outline"
                        href={page.next_page_url + '#padron'}
                    >
                        Siguiente
                    </Link>
                ) : (
                    <span />
                )}
            </nav>
        )
    );
}
const tabs = [
    ['padron', 'Padrón', ClipboardList],
    ['pending', 'Pendientes', Inbox],
    ['stats', 'Estadísticas y cupos', ChartColumn],
    ['history', 'Historial', History],
] as const;
const pill = (active: boolean) =>
    'rounded-lg px-3 py-2 text-sm font-semibold transition ' +
    (active ? 'bg-leaf text-white' : 'bg-paper hover:bg-leaf/10');
export default function Secretary({
    enrollments,
    history,
    preOpen,
    procedureForm,
    grades,
    modalities,
    overview,
    queues: counts,
    divisions,
    hidePlacement,
    restrictedLevels,
    filters,
    notice,
}: Props) {
    const { q, dni, level, grade, division, modality, status, queue, review } =
        filters;
    const [view, setView] = useState<string>(
        history ? 'history' : queue || review ? 'pending' : 'padron',
    );
    const [selected, setSelected] = useState<string | null>(null);
    const selectedEntry = enrollments.data.find(
        (e) => e.reference === selected,
    );
    const [search, setSearch] = useState(q ?? dni ?? '');
    const [within, setWithin] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const current = {
        q: q ?? dni,
        level,
        grade,
        division,
        modality,
        status,
        queue,
        review: review ? 1 : null,
    };
    const query = { ...current, history: view === 'history' ? 1 : null };
    const visit = (
        values: Record<string, number | string | null>,
        replace = false,
    ) => {
        clearTimeout(timer.current);
        router.get(
            index.url(),
            Object.fromEntries(
                Object.entries(values).filter(
                    ([, v]) => v !== null && v !== '',
                ),
            ),
            { preserveState: true, preserveScroll: true, replace },
        );
    };
    function find(value: string) {
        setView('padron');
        visit(
            within ? { q: value, level, grade, division } : { q: value },
            true,
        );
    }
    function reset() {
        setSearch('');
        setWithin(false);
        setView('padron');
        visit({});
    }
    const pending = view === 'pending';
    const showList = view === 'padron' || pending;

    return (
        <Portal signedIn>
            <Head title="Secretaría escolar" />
            <header className="mb-5 grid gap-4 rounded-2xl bg-[#103d65] p-5 text-white shadow-sm sm:flex sm:items-end sm:justify-between sm:p-6">
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold text-blue-100">
                        <GraduationCap size={20} /> Escuela Municipal · Ciclo
                        2027
                    </p>
                    <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                        Secretaría escolar
                    </h1>{' '}
                    {restrictedLevels && (
                        <p className="mt-1 text-sm text-blue-100">
                            {Object.keys(grades)
                                .map((level) => levelLabels[level])
                                .join(' · ')}
                        </p>
                    )}
                </div>
                <div className="flex flex-wrap gap-2">
                    {preOpen && (
                        <button
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#103d65]"
                            onClick={() => setSelected('new')}
                        >
                            <Plus size={18} /> Alta presencial
                        </button>
                    )}
                    {!restrictedLevels && (
                        <Link
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/50 px-4 text-sm font-semibold text-white hover:bg-white/10"
                            href={mailSettings('escuela')}
                        >
                            <Mail size={17} /> Correos automáticos
                        </Link>
                    )}
                </div>
            </header>
            <form
                role="search"
                onSubmit={(e) => {
                    e.preventDefault();
                    find(search);
                }}
                className="mb-5"
            >
                <div className="flex min-h-16 items-center gap-2 rounded-2xl border border-leaf/35 bg-white p-2 pl-4 shadow-sm focus-within:ring-2 focus-within:ring-leaf">
                    <Search className="shrink-0 text-leaf" size={24} />
                    <input
                        aria-label="Buscar alumnos"
                        type="search"
                        className="min-w-0 flex-1 px-1 py-2 text-lg outline-none placeholder:text-pine/55"
                        placeholder="Nombre, DNI o teléfono"
                        maxLength={120}
                        value={search}
                        onChange={(e) => {
                            const value = e.target.value;
                            setSearch(value);
                            clearTimeout(timer.current);
                            timer.current = setTimeout(() => find(value), 350);
                        }}
                    />
                    <button className="button">Buscar</button>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-pine/75">
                    <span>
                        {within && level
                            ? 'Búsqueda limitada a la selección'
                            : 'Buscá también por referencia o DNI de cualquiera de los tutores.'}
                    </span>
                    {level && (
                        <label className="flex items-center gap-2 font-bold">
                            <input
                                type="checkbox"
                                checked={within}
                                onChange={(e) => setWithin(e.target.checked)}
                            />
                            Solo en{' '}
                            {grade
                                ? courseLabel(level, grade)
                                : levelLabels[level]}{' '}
                            {division}
                        </label>
                    )}
                </div>
            </form>
            {notice && !selectedEntry && (
                <p
                    role="status"
                    className="mb-4 rounded-xl bg-emerald-100 p-3 font-semibold"
                >
                    {notice}
                </p>
            )}
            {showList && (
                <section
                    aria-label="Accesos rápidos a las colas"
                    className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                    {(
                        [
                            [
                                'debt',
                                'Libre Deuda',
                                FileCheck,
                                'text-blue-800 bg-blue-50',
                            ],
                            [
                                'payment',
                                'Pagos',
                                Wallet,
                                'text-indigo-800 bg-indigo-50',
                            ],
                            [
                                'corrections',
                                'Correcciones',
                                AlertCircle,
                                'text-amber-900 bg-amber-50',
                            ],
                            [
                                'academic',
                                'Asignación',
                                GraduationCap,
                                'text-emerald-800 bg-emerald-50',
                            ],
                        ] as const
                    ).map(([key, label, Icon, tone]) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={queue === key && pending}
                            className={
                                'flex min-h-20 items-center gap-2 rounded-xl border px-3 text-left shadow-sm aria-pressed:ring-2 aria-pressed:ring-leaf ' +
                                tone
                            }
                            onClick={() => {
                                setView('pending');
                                visit({
                                    ...current,
                                    queue: key,
                                    review: null,
                                    status: null,
                                });
                            }}
                        >
                            <Icon
                                className="size-5 shrink-0"
                                aria-hidden="true"
                            />
                            <span className="min-w-0">
                                <strong className="block text-2xl leading-none">
                                    {counts[key]}
                                </strong>
                                <span className="text-xs font-semibold sm:text-sm">
                                    {label}
                                </span>
                            </span>
                        </button>
                    ))}
                </section>
            )}
            <nav
                className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-pine/15 bg-white p-1 sm:flex sm:flex-wrap"
                aria-label="Secciones de Secretaría"
            >
                {tabs.map(([key, title, Icon]) => (
                    <button
                        key={key}
                        className={
                            'flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-bold ' +
                            (view === key
                                ? 'bg-leaf text-white'
                                : 'text-pine/75 hover:bg-paper')
                        }
                        aria-pressed={view === key}
                        onClick={() => {
                            clearTimeout(timer.current);
                            setView(key);

                            if (key !== 'stats') {
                                visit({
                                    ...current,
                                    review: null,
                                    queue: key === 'pending' ? 'debt' : null,
                                    status: null,
                                    history: key === 'history' ? 1 : null,
                                });
                            }
                        }}
                    >
                        <Icon size={17} />
                        {title}
                    </button>
                ))}
            </nav>
            {view === 'stats' && <CourseOverview overview={overview} />}
            {view === 'history' && (
                <section className="panel">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-xl font-bold">
                            Historial del padrón
                        </h2>
                        <button
                            className="text-sm font-bold text-leaf"
                            onClick={() => {
                                setSearch('');
                                visit({ history: 1 });
                            }}
                        >
                            Ver todo el ciclo
                        </button>
                    </div>
                    {history && (
                        <>
                            <Timeline events={history.data} global />
                            <Pagination page={history} />
                        </>
                    )}
                </section>
            )}
            {showList && (
                <>
                    {pending && (
                        <div className="mb-4 grid grid-cols-2 gap-2 sm:max-w-lg">
                            {(['documents', 'pending'] as const).map((key) => (
                                <button
                                    key={key}
                                    onClick={() =>
                                        visit({
                                            ...current,
                                            queue: queue === key ? null : key,
                                            review: null,
                                            status: null,
                                        })
                                    }
                                    className={
                                        'rounded-xl border p-3 text-left text-sm font-semibold ' +
                                        (queue === key
                                            ? 'border-leaf bg-leaf text-white'
                                            : 'border-pine/15 bg-white hover:border-leaf')
                                    }
                                >
                                    <span className="block text-2xl font-extrabold">
                                        {counts[key]}
                                    </span>
                                    {queues[key]}
                                </button>
                            ))}
                        </div>
                    )}
                    <section
                        id="padron"
                        className="overflow-hidden rounded-2xl border border-pine/15 bg-white"
                    >
                        <details className="p-4 sm:p-5">
                            <summary className="min-h-8 cursor-pointer font-bold text-leaf">
                                Filtros del padrón{' '}
                                {level && (
                                    <span className="ml-1 text-sm font-medium text-pine/75">
                                        ·{' '}
                                        {grade
                                            ? courseLabel(level, grade)
                                            : levelLabels[level]}{' '}
                                        {division}
                                    </span>
                                )}
                            </summary>
                            <div className="mt-2 grid gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        className={pill(!level)}
                                        onClick={() => {
                                            setWithin(false);
                                            visit({
                                                ...current,
                                                level: null,
                                                grade: null,
                                                division: null,
                                                modality: null,
                                            });
                                        }}
                                    >
                                        {restrictedLevels
                                            ? 'Mis niveles'
                                            : 'Todos los niveles'}
                                    </button>
                                    {Object.entries(levelLabels)
                                        .filter(([key]) => key in grades)
                                        .map(([key, label]) => (
                                            <button
                                                key={key}
                                                className={pill(key === level)}
                                                onClick={() =>
                                                    visit({
                                                        ...current,
                                                        level: key,
                                                        grade: null,
                                                        division: null,
                                                        modality: null,
                                                    })
                                                }
                                            >
                                                {label.replace('Nivel ', '')}{' '}
                                                <span className="ml-1 opacity-75">
                                                    {
                                                        overview.levels[key]
                                                            .totals.total
                                                    }
                                                </span>
                                            </button>
                                        ))}
                                </div>
                                {level && (
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            className={pill(!grade)}
                                            onClick={() =>
                                                visit({
                                                    ...current,
                                                    grade: null,
                                                    division: null,
                                                })
                                            }
                                        >
                                            Todos los cursos
                                        </button>
                                        {overview.levels[level].courses.map(
                                            (course) => (
                                                <button
                                                    key={course.grade}
                                                    className={pill(
                                                        course.grade === grade,
                                                    )}
                                                    onClick={() =>
                                                        visit({
                                                            ...current,
                                                            grade: course.grade,
                                                            modality:
                                                                level ===
                                                                    'secundario' &&
                                                                course.grade ===
                                                                    1
                                                                    ? null
                                                                    : modality,
                                                            division: null,
                                                        })
                                                    }
                                                >
                                                    {courseLabel(
                                                        level,
                                                        course.grade,
                                                    )}{' '}
                                                    · {course.total}
                                                </button>
                                            ),
                                        )}
                                    </div>
                                )}
                                <div className="flex flex-wrap items-center gap-2 text-sm">
                                    {!hidePlacement && (
                                        <select
                                            aria-label="División"
                                            className="min-h-10 max-w-full rounded-lg border border-pine/20 px-3"
                                            value={division ?? ''}
                                            onChange={(e) =>
                                                visit({
                                                    ...current,
                                                    division: e.target.value,
                                                })
                                            }
                                        >
                                            <option value="">
                                                Todas las divisiones
                                            </option>
                                            {divisions.map((d) => (
                                                <option key={d} value={d}>
                                                    División {d}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <select
                                        aria-label="Estado"
                                        className="min-h-10 max-w-full rounded-lg border border-pine/20 px-3"
                                        value={status ?? ''}
                                        onChange={(e) =>
                                            visit({
                                                ...current,
                                                status: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">
                                            Todos los estados
                                        </option>
                                        <option value="submitted">
                                            Pre inscripción recibida
                                        </option>
                                        <option value="pending">
                                            Pendiente de envío
                                        </option>
                                        <option value="paid">
                                            Pago adjunto
                                        </option>
                                        <option value="approved">
                                            Pago aprobado
                                        </option>
                                        <option value="correction_requested">
                                            Pago a corregir
                                        </option>
                                    </select>
                                    {!hidePlacement &&
                                        (('secundario' in grades && !level) ||
                                            level === 'secundario') && (
                                            <select
                                                aria-label="Modalidad"
                                                className="min-h-10 max-w-full rounded-lg border border-pine/20 px-3"
                                                value={modality ?? ''}
                                                onChange={(e) =>
                                                    visit({
                                                        ...current,
                                                        modality:
                                                            e.target.value,
                                                    })
                                                }
                                            >
                                                <option value="">
                                                    Todas las modalidades
                                                </option>
                                                {Object.entries(modalities).map(
                                                    ([k, v]) => (
                                                        <option
                                                            value={k}
                                                            key={k}
                                                        >
                                                            {v}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        )}
                                    <button
                                        className="inline-flex items-center gap-1 py-2 font-semibold text-leaf"
                                        onClick={reset}
                                    >
                                        <X size={15} />
                                        Limpiar filtros
                                    </button>
                                </div>
                            </div>
                        </details>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-pine/10 px-5 py-3">
                            <h2 className="font-bold" aria-live="polite">
                                {enrollments.total}{' '}
                                {enrollments.total === 1 ? 'alumno' : 'alumnos'}{' '}
                                {queue
                                    ? '· ' + queues[queue]
                                    : review
                                      ? '· Revisión académica'
                                      : ''}
                            </h2>
                            <div className="flex flex-wrap gap-2">
                                {level && grade && (
                                    <a
                                        className="button-outline"
                                        target="_blank"
                                        rel="noreferrer"
                                        href={printCourse.url({
                                            query: { level, grade, division },
                                        })}
                                    >
                                        <Printer size={16} />
                                        Imprimir{' '}
                                        {division
                                            ? 'división ' + division
                                            : 'curso'}
                                    </a>
                                )}
                                <a
                                    href={index.url({
                                        query: { ...query, export: 1 },
                                    })}
                                    className="button-outline"
                                >
                                    <FileSpreadsheet size={16} />
                                    Excel
                                </a>
                            </div>
                        </div>
                        {!enrollments.data.length ? (
                            <div className="grid justify-items-center gap-3 bg-paper/60 py-10">
                                <p>No hay alumnos para esta selección.</p>
                                <button
                                    className="button-outline"
                                    onClick={reset}
                                >
                                    Ver todo el padrón
                                </button>
                            </div>
                        ) : (
                            <table className="block w-full text-left text-sm md:table">
                                <thead className="hidden bg-paper text-xs tracking-wide text-pine/75 uppercase md:table-header-group">
                                    <tr>
                                        {[
                                            'Alumno y DNI',
                                            'Curso',
                                            'Libre Deuda',
                                            'Pago',
                                            'Ficha',
                                        ].map((h) => (
                                            <th className="px-4 py-3" key={h}>
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="block md:table-row-group">
                                    {enrollments.data.map((e) => (
                                        <tr
                                            key={e.reference}
                                            className="grid grid-cols-2 items-start gap-x-4 gap-y-2 border-t border-pine/10 p-4 odd:bg-paper/30 hover:bg-paper/80 md:table-row"
                                        >
                                            <th className="col-span-2 min-w-0 md:p-4">
                                                <button
                                                    className="text-left font-bold wrap-anywhere text-leaf hover:underline"
                                                    onClick={() =>
                                                        setSelected(e.reference)
                                                    }
                                                >
                                                    {e.studentName}
                                                </button>
                                                <span className="block text-xs font-normal text-pine/65">
                                                    DNI {e.studentDni} ·{' '}
                                                    {e.preRegistered
                                                        ? 'Recibida'
                                                        : 'Sin enviar'}
                                                </span>
                                            </th>
                                            <td className="col-span-2 md:p-4">
                                                {e.course ?? 'Curso pendiente'}
                                                <span className="block text-xs text-pine/65">
                                                    {e.modality}
                                                </span>
                                                {e.academicReview && (
                                                    <span className="text-xs font-bold text-amber-800">
                                                        Revisar asignación
                                                    </span>
                                                )}
                                            </td>
                                            <td className="md:px-4">
                                                <span className="block text-xs md:hidden">
                                                    Libre Deuda
                                                </span>
                                                <Badge
                                                    status={e.debtReviewStatus}
                                                    uploaded={e.hasDebtDocument}
                                                />
                                            </td>
                                            <td className="md:px-4">
                                                <span className="block text-xs md:hidden">
                                                    Pago
                                                </span>
                                                <Badge
                                                    status={
                                                        e.paymentReviewStatus
                                                    }
                                                    uploaded={e.paymentUploaded}
                                                />
                                            </td>
                                            <td className="col-span-2 md:pr-3">
                                                <button
                                                    aria-label={
                                                        'Ver ficha de ' +
                                                        e.studentName
                                                    }
                                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-leaf/25 px-3 text-sm font-bold whitespace-nowrap text-leaf hover:bg-paper"
                                                    onClick={() =>
                                                        setSelected(e.reference)
                                                    }
                                                >
                                                    Ver ficha{' '}
                                                    <ChevronRight size={16} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                        <Pagination page={enrollments} />
                    </section>
                </>
            )}
            {selected === 'new' && (
                <Drawer
                    title="Alta presencial"
                    onClose={() => setSelected(null)}
                >
                    <div
                        onSubmitCapture={() => {
                            clearTimeout(timer.current);
                        }}
                    >
                        <EnrollmentForm
                            grades={grades}
                            modalities={modalities}
                            procedureForm={procedureForm ?? undefined}
                            onSaved={() => setSelected(null)}
                        />
                    </div>
                </Drawer>
            )}
            {selectedEntry && (
                <SecretaryRecord
                    entry={selectedEntry}
                    restrictedLevels={restrictedLevels}
                    grades={grades}
                    modalities={modalities}
                    notice={notice}
                    onClose={() => setSelected(null)}
                />
            )}
        </Portal>
    );
}
