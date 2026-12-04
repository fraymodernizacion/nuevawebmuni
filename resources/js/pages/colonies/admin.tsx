import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { BrowserQRCodeReader } from '@zxing/browser';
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
    UsersRound,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { AttendanceVisit } from '@/components/colonies/attendance-history';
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
    edit,
    download,
    settings,
} from '@/routes/admin/colonies';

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
    | 'settings';

const views: Record<View, string> = {
    overview: 'Resumen',
    list: 'Inscriptos',
    medical: 'Atención especial',
    transport: 'Línea Fray',
    emergency: 'Emergencias',
    attendance: 'Asistencia',
    settings: 'Temporada',
};

const viewIcons = {
    overview: LayoutDashboard,
    list: UsersRound,
    medical: HeartPulse,
    transport: BusFront,
    emergency: PhoneCall,
    attendance: CalendarCheck,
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

function SeasonSettings({ season }: { season: Season }) {
    const form = useForm({
        enabled: season.enabled,
        registration_opens: season.registration_opens ?? '',
        registration_closes: season.registration_closes ?? '',
        starts_on: season.starts_on ?? '',
        ends_on: season.ends_on ?? '',
        evita_capacity: season.evita_capacity,
        campo_capacity: season.campo_capacity,
    });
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
            <h2 className="font-bold">
                Configuración de la temporada {season.year}
            </h2>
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
                <Field
                    label="Cupos de Polideportivo Evita"
                    error={form.errors.evita_capacity}
                >
                    <Input
                        type="number"
                        min={0}
                        max={10000}
                        required
                        value={form.data.evita_capacity}
                        onChange={(event) =>
                            form.setData(
                                'evita_capacity',
                                event.target.valueAsNumber,
                            )
                        }
                    />
                </Field>
                <Field
                    label="Cupos de Club de Campo Municipal"
                    error={form.errors.campo_capacity}
                >
                    <Input
                        type="number"
                        min={0}
                        max={10000}
                        required
                        value={form.data.campo_capacity}
                        onChange={(event) =>
                            form.setData(
                                'campo_capacity',
                                event.target.valueAsNumber,
                            )
                        }
                    />
                </Field>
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
            <Button
                className="justify-self-start"
                type="submit"
                disabled={form.processing}
            >
                Guardar temporada
            </Button>
        </form>
    );
}

function Camera({
    onRead,
    paused,
}: {
    onRead: (value: string) => boolean;
    paused: boolean;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const read = useRef(onRead);
    const blocking = useRef(paused);
    const [status, setStatus] = useState('Solicitando acceso a la cámara…');

    useEffect(() => {
        read.current = onRead;
        blocking.current = paused;
    }, [onRead, paused]);

    useEffect(() => {
        let running = true;
        let stop: (() => void) | undefined;
        let lastRead: { value: string; time: number } | undefined;
        const reader = new BrowserQRCodeReader();

        if (video.current) {
            void reader
                .decodeFromVideoDevice(undefined, video.current, (result) => {
                    if (!result || !running) {
                        return;
                    }

                    const value = result.getText();
                    const time = performance.now();
                    const repeated =
                        lastRead?.value === value && time - lastRead.time < 900;

                    if (!blocking.current || lastRead?.value === value) {
                        lastRead = { value, time };
                    }

                    if (!repeated && !blocking.current && read.current(value)) {
                        blocking.current = true;
                    }
                })
                .then((controls) => {
                    if (running) {
                        stop = () => controls.stop();
                        setStatus('Apuntá al QR de la credencial.');
                    } else {
                        controls.stop();
                    }
                })
                .catch(() => {
                    if (running) {
                        setStatus(
                            'No se pudo abrir la cámara. Podés buscar por nombre o DNI.',
                        );
                    }
                });
        }

        return () => {
            running = false;
            stop?.();
        };
    }, []);

    return (
        <div className="grid max-w-sm gap-2 rounded-lg border p-3">
            <p role="status" className="text-sm">
                {paused
                    ? 'Revisá la inscripción detectada para continuar.'
                    : status}
            </p>
            <video
                playsInline
                muted
                ref={video}
                className="max-h-56 w-full rounded bg-black"
            />
        </div>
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
                normalized(row.name).includes(normalized(query.trim())) ||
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
        <div className="grid min-w-0 gap-4 bg-municipal-surface/60 px-4 py-4 sm:gap-6 md:px-7 md:py-6 dark:bg-background print:bg-white print:p-0">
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
                    <Button
                        asChild
                        className="min-h-11 gap-2 bg-white px-4 text-[#103644] shadow-sm hover:bg-emerald-50"
                    >
                        <Link href={create()}>
                            <Plus aria-hidden="true" /> Inscribir desde el panel
                        </Link>
                    </Button>
                </div>
            </header>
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

            {view === 'settings' ? (
                <SeasonSettings season={season} />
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
                            <Field label="Nombre o DNI">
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
                            <Camera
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
                                                    { preserveScroll: true },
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
                                        <Link href={edit(row.id)}>Ficha</Link>
                                    </Button>
                                </div>
                            </article>
                        ))}
                    </div>
                    <section
                        data-colony-print
                        className="hidden text-black print:block"
                    >
                        <div className="mb-4 flex items-center gap-3">
                            <img
                                src="/assets/optimized/fme-04.png"
                                alt=""
                                className="size-12 object-contain"
                            />
                            <div>
                                <p>Municipalidad de Fray Mamerto Esquiú</p>
                                <h1 className="text-xl font-bold">
                                    {views[view]} · Colonias {season.year}
                                </h1>
                                {view === 'attendance' && <p>{date}</p>}
                            </div>
                        </div>
                        <table className="w-full border-collapse text-left text-xs">
                            <thead>
                                <tr>
                                    {[
                                        'Nombre',
                                        'DNI',
                                        'Edad',
                                        'Sede',
                                        'Localidad',
                                        'Jornada',
                                        'Tel. responsable',
                                        'Observaciones',
                                    ].map((label) => (
                                        <th
                                            className="border p-1.5"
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
                                        {[
                                            row.name,
                                            row.dni,
                                            row.age,
                                            locations[row.location],
                                            row.locality,
                                            days[row.days ?? ''] ?? '',
                                            row.phone,
                                            [
                                                row.transport
                                                    ? 'Línea Fray'
                                                    : '',
                                                ...row.medical,
                                            ]
                                                .filter(Boolean)
                                                .join(' · '),
                                        ].map((value, index) => (
                                            <td
                                                className="border p-1.5"
                                                key={index}
                                            >
                                                {value}
                                            </td>
                                        ))}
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
