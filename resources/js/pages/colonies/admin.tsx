import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    BusFront,
    CalendarCheck,
    CalendarDays,
    Copy,
    Download,
    HeartPulse,
    LayoutDashboard,
    Phone,
    PhoneCall,
    Plus,
    Printer,
    ScanLine,
    Search,
    UserPlus,
    UsersRound,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import A4PrintStyle from '@/components/colonies/a4-print-style';
import AttendanceCamera from '@/components/colonies/attendance-camera';
import type { AttendanceVisit } from '@/components/colonies/attendance-history';
import AttendanceUserForm from '@/components/colonies/attendance-user-form';
import { control, Field } from '@/components/colonies/registration-form';
import ColonyStatistics, {
    Counts,
    group,
} from '@/components/colonies/statistics';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    assign,
    attendance,
    create,
    credentials,
    download,
    renewals,
    roster,
    settings,
} from '@/routes/admin/colonies';
import { index as attendanceIndex } from '@/routes/admin/colonies/scanner';
import { index as mailSettings } from '@/routes/admin/mail';

type Season = {
    year: number;
    enabled: boolean;
    open: boolean;
    registration_opens: string | null;
    registration_closes: string | null;
    starts_on: string | null;
    ends_on: string | null;
    evita_capacity: number;
    campo_capacity: number;
    locality_assignments: Record<string, { location: string; days: string }>;
    weekdays: Record<string, string>;
    venue_options: Record<
        string,
        { daily: boolean; hours: string | null }
    > | null;
};
type Row = {
    id: number;
    name: string;
    dni: string;
    age: number;
    location: string;
    locality: string;
    gender: string;
    days: string | null;
    transport: boolean;
    renewal: boolean;
    medical: string[];
    careNotes: Partial<Record<keyof typeof careCategories, string>>;
    guardian: string;
    phone: string;
    emergency: string;
    emergencyPhone: string;
    attendance: string[];
    attendanceHistory: AttendanceVisit[];
    qr: string;
};
type Props = {
    season: Season;
    locations: Record<string, string>;
    days: Record<string, string>;
    today: string;
    records: Row[];
};
type View =
    | 'overview'
    | 'list'
    | 'medical'
    | 'transport'
    | 'emergency'
    | 'attendance'
    | 'attendance-users'
    | 'settings';

const views: Record<View, string> = {
    overview: 'Resumen',
    list: 'Inscriptos',
    medical: 'Atención especial',
    transport: 'Línea Fray',
    emergency: 'Emergencias',
    attendance: 'Asistencia',
    'attendance-users': 'Usuarios de asistencia',
    settings: 'Sedes y temporada',
};

const viewIcons = {
    overview: LayoutDashboard,
    list: UsersRound,
    medical: HeartPulse,
    transport: BusFront,
    emergency: PhoneCall,
    attendance: CalendarCheck,
    'attendance-users': UserPlus,
    settings: CalendarDays,
};

const careCategories = {
    isAllergic: [
        'Alergias',
        'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100',
    ],
    takesMedication: [
        'Medicación',
        'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-100',
    ],
    hasChronicDisease: [
        'Enfermedad crónica',
        'border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-100',
    ],
    hasDietaryRestriction: [
        'Restricción alimentaria',
        'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
    ],
    hasPhysicalLimitation: [
        'Limitación física',
        'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100',
    ],
} as const;

function peak(records: Row[], code: string, daily: boolean) {
    const rows = records.filter((r) => r.location === code);

    if (!daily) {
        return rows.length;
    }

    return Math.max(
        ...'LMXJVSD'
            .split('')
            .map(
                (day) =>
                    rows.filter(
                        (row) =>
                            !row.days ||
                            (row.days === 'MAR-JUE'
                                ? 'MJ'
                                : row.days === 'MIE-VIE'
                                  ? 'XV'
                                  : row.days
                            ).includes(day),
                    ).length,
            ),
    );
}

function SeasonSettings({
    season,
    records,
    locations,
}: Pick<Props, 'season' | 'records' | 'locations'>) {
    const form = useForm({
        enabled: season.enabled,
        venue_options: Object.fromEntries(
            Object.keys(locations).map((code) => [
                code,
                {
                    daily: season.venue_options?.[code]?.daily ?? false,
                    hours: season.venue_options?.[code]?.hours ?? '',
                },
            ]),
        ),
        registration_opens: season.registration_opens ?? '',
        registration_closes: season.registration_closes ?? '',
        starts_on: season.starts_on ?? '',
        ends_on: season.ends_on ?? '',
        evita_capacity: String(season.evita_capacity),
        campo_capacity: String(season.campo_capacity),
        locality_assignments: season.locality_assignments,
    });
    const rules = form.data.locality_assignments;
    function updateRule(
        name: string,
        changes: Partial<Season['locality_assignments'][string]>,
    ) {
        form.setData('locality_assignments', {
            ...rules,
            [name]: { ...rules[name], ...changes },
        });
    }
    const venues = {
        EVITA: 'evita_capacity',
        CAMPO: 'campo_capacity',
    } as const;
    const weekdays = Object.entries(season.weekdays);
    const dates = {
        registration_opens: 'Apertura de inscripción',
        registration_closes: 'Cierre de inscripción (opcional)',
        starts_on: 'Inicio de colonia',
        ends_on: 'Fin de colonia',
    } as const;

    return (
        <form
            className="grid max-w-3xl gap-4 rounded-lg border p-5"
            onSubmit={(event: FormEvent) => {
                event.preventDefault();
                form.patch(settings.url(), { preserveScroll: true });
            }}
        >
            <div>
                <h2 className="text-xl font-bold">
                    Sedes y cupos · {season.year}
                </h2>
                <p className="text-sm text-muted-foreground">
                    Elegí si el cupo rige para la temporada completa o para cada
                    día. En el segundo caso cada participante ocupa un lugar en
                    cada día asignado.
                </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(venues).map(([code, key]) => {
                    const option = form.data.venue_options[code];
                    const used = peak(records, code, option.daily);
                    function updateOption(change: Partial<typeof option>) {
                        form.setData('venue_options', {
                            ...form.data.venue_options,
                            [code]: { ...option, ...change },
                        });
                    }
                    const count = Object.values(rules).filter(
                        (rule) => rule.location === code,
                    ).length;
                    const capacity = Number(form.data[key]);

                    return (
                        <div
                            key={code}
                            className="grid content-start gap-2 rounded-xl border bg-muted/30 p-4"
                        >
                            <Field
                                label={locations[code]}
                                error={form.errors[key]}
                            >
                                <Input
                                    type="number"
                                    inputMode="numeric"
                                    min={Math.min(used, season[key])}
                                    max={10000}
                                    required
                                    value={form.data[key]}
                                    onChange={(event) =>
                                        form.setData(key, event.target.value)
                                    }
                                />
                            </Field>
                            <p className="text-sm">
                                {used}{' '}
                                {option.daily
                                    ? 'en el día más concurrido'
                                    : 'inscriptos'}{' '}
                                ·{' '}
                                <strong>
                                    {Math.max(0, capacity - used)} libres
                                </strong>
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {count === 0
                                    ? 'Sin localidades asignadas'
                                    : count === 1
                                      ? '1 localidad asignada'
                                      : count + ' localidades asignadas'}
                            </p>
                            <label className="flex min-h-10 items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={option.daily}
                                    onChange={(e) =>
                                        updateOption({
                                            daily: e.target.checked,
                                        })
                                    }
                                />
                                Cupo por día
                            </label>
                            <label className="text-sm">
                                Horario de la sede
                                <Input
                                    maxLength={50}
                                    value={option.hours}
                                    onChange={(e) =>
                                        updateOption({ hours: e.target.value })
                                    }
                                    placeholder="Ej. 9 a 12 h"
                                />
                            </label>
                            {count > 0 && capacity <= used && (
                                <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                                    Sin lugar para nuevas inscripciones
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>
            <div>
                <h3 className="font-bold">Asignación por localidad</h3>
                <p className="text-sm text-muted-foreground">
                    Elegí la sede y marcá los días para cada localidad. Los
                    cambios se aplican a nuevas inscripciones y a fichas donde
                    se modifique la localidad. Las demás conservan su
                    asignación.
                </p>
            </div>
            <div className="divide-y">
                {Object.entries(rules).map(([name, rule]) => {
                    const current =
                        rule.days === 'MAR-JUE'
                            ? 'MJ'
                            : rule.days === 'MIE-VIE'
                              ? 'XV'
                              : rule.days;

                    return (
                        <fieldset
                            key={name}
                            className="grid min-w-0 items-center gap-2 py-3 md:grid-cols-[1fr_1.7fr_auto]"
                        >
                            <legend className="sr-only">{name}</legend>
                            <span className="text-sm font-semibold">
                                {name}
                                <small className="block font-normal">
                                    {
                                        records.filter(
                                            (row) => row.locality === name,
                                        ).length
                                    }{' '}
                                    inscriptos
                                </small>
                            </span>
                            <select
                                className={control}
                                aria-label={'Sede de ' + name}
                                value={rule.location}
                                onChange={(event) =>
                                    updateRule(name, {
                                        location: event.target.value,
                                    })
                                }
                            >
                                {Object.entries(locations).map(
                                    ([code, label]) => (
                                        <option key={code} value={code}>
                                            {label}
                                        </option>
                                    ),
                                )}
                            </select>
                            <div className="grid grid-cols-7 gap-1">
                                {weekdays.map(([key, label]) => {
                                    const active = current.includes(key);

                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            title={label}
                                            aria-label={label + ' en ' + name}
                                            aria-pressed={active}
                                            className="min-h-10 rounded-md border text-xs font-semibold aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground md:w-10"
                                            onClick={() => {
                                                const days = weekdays
                                                    .filter(([day]) =>
                                                        day === key
                                                            ? !active
                                                            : current.includes(
                                                                  day,
                                                              ),
                                                    )
                                                    .map(([day]) => day)
                                                    .join('');
                                                updateRule(name, {
                                                    days:
                                                        days === 'MJ'
                                                            ? 'MAR-JUE'
                                                            : days === 'XV'
                                                              ? 'MIE-VIE'
                                                              : days,
                                                });
                                            }}
                                        >
                                            {label.slice(0, 3)}
                                        </button>
                                    );
                                })}
                            </div>
                            {!current && (
                                <p className="text-sm text-destructive md:col-span-3">
                                    Marcá al menos un día para {name}.
                                </p>
                            )}
                        </fieldset>
                    );
                })}
            </div>
            <h3 className="font-bold">Fechas de la temporada</h3>
            <div className="grid gap-4 sm:grid-cols-2">
                {Object.entries(dates).map(([key, label]) => {
                    const name = key as keyof typeof dates;

                    return (
                        <Field
                            key={name}
                            label={label}
                            error={form.errors[name]}
                        >
                            <Input
                                type="date"
                                value={form.data[name]}
                                onChange={(event) =>
                                    form.setData(name, event.target.value)
                                }
                            />
                        </Field>
                    );
                })}
            </div>
            <label className="flex items-center gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={form.data.enabled}
                    onChange={(event) =>
                        form.setData('enabled', event.target.checked)
                    }
                />{' '}
                Habilitar preinscripción en las fechas indicadas
            </label>
            <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t bg-background py-3">
                <Button
                    type="submit"
                    disabled={
                        form.processing ||
                        Object.values(rules).some((rule) => !rule.days)
                    }
                >
                    {form.processing ? 'Guardando…' : 'Guardar temporada'}
                </Button>
                {form.hasErrors ? (
                    <span role="alert" className="text-sm text-destructive">
                        {Object.values(form.errors)[0]}
                    </span>
                ) : (
                    form.recentlySuccessful && (
                        <span role="status" className="text-sm">
                            Temporada guardada
                        </span>
                    )
                )}
            </div>
        </form>
    );
}

const normalized = (text: string) =>
    text
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
const telephone = (phone: string) => `tel:${phone.replace(/[^+0-9]/g, '')}`;

export default function ColonyAdmin({
    season,
    locations,
    days,
    today,
    records,
}: Props) {
    const [view, setView] = useState<View>('overview');
    const [location, setLocation] = useState('');
    const [locality, setLocality] = useState('');
    const [day, setDay] = useState('');
    const [age, setAge] = useState('');
    const [transport, setTransport] = useState('');
    const [query, setQuery] = useState('');
    const [date, setDate] = useState(today);
    const [listStatus, setListStatus] = useState('');
    const [camera, setCamera] = useState(false);
    const [pending, setPending] = useState<Row | null>(null);
    const [saving, setSaving] = useState(false);
    const page = usePage();
    const flashed =
        typeof page.flash?.colonyStatus === 'string'
            ? page.flash.colonyStatus
            : '';
    const localities = [...new Set(records.map((row) => row.locality))].sort(
        (a, b) => a.localeCompare(b, 'es'),
    );
    const ages = [...new Set(records.map((row) => row.age))].sort(
        (a, b) => a - b,
    );
    const filtered = records.filter(
        (row) =>
            (!location || row.location === location) &&
            (!locality || row.locality === locality) &&
            (!day || row.days === day) &&
            (!age || String(row.age) === age) &&
            (!transport || row.transport === (transport === 'yes')) &&
            (!query ||
                normalized(
                    row.name + ' ' + row.guardian + ' ' + row.phone,
                ).includes(normalized(query.trim())) ||
                row.dni.includes(query.trim().replace(/[.\s-]/g, ''))) &&
            (view !== 'medical' || row.medical.length) &&
            (view !== 'transport' || row.transport),
    );
    const visible =
        view === 'transport'
            ? [...filtered].sort((a, b) =>
                  a.locality.localeCompare(b.locality, 'es'),
              )
            : filtered;
    const present = visible.filter((row) => row.attendance.includes(date));
    const printable = view === 'attendance' ? present : visible;
    const printColumns: Array<{
        label: string;
        value: (row: Row) => string | number;
        nowrap?: boolean;
    }> = [
        { label: 'Nombre', value: (row) => row.name },
        { label: 'DNI', value: (row) => row.dni, nowrap: true },
        { label: 'Edad', value: (row) => row.age, nowrap: true },
        { label: 'Sede', value: (row) => locations[row.location] },
        { label: 'Localidad', value: (row) => row.locality },
        { label: 'Jornada', value: (row) => days[row.days ?? ''] ?? '' },
        ...(view === 'list'
            ? [{ label: 'Tutor', value: (row: Row) => row.guardian || '—' }]
            : []),
        { label: 'Teléfono', value: (row) => row.phone || '—', nowrap: true },
        {
            label: 'Observaciones',
            value: (row) =>
                [row.transport ? 'Línea Fray' : '', ...row.medical]
                    .filter(Boolean)
                    .join(' · '),
        },
    ];
    const attendanceTotals = new Map<string, number>();
    visible.forEach((row) =>
        row.attendance.forEach((value) =>
            attendanceTotals.set(value, (attendanceTotals.get(value) ?? 0) + 1),
        ),
    );
    const totalAttendance = Array.from(attendanceTotals.values());
    const exportQuery = {
        q: query || undefined,
        location: location || undefined,
        locality: locality || undefined,
        days: day || undefined,
        age: age || undefined,
        transport: transport || undefined,
        view: view === 'medical' || view === 'transport' ? view : undefined,
        date: view === 'attendance' ? date : undefined,
    };

    function recordAttendance(row: Row, markPresent: boolean) {
        router.put(
            attendance.url(row.id),
            { date, present: markPresent },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onSuccess: () => {
                    setPending(null);
                    setListStatus(
                        markPresent
                            ? 'Asistencia registrada.'
                            : 'Asistencia corregida.',
                    );
                },
                onError: (errors) =>
                    setListStatus(
                        errors.date ?? 'No pudimos guardar la asistencia.',
                    ),
                onFinish: () => setSaving(false),
            },
        );
    }

    function scan(value: string) {
        const raw = value.trim();
        const match = raw.match(/^\d{7,8}$/)
            ? records.find((row) => row.dni === raw)
            : records.find((row) => row.qr === raw);

        if (!match) {
            setListStatus('No encontramos una inscripción para ese QR.');

            return false;
        }

        setPending(match);
        setListStatus('');

        return true;
    }

    async function copy(row: Row) {
        try {
            await navigator.clipboard.writeText(
                [
                    row.name,
                    `DNI ${row.dni} · ${locations[row.location]} · ${row.locality}`,
                    `Responsable ${row.guardian}: ${row.phone}`,
                    `Emergencia ${row.emergency}: ${row.emergencyPhone}`,
                    ...Object.entries(careCategories).flatMap(
                        ([key, [label]]) => {
                            const note =
                                row.careNotes[
                                    key as keyof typeof careCategories
                                ];

                            return note === undefined
                                ? []
                                : [
                                      label +
                                          ': ' +
                                          (note || 'Detalle no informado'),
                                  ];
                        },
                    ),
                ].join('\n'),
            );
            setListStatus('Datos copiados.');
        } catch {
            setListStatus('No se pudo acceder al portapapeles.');
        }
    }

    return (
        <div className="grid min-w-0 gap-4 bg-municipal-surface/60 px-4 py-4 sm:gap-6 md:px-7 md:py-6 dark:bg-background print:block print:bg-white print:p-0">
            <Head title={`Panel de Colonias ${season.year}`} />
            <header className="relative isolate overflow-hidden rounded-2xl bg-[#092f3d] px-5 py-5 text-white shadow-sm sm:px-7 sm:py-8 lg:px-9 lg:py-10 print:hidden">
                <img
                    src="/assets/optimized/slider1.jpg"
                    alt=""
                    className="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover object-center opacity-75 sm:w-4/5"
                />
                <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#092f3d] via-[#0a3643]/95 to-[#0a3643]/25" />
                <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 lg:gap-8">
                    <div className="grid gap-3">
                        <p className="flex items-center gap-2 text-sm font-medium text-emerald-100">
                            <CalendarDays
                                className="size-4"
                                aria-hidden="true"
                            />
                            Administración de inscripciones
                        </p>
                        <h1 className="max-w-2xl text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                            Colonias de Verano {season.year}
                        </h1>
                        <p
                            className={
                                'flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ' +
                                (season.open
                                    ? 'bg-emerald-200 text-emerald-950'
                                    : 'bg-slate-100 text-slate-800')
                            }
                        >
                            <span
                                className={
                                    'size-1.5 rounded-full ' +
                                    (season.open
                                        ? 'bg-emerald-700'
                                        : 'bg-slate-500')
                                }
                                aria-hidden="true"
                            />
                            {season.open
                                ? 'Preinscripción abierta'
                                : 'Preinscripción cerrada'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2 max-sm:grid">
                        <Button
                            asChild
                            className="min-h-11 bg-teal-100 text-[#103644] hover:bg-teal-200"
                        >
                            <Link href={renewals()}>
                                <Search /> Reinscribir del año anterior
                            </Link>
                        </Button>
                        <Button
                            asChild
                            className="min-h-11 gap-2 bg-white px-4 text-[#103644] shadow-sm hover:bg-emerald-50"
                        >
                            <Link href={create()}>
                                <Plus aria-hidden="true" /> Inscribir desde el
                                panel
                            </Link>
                        </Button>
                    </div>
                </div>
            </header>
            <Link
                className="inline-flex min-h-11 w-fit items-center rounded-xl border bg-card px-4 text-sm font-semibold text-foreground print:hidden"
                href={mailSettings('colonias')}
            >
                Correos automáticos
            </Link>
            <Link
                href={roster()}
                className="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 print:hidden"
            >
                <strong>Fichas de participantes →</strong>
                <span className="text-sm text-muted-foreground">
                    Lista de espera · Grupos · Salud · Historial
                </span>
            </Link>
            <Button asChild className="min-h-12 w-fit print:hidden">
                <Link href={attendanceIndex()}>
                    <ScanLine aria-hidden="true" /> Tomar asistencia
                </Link>
            </Button>
            <nav
                aria-label="Secciones de Colonias"
                className="grid grid-cols-3 gap-1 rounded-xl border bg-card p-1.5 shadow-xs sm:flex sm:flex-wrap print:hidden"
            >
                {(Object.entries(views) as [View, string][]).map(
                    ([key, title]) => {
                        const Icon = viewIcons[key];

                        return (
                            <Button
                                key={key}
                                type="button"
                                variant="ghost"
                                size="sm"
                                className={
                                    'h-auto min-h-11 flex-col gap-1 rounded-lg px-1 py-1.5 text-center text-xs leading-tight whitespace-normal sm:min-h-10 sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ' +
                                    (key === view
                                        ? 'bg-teal-800 text-white hover:bg-teal-900 hover:text-white dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200'
                                        : 'text-muted-foreground hover:text-foreground')
                                }
                                aria-pressed={view === key}
                                onClick={() => {
                                    setCamera(false);
                                    setPending(null);
                                    setListStatus('');
                                    setView(key);
                                }}
                            >
                                <Icon aria-hidden="true" />
                                {title}
                            </Button>
                        );
                    },
                )}
            </nav>
            {(flashed || listStatus) && (
                <p
                    role="status"
                    className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950 dark:border-teal-900 dark:bg-teal-950 dark:text-teal-100 print:hidden"
                >
                    {listStatus || flashed}
                </p>
            )}

            {view === 'attendance-users' ? (
                <AttendanceUserForm />
            ) : view === 'settings' ? (
                <SeasonSettings
                    season={season}
                    records={records}
                    locations={locations}
                />
            ) : view === 'overview' ? (
                <ColonyStatistics
                    records={records}
                    locations={locations}
                    days={days}
                    today={today}
                    year={season.year}
                    onAttendance={(selectedLocation) => {
                        setLocation(selectedLocation);
                        setLocality('');
                        setDay('');
                        setAge('');
                        setTransport('');
                        setQuery('');
                        setDate(today);
                        setListStatus('');
                        setView('attendance');
                    }}
                    peaks={Object.fromEntries(
                        Object.keys(locations)
                            .filter(
                                (code) => season.venue_options?.[code]?.daily,
                            )
                            .map((code) => [code, peak(records, code, true)]),
                    )}
                    capacities={{
                        EVITA: season.evita_capacity,
                        CAMPO: season.campo_capacity,
                    }}
                />
            ) : (
                <>
                    {view === 'medical' && (
                        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-linear-to-br from-[#8c203a] to-[#6e225f] p-5 text-white shadow-sm sm:px-7 print:hidden">
                            <div className="grid gap-1">
                                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
                                    <HeartPulse
                                        aria-hidden="true"
                                        className="size-6"
                                    />
                                    Atención especial
                                </h2>
                                <p className="text-sm text-rose-100">
                                    Cuidados informados por las familias.
                                </p>
                            </div>
                            <p
                                className="grid gap-0.5 rounded-xl bg-white/10 px-4 py-2.5"
                                role="status"
                            >
                                <strong className="text-3xl leading-none font-bold tabular-nums">
                                    {visible.length}
                                </strong>
                                <span className="text-xs text-rose-100">
                                    {visible.length === 1
                                        ? 'participante con estos filtros'
                                        : 'participantes con estos filtros'}
                                </span>
                            </p>
                        </section>
                    )}
                    <div className="grid gap-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:hidden">
                        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                            <Field label="Nombre, DNI, tutor o teléfono">
                                <div className="relative">
                                    <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                                    <Input
                                        className="pl-8"
                                        value={query}
                                        onChange={(event) =>
                                            setQuery(event.target.value)
                                        }
                                    />
                                </div>
                            </Field>
                            <Filter
                                label="Sede"
                                value={location}
                                setValue={setLocation}
                                options={locations}
                            />
                            <Filter
                                label="Localidad"
                                value={locality}
                                setValue={setLocality}
                                options={Object.fromEntries(
                                    localities.map((value) => [value, value]),
                                )}
                            />
                            <Filter
                                label="Jornada"
                                value={day}
                                setValue={setDay}
                                options={days}
                            />
                            <Filter
                                label="Edad"
                                value={age}
                                setValue={setAge}
                                options={Object.fromEntries(
                                    ages.map((value) => [
                                        String(value),
                                        `${value} años`,
                                    ]),
                                )}
                            />
                            <Filter
                                label="Línea Fray"
                                value={transport}
                                setValue={setTransport}
                                options={{ yes: 'Utiliza', no: 'No utiliza' }}
                            />
                        </div>
                        {view === 'attendance' && (
                            <div className="flex flex-wrap items-end gap-3">
                                <Field label="Fecha de asistencia">
                                    <Input
                                        type="date"
                                        min={season.starts_on ?? undefined}
                                        max={today}
                                        value={date}
                                        onChange={(event) => {
                                            if (event.target.value) {
                                                setDate(event.target.value);
                                                setPending(null);
                                            }
                                        }}
                                    />
                                </Field>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setCamera(!camera);
                                        setPending(null);
                                    }}
                                >
                                    <ScanLine />{' '}
                                    {camera
                                        ? 'Cerrar cámara'
                                        : 'Escanear credencial'}
                                </Button>
                            </div>
                        )}
                        {camera && (
                            <AttendanceCamera
                                key={date}
                                onRead={scan}
                                paused={pending !== null || saving}
                            />
                        )}
                        {pending && (
                            <div className="grid gap-2 rounded-md border p-3">
                                <strong>
                                    {pending.name} · {pending.dni}
                                </strong>
                                <span>
                                    {locations[pending.location]} ·{' '}
                                    {pending.attendance.includes(date)
                                        ? 'Ya registró asistencia'
                                        : 'Asistencia pendiente'}
                                </span>
                                <div className="flex gap-2">
                                    {!pending.attendance.includes(date) && (
                                        <Button
                                            type="button"
                                            disabled={saving}
                                            onClick={() =>
                                                recordAttendance(pending, true)
                                            }
                                        >
                                            Confirmar asistencia
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setPending(null)}
                                        disabled={saving}
                                    >
                                        Siguiente credencial
                                    </Button>
                                </div>
                            </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="mr-auto text-sm font-medium">
                                {view === 'attendance'
                                    ? `${present.length} presentes de ${visible.length}`
                                    : view === 'medical'
                                      ? 'Planilla de cuidados'
                                      : `${visible.length} inscriptos`}
                            </p>
                            {printable.length > 0 && (
                                <>
                                    <Button asChild variant="outline">
                                        <a
                                            href={download.url({
                                                query: exportQuery,
                                            })}
                                        >
                                            <Download /> Descargar CSV
                                        </a>
                                    </Button>
                                    {view === 'list' && (
                                        <Button asChild variant="outline">
                                            <Link
                                                href={credentials.url({
                                                    query: exportQuery,
                                                })}
                                            >
                                                Credenciales del listado
                                            </Link>
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        variant={
                                            view === 'medical'
                                                ? 'default'
                                                : 'outline'
                                        }
                                        onClick={() => window.print()}
                                    >
                                        <Printer /> Imprimir planilla
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    {view === 'attendance' && (
                        <div className="grid gap-4 md:grid-cols-3 print:hidden">
                            <Counts
                                title="Jornadas con asistencia"
                                values={[
                                    ['Jornadas', totalAttendance.length],
                                    [
                                        'Promedio diario',
                                        totalAttendance.length
                                            ? Math.round(
                                                  totalAttendance.reduce(
                                                      (sum, count) =>
                                                          sum + count,
                                                      0,
                                                  ) / totalAttendance.length,
                                              )
                                            : 0,
                                    ],
                                    [
                                        'Pico diario',
                                        Math.max(0, ...totalAttendance),
                                    ],
                                ]}
                            />
                            <Counts
                                title="Presentes por sede"
                                values={group(
                                    present,
                                    (row) => locations[row.location],
                                )}
                            />
                            <Counts
                                title="Presentes por localidad"
                                values={group(present, (row) => row.locality)}
                            />
                        </div>
                    )}
                    <div className="grid gap-3 print:hidden">
                        {visible.length === 0 && (
                            <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
                                {view === 'medical'
                                    ? 'No hay participantes con cuidados registrados para estos filtros.'
                                    : 'No hay inscripciones con estos filtros.'}
                            </p>
                        )}
                        {visible.map((row) => (
                            <article
                                key={row.id}
                                className={
                                    'grid min-w-0 items-center gap-3 rounded-xl border bg-card p-4 shadow-xs ' +
                                    (view === 'medical'
                                        ? 'gap-y-4 border-l-4 border-l-rose-500 sm:p-5 dark:border-l-rose-500'
                                        : 'transition-colors hover:border-teal-200 md:grid-cols-[1fr_1fr_auto] dark:hover:border-teal-800')
                                }
                            >
                                <div>
                                    <h2
                                        className={
                                            view === 'medical'
                                                ? 'text-lg font-bold tracking-tight wrap-anywhere'
                                                : 'font-bold'
                                        }
                                    >
                                        {row.name}
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        DNI {row.dni} · {row.age} años ·{' '}
                                        {row.locality}
                                    </p>
                                    {row.renewal && (
                                        <p className="text-sm font-medium">
                                            Reinscripción
                                        </p>
                                    )}
                                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-medium">
                                        <span className="rounded-full bg-teal-50 px-2 py-1 text-teal-800 dark:bg-teal-950 dark:text-teal-200">
                                            {locations[row.location]}
                                        </span>
                                        {row.transport && (
                                            <span className="rounded-full bg-sky-50 px-2 py-1 text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                                                Línea Fray
                                            </span>
                                        )}
                                    </div>
                                    {view !== 'medical' &&
                                        row.medical.length > 0 && (
                                            <p className="mt-1 text-sm text-red-700 dark:text-red-400">
                                                {row.medical.join(' · ')}
                                            </p>
                                        )}
                                </div>
                                {view === 'medical' && (
                                    <dl className="grid gap-2 lg:grid-cols-2">
                                        {Object.entries(careCategories).map(
                                            ([key, [label, color]]) => {
                                                const note =
                                                    row.careNotes[
                                                        key as keyof typeof careCategories
                                                    ];

                                                if (note === undefined) {
                                                    return null;
                                                }

                                                return (
                                                    <div
                                                        key={key}
                                                        className={
                                                            'min-w-0 rounded-lg border px-3 py-2.5 ' +
                                                            color
                                                        }
                                                    >
                                                        <dt className="text-sm font-semibold">
                                                            {label}
                                                        </dt>
                                                        <dd className="mt-0.5 text-sm wrap-anywhere whitespace-pre-wrap">
                                                            {note ||
                                                                'Detalle no informado'}
                                                        </dd>
                                                    </div>
                                                );
                                            },
                                        )}
                                    </dl>
                                )}
                                {view === 'medical' ? (
                                    <div className="grid gap-2 border-t pt-4 sm:grid-cols-2">
                                        {(
                                            [
                                                [
                                                    'Tutor',
                                                    row.guardian,
                                                    row.phone,
                                                ],
                                                [
                                                    'Contacto de emergencia',
                                                    row.emergency,
                                                    row.emergencyPhone,
                                                ],
                                            ] as const
                                        ).map(([label, name, phone]) => (
                                            <div
                                                key={label}
                                                className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3"
                                            >
                                                <div className="min-w-0 text-sm wrap-anywhere">
                                                    <p className="text-xs text-muted-foreground">
                                                        {label}
                                                    </p>
                                                    <p className="font-semibold">
                                                        {name}
                                                    </p>
                                                    {phone && (
                                                        <p className="text-muted-foreground tabular-nums">
                                                            {phone}
                                                        </p>
                                                    )}
                                                </div>
                                                {phone && (
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="icon"
                                                        className="size-11 shrink-0 rounded-lg text-teal-800 dark:text-teal-200"
                                                    >
                                                        <a
                                                            href={telephone(
                                                                phone,
                                                            )}
                                                            aria-label={`Llamar a ${name} (${label.toLowerCase()})`}
                                                        >
                                                            <Phone aria-hidden="true" />
                                                        </a>
                                                    </Button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                        >
                                            <a href={telephone(row.phone)}>
                                                <Phone /> {row.guardian}
                                            </a>
                                        </Button>
                                        {view === 'emergency' && (
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                            >
                                                <a
                                                    href={telephone(
                                                        row.emergencyPhone,
                                                    )}
                                                >
                                                    <Phone /> {row.emergency}
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                )}
                                <div className="flex flex-wrap items-center gap-2">
                                    {view === 'attendance' ? (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={saving}
                                            variant={
                                                row.attendance.includes(date)
                                                    ? 'outline'
                                                    : 'default'
                                            }
                                            onClick={() =>
                                                recordAttendance(
                                                    row,
                                                    !row.attendance.includes(
                                                        date,
                                                    ),
                                                )
                                            }
                                        >
                                            {row.attendance.includes(date)
                                                ? 'Desmarcar presente'
                                                : 'Marcar presente'}
                                        </Button>
                                    ) : (
                                        <select
                                            aria-label={`Jornada de ${row.name}`}
                                            className={`${control} w-auto`}
                                            value={row.days ?? ''}
                                            onChange={(event) =>
                                                router.patch(
                                                    assign.url(row.id),
                                                    {
                                                        days:
                                                            event.target
                                                                .value || null,
                                                    },
                                                    {
                                                        preserveScroll: true,
                                                        onError: (errors) =>
                                                            setListStatus(
                                                                Object.values(
                                                                    errors,
                                                                )[0],
                                                            ),
                                                    },
                                                )
                                            }
                                        >
                                            <option value="">
                                                Sin asignar
                                            </option>
                                            {Object.entries(days).map(
                                                ([value, label]) => (
                                                    <option
                                                        key={value}
                                                        value={value}
                                                    >
                                                        {label}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                    )}
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => void copy(row)}
                                    >
                                        {view === 'medical' && (
                                            <Copy aria-hidden="true" />
                                        )}
                                        Copiar
                                    </Button>
                                    <Button asChild size="sm" variant="outline">
                                        <Link
                                            href={roster({
                                                query: { ficha: row.id },
                                            })}
                                        >
                                            Ver ficha
                                        </Link>
                                    </Button>
                                </div>
                            </article>
                        ))}
                    </div>
                    <section
                        data-colony-print
                        className="hidden text-black print:block"
                    >
                        <A4PrintStyle orientation="landscape" />
                        <div className="mb-4 flex items-center gap-3">
                            <img
                                src="/assets/optimized/fme-04.png"
                                alt=""
                                className="size-12 object-contain"
                            />
                            <div>
                                <p>Municipalidad de Fray Mamerto Esquiú</p>
                                <h1 className="text-xl font-bold">
                                    {view === 'medical'
                                        ? 'Planilla de cuidados'
                                        : views[view]}{' '}
                                    · Colonias {season.year}
                                </h1>
                                {view === 'attendance' && <p>{date}</p>}
                            </div>
                        </div>
                        <table className="colony-print-table text-left">
                            <thead>
                                <tr>
                                    {printColumns.map(({ label, nowrap }) => (
                                        <th
                                            scope="col"
                                            className={
                                                nowrap
                                                    ? 'whitespace-nowrap'
                                                    : undefined
                                            }
                                            key={label}
                                        >
                                            {label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {printable.map((row) => (
                                    <tr
                                        key={row.id}
                                        className="break-inside-avoid"
                                    >
                                        {printColumns.map(
                                            ({ label, value, nowrap }) => (
                                                <td
                                                    className={
                                                        nowrap
                                                            ? 'whitespace-nowrap'
                                                            : undefined
                                                    }
                                                    key={label}
                                                >
                                                    {value(row)}
                                                </td>
                                            ),
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </section>
                </>
            )}
        </div>
    );
}

function Filter({
    label,
    value,
    setValue,
    options,
}: {
    label: string;
    value: string;
    setValue: (value: string) => void;
    options: Record<string, string>;
}) {
    return (
        <Field label={label}>
            <select
                aria-label={label}
                className={control}
                value={value}
                onChange={(event) => setValue(event.target.value)}
            >
                <option value="">Todas las opciones</option>
                {Object.entries(options).map(([key, option]) => (
                    <option key={key} value={key}>
                        {option}
                    </option>
                ))}
            </select>
        </Field>
    );
}
