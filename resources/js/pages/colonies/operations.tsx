import { Head, Link, router, useHttp } from '@inertiajs/react';
import {
    ChevronRight,
    HeartPulse,
    Phone,
    ScanLine,
    Search,
    UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { control } from '@/components/colonies/registration-form';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { edit, operate, index, credentials } from '@/routes/admin/colonies';
import {
    index as scanner,
    store as mark,
} from '@/routes/admin/colonies/scanner';

type Row = {
    id: number;
    name: string;
    dni: string;
    age: number;
    locality: string;
    venue: string;
    days: string | null;
    code: string | null;
    status: 'confirmed' | 'waiting' | 'cancelled';
    position: number | null;
    scheduled: boolean;
    visits: string[];
    team: string;
    teacher: number | null;
    guardian?: string;
    phone?: string;
    emergency?: string;
    emergencyPhone?: string;
    notes?: Record<string, string>;
    blood?: string;
    doctor?: string;
    doctorPhone?: string;
};
type Venue = {
    name: string;
    capacity: number;
    used: Record<string, number>;
    daily: boolean;
    hours: string | null;
    manage: boolean;
};
type EventRow = {
    id: number | null;
    actor: string;
    time: string;
    action: string;
    details: string | null;
};
type Props = {
    rows: Row[];
    venues: Record<string, Venue>;
    teachers: Record<number, string>;
    today: string;
    admin: boolean;
    health: boolean;
    scan: boolean;
    attendanceOpen: boolean;
    weekdays: Record<string, string>;
    events: EventRow[];
};
const issues: Record<string, string> = {
    isAllergic: 'Alergias',
    takesMedication: 'Medicación',
    hasChronicDisease: 'Enfermedades crónicas',
    hasDietaryRestriction: 'Alimentación',
    hasPhysicalLimitation: 'Limitaciones físicas',
    hasInsurance: 'Cobertura médica',
};
const normalize = (value: string) =>
    value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f.\s-]/g, '');
const dateLabel = (value: string) => value.split('-').reverse().join('/');
const stateLabel = (row: Row, today: string) =>
    row.status === 'waiting'
        ? 'Espera · N.º ' + row.position
        : row.status === 'cancelled'
          ? 'Baja'
          : row.visits.includes(today)
            ? 'Presente'
            : row.scheduled
              ? 'Sin ingreso'
              : 'Sin jornada hoy';
const alertFor = (row: Row) =>
    Object.keys(row.notes ?? {}).some((key) => key !== 'hasInsurance');
function History({ items }: { items: EventRow[] }) {
    return (
        <ol className="divide-y">
            {items.map((event, i) => (
                <li className="grid gap-1 py-3 text-sm" key={i}>
                    <strong>
                        {event.action} {event.id && ' · Ficha ' + event.id}
                    </strong>
                    <span>
                        {event.time} · {event.actor}
                    </span>
                    {event.details && (
                        <span className="wrap-anywhere text-muted-foreground">
                            {event.details}
                        </span>
                    )}
                </li>
            ))}
        </ol>
    );
}
function CheckIn({ row }: { row: Row }) {
    const request = useHttp<{ qr: string }, { message: string }>({
        qr: row.dni.replace(/[^0-9]/g, ''),
    });
    const [message, setMessage] = useState('');

    return (
        <div className="grid gap-2">
            <Button
                disabled={request.processing || !!message}
                onClick={() => {
                    if (
                        !window.confirm(
                            (row.scheduled
                                ? ''
                                : 'Hoy no le corresponde asistir. ') +
                                '¿Registrar el ingreso de ' +
                                row.name +
                                '?',
                        )
                    ) {
                        return;
                    }

                    void request.post(mark.url(), {
                        onSuccess: ({ message }) => {
                            setMessage(message);
                            router.reload({
                                only: ['rows', 'events', 'today'],
                            });
                        },
                    });
                }}
            >
                Registrar asistencia de hoy
            </Button>
            {request.errors.qr && (
                <span role="alert" className="text-destructive">
                    {request.errors.qr}
                </span>
            )}
            {message && <span role="status">{message}</span>}
        </div>
    );
}
function Actions({
    row,
    venues,
    teachers,
    rows,
    admin,
    weekdays,
}: Pick<Props, 'venues' | 'teachers' | 'rows' | 'admin' | 'weekdays'> & {
    row: Row;
}) {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const group = rows.filter(
        (item) =>
            item.status === 'confirmed' &&
            item.venue === row.venue &&
            item.code === row.code &&
            item.team === row.team,
    );
    function submit(
        action: string,
        values: Record<string, string | number[] | null> = {},
    ) {
        setError('');
        setBusy(true);
        setMessage('');
        router.patch(
            operate.url(row.id),
            { action, ...values },
            {
                preserveScroll: true,
                onError: (errors) => setError(Object.values(errors)[0]),
                onSuccess: () => {
                    setMessage('Cambios guardados');
                },
                onFinish: () => setBusy(false),
            },
        );
    }

    return (
        <div className="grid gap-3">
            {row.status === 'cancelled' && (
                <Button
                    disabled={busy}
                    onClick={() => {
                        if (
                            window.confirm(
                                '¿Reactivar esta inscripción si hay lugar disponible?',
                            )
                        ) {
                            submit('restore');
                        }
                    }}
                >
                    Reactivar si hay cupo
                </Button>
            )}
            {row.status === 'waiting' && (
                <Button
                    disabled={busy || row.position !== 1}
                    onClick={() => submit('promote')}
                >
                    Confirmar ingreso desde la espera
                </Button>
            )}
            {row.status === 'confirmed' && (
                <>
                    <details className="rounded-xl border p-3">
                        <summary className="cursor-pointer font-medium">
                            Grupo y profesor
                        </summary>
                        <form
                            className="mt-3 grid gap-3"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const data = new FormData(e.currentTarget);
                                submit('group', {
                                    team: String(data.get('team')),
                                    teacher:
                                        String(data.get('teacher')) || null,
                                    ids: data.has('bulk')
                                        ? group.map((item) => item.id)
                                        : [row.id],
                                });
                            }}
                        >
                            <label>
                                Grupo
                                <Input
                                    name="team"
                                    maxLength={60}
                                    defaultValue={row.team}
                                    placeholder="Automático por edad"
                                />
                            </label>
                            <label>
                                Profesor
                                <select
                                    className={control}
                                    defaultValue={row.teacher ?? ''}
                                    name="teacher"
                                >
                                    <option value="">Sin asignar</option>
                                    {Object.entries(teachers).map(
                                        ([id, name]) => (
                                            <option key={id} value={id}>
                                                {name}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </label>
                            {group.length > 1 && (
                                <label>
                                    <input type="checkbox" name="bulk" />{' '}
                                    Aplicar a todo el grupo actual de esta sede
                                    y jornada ({group.length})
                                </label>
                            )}
                            <Button disabled={busy}>Guardar grupo</Button>
                        </form>
                    </details>
                    {admin && (
                        <details className="rounded-xl border p-3">
                            <summary className="cursor-pointer font-medium">
                                Cambiar sede o días por excepción
                            </summary>
                            <form
                                className="mt-3 grid gap-3"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    const data = new FormData(e.currentTarget);
                                    const days = data.getAll('day').join('');

                                    if (!days) {
                                        setError('Elegí al menos un día');

                                        return;
                                    }

                                    submit('move', {
                                        venue: String(data.get('venue')),
                                        days:
                                            days === 'MJ'
                                                ? 'MAR-JUE'
                                                : days === 'XV'
                                                  ? 'MIE-VIE'
                                                  : days,
                                    });
                                }}
                            >
                                <select
                                    aria-label="Nueva sede"
                                    className={control}
                                    name="venue"
                                    defaultValue={row.venue}
                                >
                                    {Object.entries(venues).map(([key, v]) => (
                                        <option value={key} key={key}>
                                            {v.name}
                                        </option>
                                    ))}
                                </select>
                                <div className="flex flex-wrap gap-3">
                                    {Object.entries(weekdays).map(
                                        ([code, label]) => (
                                            <label key={code}>
                                                <input
                                                    type="checkbox"
                                                    name="day"
                                                    value={code}
                                                    defaultChecked={(row.code ===
                                                    'MAR-JUE'
                                                        ? 'MJ'
                                                        : row.code === 'MIE-VIE'
                                                          ? 'XV'
                                                          : (row.code ?? '')
                                                    ).includes(code)}
                                                />{' '}
                                                {label}
                                            </label>
                                        ),
                                    )}
                                </div>
                                <p className="text-xs">
                                    Al cambiar la asignación, se recalcula el
                                    grupo y se libera la asignación de profesor.
                                </p>
                                <Button disabled={busy}>
                                    Guardar excepción
                                </Button>
                            </form>
                        </details>
                    )}
                </>
            )}
            {row.status !== 'cancelled' && (
                <details className="rounded-xl border p-3">
                    <summary className="cursor-pointer font-medium text-destructive">
                        Dar de baja
                    </summary>
                    <form
                        className="mt-3 grid gap-3"
                        onSubmit={(e) => {
                            e.preventDefault();

                            if (
                                window.confirm(
                                    '¿Confirmás la baja de ' + row.name + '?',
                                )
                            ) {
                                submit('cancel', {
                                    reason: String(
                                        new FormData(e.currentTarget).get(
                                            'reason',
                                        ),
                                    ),
                                });
                            }
                        }}
                    >
                        <Input
                            name="reason"
                            placeholder="Motivo de la baja"
                            required
                            maxLength={250}
                        />
                        <Button disabled={busy} variant="destructive">
                            Confirmar baja
                        </Button>
                    </form>
                </details>
            )}
            {error && (
                <p role="alert" className="text-destructive">
                    {error}
                </p>
            )}
            {message && <p role="status">{message}</p>}
        </div>
    );
}
export default function Operations(props: Props) {
    const {
        rows,
        venues,
        teachers,
        today,
        admin,
        health,
        scan,
        weekdays,
        events,
    } = props;
    const [id, setId] = useState<number | null>(() =>
        typeof window === 'undefined'
            ? null
            : Number(new URLSearchParams(window.location.search).get('ficha')),
    );
    const [expanded, setExpanded] = useState(false);
    const [search, setSearch] = useState('');
    const [venue, setVenue] = useState('');
    const [filter, setFilter] = useState('confirmed');
    const [group, setGroup] = useState('');
    const [locality, setLocality] = useState('');
    const [history, setHistory] = useState(false);
    const selected = rows.find((row) => row.id === id);
    const manage = Object.values(venues).some((v) => v.manage);
    const filters: Record<string, string> = {
        confirmed: 'Inscriptos',
        scheduled: 'Les toca hoy',
        present: 'Presentes',
        absent: 'Sin ingreso',
        ...(health ? { medical: 'Alertas médicas' } : {}),
        ...(manage ? { waiting: 'En espera', cancelled: 'Bajas' } : {}),
    };
    const matches = (row: Row, key: string) =>
        row.status === 'confirmed'
            ? key === 'confirmed' ||
              (key === 'scheduled' && row.scheduled) ||
              (key === 'present' && row.visits.includes(today)) ||
              (key === 'absent' &&
                  row.scheduled &&
                  !row.visits.includes(today)) ||
              (key === 'medical' && alertFor(row))
            : key === row.status;
    const teamLabel = (row: Row) =>
        row.team + ' · ' + (row.days ?? 'Sin jornada');
    const filtered = rows.filter(
        (row) =>
            (!venue || row.venue === venue) &&
            (!locality || row.locality === locality) &&
            (!group || teamLabel(row) === group) &&
            matches(row, filter) &&
            [
                row.name,
                row.dni,
                row.guardian,
                row.phone,
                row.teacher && teachers[row.teacher],
            ].some(
                (value) =>
                    value && normalize(value).includes(normalize(search)),
            ),
    );
    const options = (values: string[]) =>
        [...new Set(values.filter(Boolean))]
            .sort()
            .map((value) => <option key={value}>{value}</option>);

    return (
        <div className="mx-auto grid w-full max-w-6xl min-w-0 gap-5 p-3 sm:p-6">
            <Head title="Fichas de Colonias" />
            <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#103644] p-5 text-white">
                <div>
                    <p className="text-sm text-teal-100">
                        Colonias de verano · {dateLabel(today)}
                    </p>
                    <h1 className="mt-1 text-2xl font-bold">
                        Fichas y asistencia
                    </h1>
                </div>
                <div className="flex flex-wrap gap-2">
                    {admin && (
                        <Button asChild variant="secondary">
                            <Link href={index()}>Administración</Link>
                        </Button>
                    )}
                    {scan && (
                        <Button asChild variant="secondary">
                            <Link href={scanner()}>
                                <ScanLine /> Escanear
                            </Link>
                        </Button>
                    )}
                </div>
            </header>
            <Button
                className="min-h-11 lg:hidden"
                variant="outline"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
            >
                {expanded
                    ? 'Ocultar resumen'
                    : 'Ver cupos y asistencia por sede'}
            </Button>
            <div
                className={
                    (expanded ? 'grid' : 'hidden') +
                    ' gap-3 lg:grid lg:grid-cols-2'
                }
            >
                {Object.entries(venues).map(([code, v]) => {
                    const members = rows.filter((r) => r.venue === code);
                    const used = Math.max(0, ...Object.values(v.used));

                    return (
                        <section
                            className="grid gap-3 rounded-2xl border bg-card p-4"
                            key={code}
                        >
                            <h2 className="font-bold">
                                {v.name}{' '}
                                <span className="text-sm font-normal">
                                    {v.hours}
                                </span>
                            </h2>
                            <div className="h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                    className="h-full bg-teal-600"
                                    style={{
                                        width:
                                            Math.min(
                                                100,
                                                (used * 100) /
                                                    (v.capacity || 1),
                                            ) + '%',
                                    }}
                                />
                            </div>
                            <p className="text-sm">
                                {used} de {v.capacity} lugares ·{' '}
                                {v.capacity
                                    ? Math.round((used * 100) / v.capacity)
                                    : 0}
                                % de ocupación{' '}
                                {v.daily && 'en el día más concurrido'}
                            </p>
                            {v.daily ? (
                                <div className="flex flex-wrap gap-2 text-xs">
                                    {Object.entries(weekdays).map(
                                        ([key, label]) => (
                                            <span key={key}>
                                                {label.slice(0, 3)} ·{' '}
                                                {Math.max(
                                                    0,
                                                    v.capacity -
                                                        (v.used[key] ?? 0),
                                                )}{' '}
                                                libres
                                            </span>
                                        ),
                                    )}
                                </div>
                            ) : (
                                <p className="text-sm font-medium">
                                    {Math.max(0, v.capacity - used)} lugares
                                    libres
                                </p>
                            )}
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {[
                                    'confirmed',
                                    'present',
                                    'absent',
                                    ...(v.manage ? ['waiting'] : ['scheduled']),
                                ].map((key) => (
                                    <button
                                        key={key}
                                        aria-pressed={
                                            venue === code && filter === key
                                        }
                                        onClick={() => {
                                            setVenue(code);
                                            setFilter(key);
                                            setSearch('');
                                            setLocality('');
                                            setGroup('');
                                            setExpanded(false);
                                            setHistory(false);
                                        }}
                                        className="rounded-xl bg-muted px-1 py-3 text-xs font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                                    >
                                        <strong className="block text-xl">
                                            {
                                                members.filter((row) =>
                                                    matches(row, key),
                                                ).length
                                            }
                                        </strong>
                                        {filters[key]}
                                    </button>
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>
            <div className="flex flex-wrap gap-2">
                {Object.entries(filters).map(([key, label]) => (
                    <Button
                        className="min-h-10"
                        key={key}
                        variant={
                            !history && filter === key ? 'default' : 'outline'
                        }
                        onClick={() => {
                            setFilter(key);
                            setHistory(false);
                        }}
                    >
                        {label}{' '}
                        {key === 'waiting' &&
                            rows.filter((r) => r.status === 'waiting').length}
                    </Button>
                ))}
                {admin && (
                    <Button
                        variant={history ? 'default' : 'outline'}
                        onClick={() => setHistory(!history)}
                    >
                        Historial
                    </Button>
                )}
            </div>
            {history ? (
                <History items={events} />
            ) : (
                <>
                    <div className="sticky top-0 z-10 grid gap-2 bg-background py-2">
                        <label className="relative">
                            <Search className="absolute top-3 left-3 size-5 text-muted-foreground" />
                            <Input
                                className="h-11 pl-10"
                                aria-label="Buscar ficha"
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={
                                    manage || health
                                        ? 'Nombre, DNI, tutor o teléfono'
                                        : 'Nombre, DNI o profesor'
                                }
                            />
                        </label>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            <select
                                className={control}
                                aria-label="Sede"
                                value={venue}
                                onChange={(e) => setVenue(e.target.value)}
                            >
                                <option value="">Todas las sedes</option>
                                {Object.entries(venues).map(([code, v]) => (
                                    <option key={code} value={code}>
                                        {v.name}
                                    </option>
                                ))}
                            </select>
                            <select
                                className={control}
                                aria-label="Localidad"
                                value={locality}
                                onChange={(e) => setLocality(e.target.value)}
                            >
                                <option value="">Localidades</option>
                                {options(rows.map((row) => row.locality))}
                            </select>
                            <select
                                className={
                                    control + ' col-span-2 sm:col-span-1'
                                }
                                aria-label="Grupo"
                                value={group}
                                onChange={(e) => setGroup(e.target.value)}
                            >
                                <option value="">Todos los grupos</option>
                                {options(rows.map(teamLabel))}
                            </select>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                        <UsersRound className="size-4" />
                        {filters[filter]} · {filtered.length}
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                        {filtered.map((row) => (
                            <button
                                key={row.id}
                                onClick={() => setId(row.id)}
                                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-card p-4 text-left hover:border-teal-600"
                            >
                                <span className="grid gap-1 text-sm">
                                    <strong className="text-base wrap-anywhere">
                                        {row.name}{' '}
                                        {alertFor(row) && (
                                            <HeartPulse
                                                className="inline size-4 text-rose-600"
                                                aria-label="Atención especial"
                                            />
                                        )}
                                    </strong>
                                    <span>
                                        DNI {row.dni} · {row.age} años ·{' '}
                                        {row.locality}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {venues[row.venue].name} ·{' '}
                                        {teamLabel(row)}
                                    </span>
                                    <span className="font-semibold text-teal-800 dark:text-teal-200">
                                        {stateLabel(row, today)}
                                    </span>
                                </span>
                                <ChevronRight className="size-5 shrink-0" />
                            </button>
                        ))}
                    </div>
                    {!filtered.length && (
                        <p className="rounded-xl border p-6 text-center">
                            No hay participantes con estos filtros.
                        </p>
                    )}
                </>
            )}
            <Dialog
                open={!!selected}
                onOpenChange={(open) => {
                    if (!open) {
                        setId(null);
                    }
                }}
            >
                {selected && (
                    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
                        <DialogTitle className="pr-6 text-xl">
                            {selected.name}
                        </DialogTitle>
                        <DialogDescription>
                            Ficha {selected.id} · DNI {selected.dni} ·{' '}
                            {selected.age} años · {selected.locality}
                        </DialogDescription>
                        <div className="grid gap-1 rounded-xl bg-muted p-4 text-sm">
                            <strong>
                                {venues[selected.venue].name} ·{' '}
                                {stateLabel(selected, today)}
                            </strong>
                            <p>
                                {selected.days} {venues[selected.venue].hours}
                            </p>
                            <p>
                                Grupo {selected.team} ·{' '}
                                {selected.teacher
                                    ? teachers[selected.teacher]
                                    : 'Sin profesor asignado'}
                            </p>
                        </div>
                        {scan &&
                            props.attendanceOpen &&
                            selected.status === 'confirmed' &&
                            !selected.visits.includes(today) && (
                                <CheckIn key={selected.id} row={selected} />
                            )}
                        {selected.emergencyPhone && (
                            <a
                                className="flex items-center gap-3 rounded-xl bg-rose-50 p-3 font-semibold text-rose-900"
                                href={'tel:' + selected.emergencyPhone}
                            >
                                <Phone className="size-5" />
                                Emergencia · {selected.emergency} ·{' '}
                                {selected.emergencyPhone}
                            </a>
                        )}
                        {health && (
                            <section className="grid gap-1 rounded-xl border p-3 text-sm">
                                <h3 className="font-semibold">
                                    Salud · Grupo {selected.blood}
                                </h3>
                                {!alertFor(selected) && (
                                    <p>Sin alertas informadas</p>
                                )}
                                {Object.entries(selected.notes ?? {}).map(
                                    ([key, note]) => (
                                        <p className="wrap-anywhere" key={key}>
                                            <strong>{issues[key]} · </strong>
                                            {note}
                                        </p>
                                    ),
                                )}
                                {selected.doctor && (
                                    <a href={'tel:' + selected.doctorPhone}>
                                        {selected.doctor} ·{' '}
                                        {selected.doctorPhone}
                                    </a>
                                )}
                            </section>
                        )}
                        {selected.guardian && (
                            <div>
                                <p className="font-medium">
                                    Tutor · {selected.guardian}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <Button variant="outline" asChild>
                                        <a href={'tel:' + selected.phone}>
                                            {selected.phone}
                                        </a>
                                    </Button>
                                    <Button variant="outline" asChild>
                                        <a
                                            target="_blank"
                                            rel="noreferrer"
                                            href={
                                                'https://wa.me/' +
                                                (selected.phone ?? '')
                                                    .replace(/\D/g, '')
                                                    .replace(/^(?!54)0?/, '549')
                                            }
                                        >
                                            WhatsApp
                                        </a>
                                    </Button>
                                </div>
                            </div>
                        )}
                        <details>
                            <summary className="cursor-pointer font-medium">
                                Asistencias · {selected.visits.length}
                            </summary>
                            <p className="text-sm">
                                {selected.visits.map(dateLabel).join(' · ') ||
                                    'Todavía no registró ingresos'}
                            </p>
                        </details>
                        {admin && selected.status === 'confirmed' && (
                            <div className="flex flex-wrap gap-2">
                                <Button asChild>
                                    <Link href={edit(selected.id)}>
                                        Editar ficha
                                    </Link>
                                </Button>
                                <Button variant="outline" asChild>
                                    <Link
                                        href={credentials({
                                            query: { participant: selected.id },
                                        })}
                                    >
                                        Credencial
                                    </Link>
                                </Button>
                            </div>
                        )}
                        {venues[selected.venue].manage &&
                            (selected.status !== 'cancelled' || admin) && (
                                <Actions
                                    key={
                                        selected.id +
                                        selected.status +
                                        selected.venue +
                                        selected.code
                                    }
                                    {...props}
                                    row={selected}
                                />
                            )}
                        {admin && (
                            <details>
                                <summary className="cursor-pointer">
                                    Historial de cambios
                                </summary>
                                <History
                                    items={events.filter(
                                        (e) => e.id === selected.id,
                                    )}
                                />
                            </details>
                        )}
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
