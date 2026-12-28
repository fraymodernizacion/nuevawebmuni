import { Link } from '@inertiajs/react';
import {
    CalendarCheck,
    Download,
    HeartPulse,
    IdCard,
    Printer,
    Ticket,
    UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import A4PrintStyle from '@/components/colonies/a4-print-style';
import AttendanceHistory from '@/components/colonies/attendance-history';
import type { AttendanceVisit } from '@/components/colonies/attendance-history';
import { Field } from '@/components/colonies/registration-form';
import { Button } from '@/components/ui/button';
import { credentials, download, edit } from '@/routes/admin/colonies';

type Participant = {
    id: number;
    name: string;
    dni: string;
    age: number;
    location: string;
    locality: string;
    gender: string;
    days: string | null;
    transport: boolean;
    medical: string[];
    attendance: string[];
    attendanceHistory: AttendanceVisit[];
};

const frequencies = [
    ['0', 'Sin asistencia'],
    ['1', '1 día'],
    ['2', '2 días'],
    ['3', '3 días'],
    ['4+', '4 días o más'],
] as const;

const percentage = new Intl.NumberFormat('es-AR', {
    style: 'percent',
    maximumFractionDigits: 1,
});
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const attendanceDate = new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
});

function venueTone(code: string): string {
    return code === 'EVITA' ? 'bg-emerald-500' : 'bg-orange-500';
}

function AgeRoster({
    rows,
    locations,
    days,
    year,
    onBack,
}: {
    rows: Participant[];
    locations: Record<string, string>;
    days: Record<string, string>;
    year: number;
    onBack: () => void;
}) {
    return (
        <section
            data-colony-print
            className="grid gap-4 rounded-lg border p-4 print:block print:border-0 print:p-0"
        >
            <A4PrintStyle orientation="landscape" />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="font-bold">Planilla por edades</h2>
                    <p className="text-sm text-muted-foreground">
                        Colonias de Verano {year}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2 print:hidden">
                    <Button type="button" variant="outline" onClick={onBack}>
                        Volver al resumen
                    </Button>
                    <Button
                        type="button"
                        disabled={!rows.length}
                        onClick={() => window.print()}
                    >
                        <Printer /> Imprimir planilla
                    </Button>
                </div>
            </div>
            {Object.entries(locations).map(([code, name]) => {
                const venue = rows.filter((row) => row.location === code);

                if (!venue.length) {
                    return null;
                }

                const ranges =
                    code === 'EVITA'
                        ? [
                              [6, 7],
                              [8, 9],
                              [10, 11],
                          ]
                        : [
                              [6, 8],
                              [9, 11],
                          ];
                const schedules = [...Object.keys(days), null];

                return (
                    <div key={code} className="grid gap-3 print:block">
                        <h3 className="font-bold print:hidden">{name}</h3>
                        {schedules.map((schedule) => {
                            const scheduled = venue.filter((row) =>
                                schedule === null
                                    ? !days[row.days ?? '']
                                    : row.days === schedule,
                            );

                            if (!scheduled.length) {
                                return null;
                            }

                            const groups = ranges.map(([min, max]) => ({
                                label: min + ' a ' + max + ' años',
                                participants: scheduled.filter(
                                    (row) => row.age >= min && row.age <= max,
                                ),
                            }));
                            groups.push({
                                label: 'Otras edades',
                                participants: scheduled.filter(
                                    (row) =>
                                        !ranges.some(
                                            ([min, max]) =>
                                                row.age >= min &&
                                                row.age <= max,
                                        ),
                                ),
                            });

                            return (
                                <section
                                    key={schedule ?? 'other'}
                                    className="grid gap-3 rounded-md border p-3 print:block print:border-0 print:p-0"
                                >
                                    <h4 className="font-semibold print:hidden">
                                        {days[schedule ?? ''] ??
                                            'Sin jornada asignada'}
                                    </h4>
                                    {groups
                                        .filter(
                                            (item) =>
                                                item.participants.length > 0,
                                        )
                                        .map(({ label, participants }) => (
                                            <div
                                                className="overflow-x-auto print:mt-3 print:overflow-visible"
                                                key={label}
                                            >
                                                <table className="colony-print-table w-full text-left text-sm">
                                                    <caption className="py-2 text-left font-semibold print:hidden">
                                                        {label} ·{' '}
                                                        {participants.length}
                                                    </caption>
                                                    <thead>
                                                        <tr className="hidden print:table-row">
                                                            <th colSpan={6}>
                                                                {name} ·{' '}
                                                                {days[
                                                                    schedule ??
                                                                        ''
                                                                ] ??
                                                                    'Sin jornada asignada'}{' '}
                                                                · {label} ·{' '}
                                                                {
                                                                    participants.length
                                                                }
                                                            </th>
                                                        </tr>
                                                        <tr className="border-b">
                                                            <th
                                                                scope="col"
                                                                className="p-2"
                                                            >
                                                                Participante
                                                            </th>
                                                            <th
                                                                scope="col"
                                                                className="p-2"
                                                            >
                                                                DNI
                                                            </th>
                                                            <th
                                                                scope="col"
                                                                className="p-2"
                                                            >
                                                                Localidad
                                                            </th>
                                                            <th
                                                                scope="col"
                                                                className="p-2"
                                                            >
                                                                Jornada
                                                            </th>
                                                            <th
                                                                scope="col"
                                                                className="p-2"
                                                            >
                                                                Línea Fray
                                                            </th>
                                                            <th
                                                                scope="col"
                                                                className="p-2"
                                                            >
                                                                Atención
                                                                especial
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {participants.map(
                                                            (row) => (
                                                                <tr
                                                                    key={row.id}
                                                                    className="border-b print:break-inside-avoid"
                                                                >
                                                                    <td className="p-2">
                                                                        {
                                                                            row.name
                                                                        }
                                                                    </td>
                                                                    <td className="p-2 tabular-nums">
                                                                        {
                                                                            row.dni
                                                                        }
                                                                    </td>
                                                                    <td className="p-2">
                                                                        {
                                                                            row.locality
                                                                        }
                                                                    </td>
                                                                    <td className="p-2">
                                                                        {days[
                                                                            row.days ??
                                                                                ''
                                                                        ] ??
                                                                            'Sin asignar'}
                                                                    </td>
                                                                    <td className="p-2">
                                                                        {row.transport
                                                                            ? 'Sí'
                                                                            : '—'}
                                                                    </td>
                                                                    <td className="p-2">
                                                                        {row
                                                                            .medical
                                                                            .length
                                                                            ? 'Sí'
                                                                            : '—'}
                                                                    </td>
                                                                </tr>
                                                            ),
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ))}
                                </section>
                            );
                        })}
                    </div>
                );
            })}
        </section>
    );
}

function attendanceMetrics(rows: Participant[]) {
    const days = new Set(rows.flatMap((row) => row.attendance)).size;
    const visits = rows.reduce(
        (total, row) => total + row.attendance.length,
        0,
    );
    const attended = rows.filter((row) => row.attendance.length > 0).length;
    const average = days ? visits / days : 0;

    return {
        days,
        attended,
        average,
        coverage: rows.length ? attended / rows.length : 0,
        dailyAttendance: rows.length ? average / rows.length : 0,
    };
}

export function Counts({
    title,
    values,
    printHidden = false,
    bars = false,
}: {
    title: string;
    values: [string, number][];
    printHidden?: boolean;
    bars?: boolean;
}) {
    const max = Math.max(1, ...values.map(([, value]) => value));

    return (
        <section
            className={
                'rounded-xl border bg-card p-4 shadow-xs sm:p-5' +
                (printHidden ? ' print:hidden' : '')
            }
        >
            <h2 className="mb-3 font-bold">{title}</h2>
            {values.length ? (
                <dl
                    className={
                        bars ? 'grid gap-3 text-sm' : 'grid gap-1.5 text-sm'
                    }
                >
                    {values.map(([key, value], position) => (
                        <div key={key + position} className="grid gap-1.5">
                            <div className="flex items-baseline justify-between gap-3">
                                <dt className="text-muted-foreground">{key}</dt>
                                <dd className="font-semibold tabular-nums">
                                    {value}
                                </dd>
                            </div>
                            {bars && (
                                <div
                                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                                    aria-hidden="true"
                                >
                                    <div
                                        className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
                                        style={{
                                            width: (value / max) * 100 + '%',
                                        }}
                                    />
                                </div>
                            )}
                        </div>
                    ))}
                </dl>
            ) : (
                <p className="text-sm text-muted-foreground">Sin registros</p>
            )}
        </section>
    );
}

export function group<T>(
    rows: T[],
    key: (row: T) => string,
): [string, number][] {
    const counts = new Map<string, number>();

    for (const row of rows) {
        const value = key(row);
        counts.set(value, (counts.get(value) ?? 0) + 1);
    }

    return Array.from(counts.entries()).sort(([a], [b]) =>
        a.localeCompare(b, 'es'),
    );
}

export default function ColonyStatistics({
    records,
    locations,
    days,
    today,
    year,
    capacities,
    peaks,
    onAttendance,
}: {
    records: Participant[];
    locations: Record<string, string>;
    days: Record<string, string>;
    today: string;
    year: number;
    capacities: Record<string, number>;
    peaks: Record<string, number>;
    onAttendance: (location: string) => void;
}) {
    const [location, setLocation] = useState('');
    const [showAgeRoster, setShowAgeRoster] = useState(false);
    const [frequency, setFrequency] =
        useState<(typeof frequencies)[number][0]>('0');
    const rows = location
        ? records.filter((row) => row.location === location)
        : records;
    const venues = Object.entries(locations)
        .filter(([code]) => !location || code === location)
        .map(([code, name]) => {
            const registered = rows.filter(
                (row) => row.location === code,
            ).length;
            const capacity = capacities[code] ?? 0;

            return {
                code,
                name,
                registered,
                capacity,
                used: peaks[code] ?? registered,
                available: Math.max(0, capacity - (peaks[code] ?? registered)),
            };
        });
    const indicators = [
        {
            label: 'Presentes hoy',
            value: rows.filter((row) => row.attendance.includes(today)).length,
            icon: CalendarCheck,
            color: 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
            iconColor: 'bg-emerald-100 dark:bg-emerald-900',
        },
        {
            label: 'Inscriptos',
            value: rows.length,
            icon: UsersRound,
            color: 'border-[#103b51] bg-[#103b51] text-white',
            iconColor: 'bg-white/15',
        },
        {
            label: 'Cupos disponibles',
            value: venues.reduce((sum, venue) => sum + venue.available, 0),
            icon: Ticket,
            color: 'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-100',
            iconColor: 'bg-sky-100 dark:bg-sky-900',
        },
        {
            label: 'Atención especial',
            value: rows.filter((row) => row.medical.length).length,
            icon: HeartPulse,
            color: 'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100',
            iconColor: 'bg-rose-100 dark:bg-rose-900',
        },
    ];
    const stats = attendanceMetrics(rows);
    const visitsByDate = new Map<string, Map<string, number>>();

    for (const row of rows) {
        for (const date of row.attendance) {
            const counts = visitsByDate.get(date) ?? new Map<string, number>();
            counts.set(row.location, (counts.get(row.location) ?? 0) + 1);
            visitsByDate.set(date, counts);
        }
    }

    const recentVisits = Array.from(visitsByDate)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 7)
        .map(([date, counts]) => ({
            date,
            counts,
            total: Array.from(counts.values()).reduce(
                (sum, count) => sum + count,
                0,
            ),
        }));
    const peak = Math.max(1, ...recentVisits.map(({ total }) => total));
    const locationLabel = locations[location] ?? 'Todas las sedes';
    const frequencyLabel = frequencies.find(([key]) => key === frequency)?.[1];
    const segment = rows.filter((row) =>
        frequency === '4+'
            ? row.attendance.length >= 4
            : row.attendance.length === Number(frequency),
    );
    const transportPassengers = rows.filter((row) => row.transport);
    const ranking = rows
        .filter((row) => row.attendance.length > 0)
        .sort(
            (a, b) =>
                b.attendance.length - a.attendance.length ||
                a.name.localeCompare(b.name, 'es'),
        )
        .slice(0, 10);

    if (showAgeRoster) {
        return (
            <AgeRoster
                rows={rows}
                locations={locations}
                days={days}
                year={year}
                onBack={() => setShowAgeRoster(false)}
            />
        );
    }

    return (
        <div className="grid gap-5 print:block">
            <section className="grid gap-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:hidden">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="grid gap-1">
                        <h2 className="text-lg font-semibold tracking-tight">
                            Resumen de temporada
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Filtrá las estadísticas, planillas y credenciales
                            por sede.
                        </p>
                    </div>
                    <Field label="Sede del resumen">
                        <select
                            aria-label="Sede del resumen"
                            value={location}
                            onChange={(event) =>
                                setLocation(event.target.value)
                            }
                            className="h-10 max-w-full rounded-lg border bg-background px-3"
                        >
                            <option value="">Todas las sedes</option>
                            {Object.entries(locations).map(([code, name]) => (
                                <option key={code} value={code}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </Field>
                </div>
                <div className="flex flex-wrap gap-2 border-t pt-4">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onAttendance(location)}
                    >
                        <CalendarCheck /> Asistencia de hoy
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!rows.length}
                        onClick={() => setShowAgeRoster(true)}
                    >
                        <Printer /> Planilla por edades
                    </Button>
                    <Button asChild variant="outline">
                        <a
                            href={download.url({
                                query: { location: location || undefined },
                            })}
                        >
                            <Download /> Planilla de inscriptos
                        </a>
                    </Button>
                    <Button asChild>
                        <Link
                            href={credentials.url({
                                query: { location: location || undefined },
                            })}
                        >
                            <IdCard aria-hidden="true" /> Credenciales por lote
                        </Link>
                    </Button>
                </div>
            </section>
            <dl className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4 print:hidden">
                {indicators.map(
                    ({ label, value, icon: Icon, color, iconColor }) => (
                        <div
                            key={label}
                            className={
                                'grid min-w-0 gap-2 rounded-xl border p-3 shadow-xs sm:gap-3 sm:p-5 ' +
                                color
                            }
                        >
                            <span
                                aria-hidden="true"
                                className={
                                    'grid size-9 place-items-center rounded-lg sm:size-10 ' +
                                    iconColor
                                }
                            >
                                <Icon className="size-5" aria-hidden="true" />
                            </span>
                            <dt className="text-xs font-medium sm:text-sm">
                                {label}
                            </dt>
                            <dd className="text-2xl leading-none font-bold tracking-tight tabular-nums sm:text-3xl">
                                {value}
                            </dd>
                        </div>
                    ),
                )}
            </dl>

            <section className="grid gap-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:hidden">
                <h2 className="text-lg font-semibold tracking-tight">
                    Cupos por sede
                </h2>
                <div className="grid gap-3 lg:grid-cols-2">
                    {venues.map((venue) => (
                        <article
                            key={venue.code}
                            className="grid min-w-0 gap-3 rounded-lg border bg-municipal-surface/55 p-4 dark:bg-muted/30"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="flex items-center gap-2 text-sm font-semibold">
                                    <span
                                        className={
                                            'size-2.5 shrink-0 rounded-full ' +
                                            venueTone(venue.code)
                                        }
                                        aria-hidden="true"
                                    />{' '}
                                    {venue.name}
                                </h3>
                                <span className="rounded-full bg-card px-2 py-1 text-xs font-medium tabular-nums">
                                    {venue.available} disponibles
                                </span>
                            </div>
                            <div
                                className="h-2 overflow-hidden rounded-full bg-muted"
                                aria-hidden="true"
                            >
                                <div
                                    className={
                                        'h-full rounded-full ' +
                                        venueTone(venue.code)
                                    }
                                    style={{
                                        width:
                                            (venue.capacity
                                                ? Math.min(
                                                      100,
                                                      (venue.used /
                                                          venue.capacity) *
                                                          100,
                                                  )
                                                : 0) + '%',
                                    }}
                                />
                            </div>
                            <p className="text-xs text-muted-foreground tabular-nums">
                                {venue.used} de {venue.capacity} ocupados{' '}
                                {venue.code in peaks &&
                                    'en el día más concurrido'}
                            </p>
                        </article>
                    ))}
                </div>
            </section>
            <section className="grid gap-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:hidden">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight">
                            Evolución de asistencia
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Últimas siete fechas con registro.
                        </p>
                    </div>
                    <p className="rounded-lg bg-municipal-surface px-3 py-2 text-sm dark:bg-muted">
                        Promedio diario{' '}
                        <strong className="tabular-nums">
                            {decimal.format(stats.average)}
                        </strong>
                    </p>
                </div>
                {recentVisits.length > 0 ? (
                    <>
                        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                            {venues.map((venue) => (
                                <li
                                    key={venue.code}
                                    className="flex items-center gap-1.5"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={
                                            'size-2.5 rounded-full ' +
                                            venueTone(venue.code)
                                        }
                                    />{' '}
                                    {venue.name}
                                </li>
                            ))}
                        </ul>
                        <ul className="grid gap-3">
                            {recentVisits.map(({ date, counts, total }) => (
                                <li
                                    key={date}
                                    className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2 text-sm tabular-nums sm:gap-4"
                                >
                                    <time dateTime={date}>
                                        {attendanceDate.format(new Date(date))}
                                    </time>
                                    <div
                                        className="flex h-3 overflow-hidden rounded-full bg-muted"
                                        aria-hidden="true"
                                    >
                                        {venues.map(({ code }) => (
                                            <span
                                                key={code}
                                                className={venueTone(code)}
                                                style={{
                                                    width:
                                                        ((counts.get(code) ??
                                                            0) /
                                                            peak) *
                                                            100 +
                                                        '%',
                                                }}
                                            />
                                        ))}
                                    </div>
                                    <span className="text-right font-semibold">
                                        {total}
                                        <span className="sr-only">
                                            {' '}
                                            presentes.{' '}
                                            {venues
                                                .map(
                                                    ({ code, name }) =>
                                                        name +
                                                        ' ' +
                                                        (counts.get(code) ?? 0),
                                                )
                                                .join(', ')}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
                        Todavía no hay asistencias registradas para esta
                        selección.
                    </p>
                )}
            </section>

            <section className="grid gap-3 print:hidden">
                <h2 className="text-lg font-semibold tracking-tight">
                    Perfil de inscriptos
                </h2>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    <Counts
                        title="Por edad"
                        values={group(rows, (row) => row.age + ' años')}
                        bars
                    />
                    <Counts
                        title="Por localidad"
                        values={group(rows, (row) => row.locality)}
                        bars
                    />
                    <Counts
                        title="Por jornada"
                        values={group(
                            rows,
                            (row) => days[row.days ?? ''] || 'Sin asignar',
                        )}
                        bars
                    />
                    <Counts
                        title="Por género"
                        values={group(rows, (row) =>
                            [
                                'Masculino',
                                'Femenino',
                                'Prefiero no decirlo',
                            ].includes(row.gender)
                                ? row.gender
                                : 'Otro',
                        )}
                        bars
                    />
                    <Counts
                        title="Registro de asistencia"
                        values={[
                            ['Con alguna asistencia', stats.attended],
                            ['Sin asistencia', rows.length - stats.attended],
                            ['Jornadas con registro', stats.days],
                        ]}
                    />
                </div>
            </section>
            <section className="grid gap-3 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold tracking-tight">
                        Línea Fray
                    </h2>
                    <p className="rounded-full bg-violet-100 px-3 py-1 text-sm font-medium text-violet-900 dark:bg-violet-950 dark:text-violet-100">
                        {transportPassengers.length}{' '}
                        {transportPassengers.length === 1
                            ? 'pasajero'
                            : 'pasajeros'}
                    </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    <Counts
                        title="Por sede"
                        values={group(
                            transportPassengers,
                            (row) => locations[row.location] ?? row.location,
                        )}
                    />
                    <Counts
                        title="Por jornada"
                        values={group(
                            transportPassengers,
                            (row) => days[row.days ?? ''] ?? 'Sin asignar',
                        )}
                    />
                    <Counts
                        title="Por localidad"
                        values={group(
                            transportPassengers,
                            (row) => row.locality,
                        )}
                    />
                </div>
            </section>
            <section className="grid gap-3 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:hidden">
                <h2 className="text-lg font-semibold tracking-tight">
                    Asistencia por sede
                </h2>
                <p className="text-sm text-muted-foreground">
                    Los promedios se calculan sobre las fechas con al menos un
                    registro de asistencia.
                </p>
                <div className="grid gap-3 lg:grid-cols-2">
                    {Object.entries(locations)
                        .filter(([code]) => !location || code === location)
                        .map(([code, name]) => {
                            const venue = rows.filter(
                                (row) => row.location === code,
                            );
                            const metrics = attendanceMetrics(venue);

                            return (
                                <div
                                    key={code}
                                    className="grid gap-2 rounded-lg border bg-municipal-surface/50 p-4 dark:bg-muted/25"
                                >
                                    <h3 className="font-semibold">{name}</h3>
                                    <dl className="grid gap-1 text-sm">
                                        <div className="flex justify-between gap-3">
                                            <dt>Asistieron al menos una vez</dt>
                                            <dd className="font-semibold tabular-nums">
                                                {metrics.attended} de{' '}
                                                {venue.length} ·{' '}
                                                {percentage.format(
                                                    metrics.coverage,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between gap-3">
                                            <dt>
                                                Promedio diario de presentes
                                            </dt>
                                            <dd className="font-semibold tabular-nums">
                                                {decimal.format(
                                                    metrics.average,
                                                )}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between gap-3">
                                            <dt>Presentismo promedio</dt>
                                            <dd className="font-semibold tabular-nums">
                                                {percentage.format(
                                                    metrics.dailyAttendance,
                                                )}
                                            </dd>
                                        </div>
                                    </dl>
                                </div>
                            );
                        })}
                </div>
            </section>
            <section className="grid gap-3 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:hidden">
                <h2 className="text-lg font-semibold tracking-tight">
                    Ranking de asistencia
                </h2>
                {ranking.length ? (
                    <ol className="grid divide-y rounded-lg border">
                        {ranking.map((row, index) => (
                            <li key={row.id}>
                                <details className="p-3">
                                    <summary className="cursor-pointer text-sm font-semibold">
                                        {index + 1}. {row.name} ·{' '}
                                        {locations[row.location]} ·{' '}
                                        {row.attendance.length}{' '}
                                        {row.attendance.length === 1
                                            ? 'día'
                                            : 'días'}
                                    </summary>
                                    <div className="mt-3 grid gap-3">
                                        <AttendanceHistory
                                            visits={row.attendanceHistory}
                                            locations={locations}
                                        />
                                        <Link
                                            href={edit(row.id)}
                                            className="justify-self-start text-sm font-medium underline"
                                        >
                                            Ver ficha
                                        </Link>
                                    </div>
                                </details>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        Sin asistencias registradas.
                    </p>
                )}
            </section>
            <section
                data-colony-print
                className="grid gap-3 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:block print:border-0 print:p-0 print:shadow-none"
            >
                <A4PrintStyle />
                <p className="hidden text-lg font-bold print:block">
                    Colonias de Verano {year}
                </p>
                <h2 className="font-bold">Frecuencia de asistencia</h2>
                <div className="flex flex-wrap gap-2 print:hidden">
                    {frequencies.map(([key, label]) => {
                        const count = rows.filter((row) =>
                            key === '4+'
                                ? row.attendance.length >= 4
                                : row.attendance.length === Number(key),
                        ).length;

                        return (
                            <Button
                                key={key}
                                type="button"
                                variant={
                                    key === frequency ? 'default' : 'outline'
                                }
                                aria-pressed={key === frequency}
                                onClick={() => setFrequency(key)}
                            >
                                {label} · {count}
                            </Button>
                        );
                    })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <p
                        className="mr-auto text-sm font-medium"
                        aria-live="polite"
                    >
                        {frequencyLabel} · {locationLabel} · {segment.length}{' '}
                        {segment.length === 1
                            ? 'participante'
                            : 'participantes'}
                    </p>
                    {segment.length > 0 && (
                        <div className="flex gap-2 print:hidden">
                            <Button asChild variant="outline">
                                <a
                                    href={download.url({
                                        query: {
                                            location: location || undefined,
                                            attendance_frequency: frequency,
                                        },
                                    })}
                                >
                                    <Download /> Descargar CSV
                                </a>
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => window.print()}
                            >
                                <Printer /> Imprimir
                            </Button>
                        </div>
                    )}
                </div>
                {segment.length > 0 ? (
                    <div className="grid divide-y rounded-md border text-sm print:mt-3 print:block">
                        {segment.map((row) => (
                            <div
                                key={row.id}
                                className="flex flex-wrap items-center justify-between gap-2 p-3 print:break-inside-avoid"
                            >
                                <div className="grid gap-0.5">
                                    <span className="font-medium">
                                        {row.name} · {locations[row.location]}
                                    </span>
                                    <span className="text-muted-foreground">
                                        DNI {row.dni}
                                    </span>
                                </div>
                                {row.attendance.length > 0 && (
                                    <details className="print:hidden">
                                        <summary className="cursor-pointer font-medium">
                                            Ver fechas
                                        </summary>
                                        <ul className="grid gap-1 pt-1">
                                            {row.attendance.map((date) => (
                                                <li key={date}>
                                                    <time dateTime={date}>
                                                        {date
                                                            .split('-')
                                                            .reverse()
                                                            .join('/')}
                                                    </time>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                                <Link
                                    href={edit(row.id)}
                                    className="font-medium underline print:hidden"
                                >
                                    Ficha
                                </Link>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        No hay participantes en este grupo.
                    </p>
                )}
            </section>
        </div>
    );
}
