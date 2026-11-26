import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { BrowserQRCodeReader } from '@zxing/browser';
import { Download, Phone, Plus, Printer, ScanLine, Search } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { control, Field } from '@/components/colonies/registration-form';
import Heading from '@/components/heading';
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
    days: string | null;
    transport: boolean;
    renewal: boolean;
    medical: string[];
    guardian: string;
    phone: string;
    emergency: string;
    emergencyPhone: string;
    attendance: string[];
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
        registration_closes: 'Cierre de inscripción',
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

function Camera({ onRead }: { onRead: (value: string) => void }) {
    const video = useRef<HTMLVideoElement>(null);
    const read = useRef(onRead);
    const [status, setStatus] = useState('Solicitando acceso a la cámara…');

    useEffect(() => {
        read.current = onRead;
    }, [onRead]);

    useEffect(() => {
        let running = true;
        let stop: (() => void) | undefined;
        const reader = new BrowserQRCodeReader();

        if (video.current) {
            void reader
                .decodeFromVideoDevice(
                    undefined,
                    video.current,
                    (result, _error, controls) => {
                        if (result && running) {
                            running = false;
                            controls.stop();
                            read.current(result.getText());
                        }
                    },
                )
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
                {status}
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

function Counts({
    title,
    values,
}: {
    title: string;
    values: [string, number][];
}) {
    return (
        <section className="rounded-lg border p-4">
            <h2 className="mb-3 font-bold">{title}</h2>
            {values.length ? (
                <dl className="grid gap-1 text-sm">
                    {values.map(([key, value]) => (
                        <div key={key} className="flex justify-between gap-3">
                            <dt>{key}</dt>
                            <dd className="font-semibold tabular-nums">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            ) : (
                <p className="text-sm text-muted-foreground">Sin registros</p>
            )}
        </section>
    );
}

function group(rows: Row[], key: (row: Row) => string): [string, number][] {
    const counts = new Map<string, number>();

    for (const row of rows) {
        const value = key(row);
        counts.set(value, (counts.get(value) ?? 0) + 1);
    }

    return Array.from(counts.entries()).sort(([a], [b]) =>
        a.localeCompare(b, 'es'),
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
        setCamera(false);
        const raw = value.trim();
        const match = raw.match(/^\d{7,8}$/)
            ? records.find((row) => row.dni === raw)
            : records.find((row) => row.qr === raw);

        if (match) {
            setPending(match);
            setListStatus('');
        } else {
            setListStatus('No encontramos una inscripción para ese QR.');
        }
    }

    async function copy(row: Row) {
        try {
            await navigator.clipboard.writeText(
                [
                    row.name,
                    `DNI ${row.dni} · ${locations[row.location]} · ${row.locality}`,
                    `Responsable ${row.guardian}: ${row.phone}`,
                    `Emergencia ${row.emergency}: ${row.emergencyPhone}`,
                    ...row.medical,
                ].join('\n'),
            );
            setListStatus('Datos copiados.');
        } catch {
            setListStatus('No se pudo acceder al portapapeles.');
        }
    }

    return (
        <div className="grid gap-5 p-4 md:p-7">
            <Head title={`Panel de Colonias ${season.year}`} />
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                <Heading
                    title={`Colonias de Verano ${season.year}`}
                    description={
                        season.open
                            ? 'Preinscripción abierta'
                            : 'Preinscripción cerrada'
                    }
                />
                <Button asChild>
                    <Link href={create()}>
                        <Plus /> Inscribir desde el panel
                    </Link>
                </Button>
            </div>
            <nav
                aria-label="Secciones de Colonias"
                className="flex flex-wrap gap-2 print:hidden"
            >
                {(Object.entries(views) as [View, string][]).map(
                    ([key, title]) => (
                        <Button
                            key={key}
                            type="button"
                            variant={key === view ? 'default' : 'outline'}
                            size="sm"
                            aria-pressed={view === key}
                            onClick={() => {
                                setCamera(false);
                                setPending(null);
                                setListStatus('');
                                setView(key);
                            }}
                        >
                            {title}
                        </Button>
                    ),
                )}
            </nav>
            {(flashed || listStatus) && (
                <p
                    role="status"
                    className="rounded-md border bg-muted p-3 text-sm print:hidden"
                >
                    {listStatus || flashed}
                </p>
            )}

            {view === 'settings' ? (
                <SeasonSettings season={season} />
            ) : view === 'overview' ? (
                <div className="grid gap-4 lg:grid-cols-3">
                    <Counts
                        title="Inscripciones"
                        values={[
                            ['Total', records.length],
                            [
                                'Usan Línea Fray',
                                records.filter((row) => row.transport).length,
                            ],
                            [
                                'Atención especial',
                                records.filter((row) => row.medical.length)
                                    .length,
                            ],
                        ]}
                    />
                    <Counts
                        title="Cupos disponibles"
                        values={Object.entries(locations).map(
                            ([code, name]) => [
                                name,
                                Math.max(
                                    0,
                                    (code === 'EVITA'
                                        ? season.evita_capacity
                                        : season.campo_capacity) -
                                        records.filter(
                                            (row) => row.location === code,
                                        ).length,
                                ),
                            ],
                        )}
                    />
                    <Counts
                        title="Inscriptos por sede"
                        values={group(
                            records,
                            (row) => locations[row.location],
                        )}
                    />
                    <Counts
                        title="Por edad"
                        values={group(records, (row) => `${row.age} años`)}
                    />
                    <Counts
                        title="Por localidad"
                        values={group(records, (row) => row.locality)}
                    />
                    <Counts
                        title="Por jornada"
                        values={group(
                            records,
                            (row) => days[row.days ?? ''] || 'Sin asignar',
                        )}
                    />
                </div>
            ) : (
                <>
                    <div className="grid gap-4 rounded-lg border p-4 print:hidden">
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
                                    onClick={() => setCamera(!camera)}
                                >
                                    <ScanLine />{' '}
                                    {camera
                                        ? 'Cerrar cámara'
                                        : 'Escanear credencial'}
                                </Button>
                            </div>
                        )}
                        {camera && <Camera onRead={scan} />}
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
                                    >
                                        Cerrar
                                    </Button>
                                </div>
                            </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="mr-auto text-sm font-medium">
                                {view === 'attendance'
                                    ? `${present.length} presentes de ${visible.length}`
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
                                        variant="outline"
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
                    <div className="grid gap-2 print:hidden">
                        {visible.length === 0 && (
                            <p className="rounded-lg border p-4 text-sm text-muted-foreground">
                                No hay inscripciones con estos filtros.
                            </p>
                        )}
                        {visible.map((row) => (
                            <article
                                key={row.id}
                                className="grid items-center gap-3 rounded-lg border p-4 md:grid-cols-[1fr_1fr_auto]"
                            >
                                <div>
                                    <h2 className="font-bold">{row.name}</h2>
                                    <p className="text-sm text-muted-foreground">
                                        DNI {row.dni} · {row.age} años ·{' '}
                                        {row.locality}
                                    </p>
                                    {row.renewal && (
                                        <p className="text-sm font-medium">
                                            Reinscripción
                                        </p>
                                    )}
                                    <p className="text-sm">
                                        {locations[row.location]}
                                        {row.transport && ' · Línea Fray'}
                                    </p>
                                    {row.medical.length > 0 && (
                                        <p className="mt-1 text-sm text-red-700 dark:text-red-400">
                                            {row.medical.join(' · ')}
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button asChild size="sm" variant="outline">
                                        <a href={telephone(row.phone)}>
                                            <Phone /> {row.guardian}
                                        </a>
                                    </Button>
                                    {(view === 'emergency' ||
                                        view === 'medical') && (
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
                                src="/assets/colonias/logo.png"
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
