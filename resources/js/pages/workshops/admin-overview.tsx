import { Link, useRemember } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarCheck,
    ClipboardList,
    LayoutGrid,
    Search,
    UsersRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WorkshopCover } from '@/components/workshops/cover';
import type { Workshop } from './types';

export type WorkshopSeasonData = {
    enrolled: number;
    cancelled: number;
    attendance: number;
};

export type SeasonStatistics = WorkshopSeasonData & {
    workshops: number;
    participants: number;
};

type CatalogProps = {
    workshops: Workshop[];
    seasonData: Record<number, WorkshopSeasonData>;
    archived: boolean;
    workshopHref: (id: number) => string;
};

function normalized(value: string) {
    return value
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLocaleLowerCase('es');
}

const number = new Intl.NumberFormat('es-AR');
const alphabet = new Intl.Collator('es-AR', {
    sensitivity: 'base',
    numeric: true,
});

export function workshopStatus(workshop: Workshop) {
    if (!workshop.visible) {
        return 'Oculto';
    }

    if (!workshop.open) {
        return 'Inscripción cerrada';
    }

    if (
        workshop.forced_full ||
        (workshop.capacity !== null &&
            workshop.registrations_count >= workshop.capacity)
    ) {
        return 'Sin vacantes';
    }

    return 'Inscripción abierta';
}

export function Status({ workshop }: { workshop: Workshop }) {
    const status = workshopStatus(workshop);

    return (
        <span
            className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-medium ${status === 'Inscripción abierta' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}
        >
            {status}
        </span>
    );
}

export function SeasonSummary({ stats }: { stats: SeasonStatistics }) {
    const metrics = [
        { label: 'Talleres', value: stats.workshops, icon: LayoutGrid },
        { label: 'Inscripciones', value: stats.enrolled, icon: ClipboardList },
        {
            label: 'Personas inscritas',
            value: stats.participants,
            icon: UsersRound,
        },
        {
            label: 'Asistencias registradas',
            value: stats.attendance,
            icon: CalendarCheck,
        },
    ];

    return (
        <dl className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
            {metrics.map(({ label, value, icon: Icon }) => (
                <div
                    key={label}
                    className="flex min-w-0 items-start gap-3 rounded-xl border bg-card p-3 sm:p-4"
                >
                    <div className="hidden rounded-lg bg-primary/10 p-2 text-primary sm:block">
                        <Icon className="size-4" aria-hidden="true" />
                    </div>
                    <div>
                        <dt className="text-xs font-medium text-muted-foreground sm:text-sm">
                            {label}
                        </dt>
                        <dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
                            {number.format(value)}
                        </dd>
                    </div>
                </div>
            ))}
        </dl>
    );
}

const selectClass = 'h-11 w-full rounded-md border bg-background px-3 text-sm';
const emptyFilters = { search: '', venue: '', status: '', sort: 'name' };

export function WorkshopDirectory({
    workshops,
    seasonData,
    archived,
    workshopHref,
}: CatalogProps) {
    const [filters, setFilters] = useRemember(
        emptyFilters,
        'workshops:directory',
    );
    const [showFilters, setShowFilters] = useRemember(
        false,
        'workshops:filters',
    );
    const venues = [...new Set(workshops.map(({ venue }) => venue))].sort(
        alphabet.compare,
    );
    const terms = normalized(filters.search.trim()).split(/\s+/);
    const results = workshops
        .filter((workshop) => {
            const haystack = normalized(
                [
                    workshop.name,
                    workshop.venue,
                    workshop.instructor,
                    workshop.schedule,
                ].join(' '),
            );

            return (
                terms.every((term) => haystack.includes(term)) &&
                (!filters.venue || workshop.venue === filters.venue) &&
                (archived ||
                    !filters.status ||
                    workshopStatus(workshop) === filters.status)
            );
        })
        .sort(
            (left, right) =>
                (filters.sort === 'enrollment'
                    ? seasonData[right.id].enrolled -
                      seasonData[left.id].enrolled
                    : 0) ||
                (filters.sort === 'venue'
                    ? alphabet.compare(left.venue, right.venue)
                    : 0) ||
                alphabet.compare(left.name, right.name),
        );
    const canReset = !!(
        filters.search ||
        filters.venue ||
        filters.status ||
        filters.sort !== 'name'
    );

    return (
        <section
            aria-labelledby="workshop-directory"
            className="grid min-w-0 gap-3"
        >
            <div className="grid gap-3 rounded-2xl border bg-card p-4 sm:p-5">
                <h2 id="workshop-directory" className="text-lg font-semibold">
                    Buscar talleres
                </h2>
                <div className="flex items-end gap-2">
                    <label className="relative grid min-w-0 flex-1 gap-1 text-sm font-medium">
                        <span className="sr-only">
                            Buscar por taller, sede, docente u horario
                        </span>
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground"
                        />
                        <Input
                            type="search"
                            className="h-11 pl-10 text-base sm:text-sm"
                            value={filters.search}
                            onChange={(event) =>
                                setFilters({
                                    ...filters,
                                    search: event.target.value,
                                })
                            }
                            placeholder="Taller, sede, docente u horario"
                        />
                    </label>
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 lg:hidden"
                        aria-expanded={showFilters}
                        aria-controls="directory-filters"
                        onClick={() => setShowFilters(!showFilters)}
                    >
                        Filtros y orden
                    </Button>
                </div>
                <div
                    id="directory-filters"
                    className={`gap-3 sm:grid-cols-2 lg:grid ${showFilters ? 'grid' : 'hidden'} ${archived ? 'lg:grid-cols-2' : 'lg:grid-cols-3'}`}
                >
                    <label className="grid min-w-0 gap-1 text-sm font-medium">
                        Sede
                        <select
                            className={selectClass}
                            aria-label="Sede"
                            value={filters.venue}
                            onChange={(event) =>
                                setFilters({
                                    ...filters,
                                    venue: event.target.value,
                                })
                            }
                        >
                            <option value="">Todas las sedes</option>
                            {venues.map((venue) => (
                                <option key={venue}>{venue}</option>
                            ))}
                        </select>
                    </label>
                    {!archived && (
                        <label className="grid min-w-0 gap-1 text-sm font-medium">
                            Estado público
                            <select
                                className={selectClass}
                                aria-label="Estado público"
                                value={filters.status}
                                onChange={(event) =>
                                    setFilters({
                                        ...filters,
                                        status: event.target.value,
                                    })
                                }
                            >
                                <option value="">Todos los estados</option>
                                <option>Inscripción abierta</option>
                                <option>Inscripción cerrada</option>
                                <option>Sin vacantes</option>
                                <option>Oculto</option>
                            </select>
                        </label>
                    )}
                    <label className="grid min-w-0 gap-1 text-sm font-medium">
                        Ordenar por
                        <select
                            className={selectClass}
                            aria-label="Ordenar por"
                            value={filters.sort}
                            onChange={(event) =>
                                setFilters({
                                    ...filters,
                                    sort: event.target.value,
                                })
                            }
                        >
                            <option value="name">Nombre</option>
                            <option value="venue">Sede</option>
                            <option value="enrollment">
                                Más inscripciones
                            </option>
                        </select>
                    </label>
                </div>
            </div>
            <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 px-1">
                <p aria-live="polite" className="text-sm text-muted-foreground">
                    {results.length === 1
                        ? '1 taller'
                        : `${results.length} talleres`}
                </p>
                {canReset && (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setFilters(emptyFilters)}
                    >
                        Limpiar búsqueda
                    </Button>
                )}
            </div>
            {!results.length && (
                <p className="rounded-xl border bg-card p-5 text-sm">
                    No se encontraron talleres con esta búsqueda.
                </p>
            )}
            <ul className="grid gap-2">
                {results.map((workshop) => (
                    <li key={workshop.id}>
                        <Link
                            href={workshopHref(workshop.id)}
                            className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3 hover:border-primary/50 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring sm:gap-4 sm:p-4"
                        >
                            <WorkshopCover workshop={workshop} compact />
                            <div className="grid min-w-0 gap-1 wrap-anywhere md:grid-cols-[minmax(0,1fr)_minmax(8.5rem,auto)] md:items-center md:gap-4">
                                <div>
                                    <h3 className="font-semibold">
                                        {workshop.name}
                                    </h3>
                                    <p className="text-sm text-muted-foreground">
                                        {workshop.venue} · {workshop.schedule}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 md:justify-end">
                                    {!archived && (
                                        <Status workshop={workshop} />
                                    )}
                                    <span className="text-xs font-medium text-muted-foreground tabular-nums sm:text-sm">
                                        {number.format(
                                            seasonData[workshop.id].enrolled,
                                        )}
                                        {!archived && workshop.capacity !== null
                                            ? ` / ${number.format(workshop.capacity)}`
                                            : ''}
                                        {' inscripciones'}
                                    </span>
                                </div>
                            </div>
                            <ArrowRight
                                className="size-4 text-primary sm:size-5"
                                aria-hidden="true"
                            />
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export function WorkshopStatistics({
    workshops,
    seasonData,
    archived,
    workshopHref,
    stats,
}: CatalogProps & { stats: SeasonStatistics }) {
    const sorted = [...workshops].sort(
        (left, right) =>
            seasonData[right.id].enrolled - seasonData[left.id].enrolled ||
            alphabet.compare(left.name, right.name),
    );
    const maxEnrollment = sorted[0] ? seasonData[sorted[0].id].enrolled : 0;

    return (
        <section
            aria-labelledby="workshop-statistics"
            className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-5"
        >
            <div className="grid gap-1">
                <h2 id="workshop-statistics" className="text-lg font-semibold">
                    Actividad por taller
                </h2>
                <p className="text-sm text-muted-foreground">
                    Una persona puede tener varias inscripciones. Las
                    asistencias cuentan cada presencia registrada.
                </p>
                <p className="text-sm font-medium">
                    {number.format(stats.cancelled)} bajas registradas en la
                    temporada
                </p>
            </div>
            {!sorted.length && (
                <p className="text-sm text-muted-foreground">
                    No hay talleres registrados en la temporada.
                </p>
            )}
            <ul className="divide-y">
                {sorted.map((workshop) => {
                    const counts = seasonData[workshop.id];

                    return (
                        <li
                            key={workshop.id}
                            className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                        >
                            <div className="min-w-0">
                                <Link
                                    className="inline-flex min-h-8 items-center gap-2 font-semibold text-primary hover:underline"
                                    href={workshopHref(workshop.id)}
                                >
                                    {workshop.name}
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="size-4 shrink-0"
                                    />
                                </Link>
                                <div className="max-w-80">
                                    {maxEnrollment > 0 && (
                                        <div
                                            aria-hidden="true"
                                            className="my-1 h-1.5 overflow-hidden rounded-full bg-muted"
                                        >
                                            <div
                                                className="h-full rounded-full bg-primary"
                                                style={{
                                                    width: `${(counts.enrolled / maxEnrollment) * 100}%`,
                                                }}
                                            />
                                        </div>
                                    )}
                                    <p className="text-sm text-muted-foreground">
                                        {workshop.venue}
                                    </p>
                                </div>
                            </div>
                            <dl className="grid grid-cols-3 gap-3 text-sm sm:min-w-64 sm:text-right">
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Inscripciones
                                    </dt>
                                    <dd className="font-semibold tabular-nums">
                                        {counts.enrolled}
                                        {!archived && workshop.capacity !== null
                                            ? ` / ${workshop.capacity}`
                                            : ''}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Asistencias
                                    </dt>
                                    <dd className="font-semibold tabular-nums">
                                        {counts.attendance}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Bajas
                                    </dt>
                                    <dd className="font-semibold tabular-nums">
                                        {counts.cancelled}
                                    </dd>
                                </div>
                            </dl>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
