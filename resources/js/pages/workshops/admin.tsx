import { Head, Link, router, useHttp, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AttendanceCamera from '@/components/colonies/attendance-camera';
import { ProcedureAnswers } from '@/components/procedure-fields';
import type { ProcedureSubmission } from '@/components/procedure-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WorkshopCover } from '@/components/workshops/cover';
import { index as mailSettings } from '@/routes/admin/mail';
import {
    attendance as mark,
    cancel,
    index,
    participant,
    visibility,
} from '@/routes/admin/workshops';
import WorkshopEditor from './editor';
import type { Workshop } from './types';

type RecordData = {
    name: string;
    dni: string;
    phone: string;
    birth: string;
    email?: string;
    address: string;
    responsible: { name: string; dni: string };
    relationship?: string;
    emergency: string;
    emergency_phone: string;
    emergency_relationship: string;
    medical: string;
    insurance?: string;
    blood_type?: string;
    image_consent: string;
    submission: ProcedureSubmission | null;
};
type Props = {
    workshops: Workshop[];
    selected: number | null;
    season: number;
    activeSeason: number;
    seasons: number[];
    today: string;
    attendance: string | null;
    records: null | {
        data: {
            id: number;
            cancelled: boolean;
            data: RecordData;
            dates: string[];
        }[];
        prev_page_url: string | null;
        next_page_url: string | null;
        current_page: number;
        last_page: number;
    };
};

type ParticipantRegistration = {
    id: number;
    season: number;
    name: string;
    workshop: string;
    venue: string;
    workshopId: number;
};
function ParticipantSearch() {
    const form = useHttp<
        { dni: string },
        { registrations: ParticipantRegistration[] }
    >({ dni: '' });
    const [results, setResults] = useState<ParticipantRegistration[] | null>(
        null,
    );
    const [error, setError] = useState('');

    return (
        <details className="min-w-0 rounded-xl border bg-card p-4">
            <summary className="cursor-pointer font-semibold">
                Buscar inscripciones por DNI
            </summary>
            <form
                className="mt-3 flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                    event.preventDefault();

                    if (form.processing) {
                        return;
                    }

                    setResults(null);
                    setError('');
                    void form
                        .post(participant.url(), {
                            onSuccess: (result) =>
                                setResults(result.registrations),
                            onError: () =>
                                setError('Ingresá un DNI de 7 u 8 cifras.'),
                            onHttpException: () =>
                                setError('No se pudo completar la búsqueda.'),
                            onNetworkError: () =>
                                setError('No se pudo completar la búsqueda.'),
                        })
                        .catch(() => undefined);
                }}
            >
                <label className="min-w-0 flex-1 text-sm font-semibold">
                    DNI del participante
                    <Input
                        className="mt-1 h-11"
                        required
                        maxLength={12}
                        inputMode="numeric"
                        autoComplete="off"
                        value={form.data.dni}
                        onChange={(e) => {
                            form.setData('dni', e.target.value);
                            setResults(null);
                            setError('');
                        }}
                    />
                </label>
                <Button className="h-11" disabled={form.processing}>
                    {form.processing ? 'Buscando…' : 'Buscar'}
                </Button>
            </form>
            {error && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                    {error}
                </p>
            )}
            {results && (
                <div aria-live="polite" className="mt-3 divide-y">
                    {results.length === 0 && (
                        <p className="text-sm">
                            No se encontraron inscripciones para ese DNI.
                        </p>
                    )}
                    {results.map((row) => (
                        <div
                            key={row.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-3"
                        >
                            <div>
                                <strong>{row.workshop}</strong>
                                <p className="text-sm text-muted-foreground">
                                    {row.name} · {row.season} · {row.venue}
                                </p>
                            </div>
                            <Button variant="outline" asChild>
                                <Link
                                    href={index(row.workshopId, {
                                        query: { season: row.season },
                                    })}
                                >
                                    Ver padrón
                                </Link>
                            </Button>
                        </div>
                    ))}
                </div>
            )}
        </details>
    );
}

export default function Admin({
    workshops,
    selected,
    season,
    activeSeason,
    seasons,
    records,
    today,
    attendance,
}: Props) {
    const current = workshops.find((w) => w.id === selected);
    const [filter, setFilter] = useState('');
    const archived = season !== activeSeason;
    const [visibilityBusy, setVisibilityBusy] = useState(false);
    const workshopUrl = (id: number | null, year = season) =>
        index(id ?? undefined, {
            query: year === activeSeason ? {} : { season: year },
        });
    const [scan, setScan] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    function present(data: { reference: string } | { id: number }) {
        if (busy || !current || archived) {
            return false;
        }

        setBusy(true);
        setError('');
        router.post(mark.url(current.id), data, {
            preserveScroll: true,
            onError: () =>
                setError(
                    'No se pudo registrar. Verificá el taller y la credencial.',
                ),
            onFinish: () => setBusy(false),
        });

        return true;
    }

    const creating =
        new URLSearchParams(usePage().url.split('?')[1]).get('nuevo') === '1';
    const createUrl = index(undefined, { query: { nuevo: 1 } });

    if (creating) {
        return (
            <main className="mx-auto grid w-full max-w-4xl min-w-0 gap-5 p-4 sm:p-7">
                <Head title="Nuevo taller municipal" />
                <Link
                    href={index()}
                    className="flex min-h-10 items-center text-sm font-semibold text-primary"
                >
                    ← Volver a Talleres
                </Link>
                <header className="rounded-2xl bg-[#103644] p-5 text-white sm:p-7">
                    <p className="mb-1 text-sm text-teal-100">
                        Talleres Municipales
                    </p>
                    <h1 className="text-2xl font-bold sm:text-3xl">
                        Nuevo taller
                    </h1>
                    <p className="mt-2 text-sm text-teal-50">
                        Completá los datos y elegí cuándo abrir las
                        inscripciones.
                    </p>
                </header>
                <WorkshopEditor />
            </main>
        );
    }

    return (
        <main className="grid gap-6 p-4 sm:p-7">
            <Head title="Gestión de Talleres Municipales" />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold">Talleres Municipales</h1>
                <Button asChild>
                    <Link href={createUrl}>Nuevo taller</Link>
                </Button>
            </div>
            <div className="grid min-w-0 gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-semibold">
                    Temporada del padrón
                    <select
                        className="h-11 min-w-0 rounded-lg border bg-background px-3"
                        value={season}
                        onChange={(e) => {
                            setScan(false);
                            router.get(
                                workshopUrl(selected, Number(e.target.value))
                                    .url,
                            );
                        }}
                    >
                        {seasons.map((year) => (
                            <option key={year} value={year}>
                                {year}
                                {year === activeSeason
                                    ? ' · Vigente'
                                    : ' · Historial'}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="grid gap-1 text-sm font-semibold lg:hidden">
                    Elegí un taller
                    <select
                        className="h-11 min-w-0 rounded-lg border bg-background px-3"
                        value={selected ?? ''}
                        onChange={(e) => {
                            setScan(false);
                            router.get(
                                workshopUrl(Number(e.target.value) || null).url,
                            );
                        }}
                    >
                        <option value="">Seleccioná un taller</option>
                        {workshops.map((w) => (
                            <option key={w.id} value={w.id}>
                                {w.name} · {w.venue}
                            </option>
                        ))}
                    </select>
                </label>
                <p className="self-end text-sm text-muted-foreground">
                    {archived
                        ? 'Estás consultando inscripciones y asistencias de una temporada anterior.'
                        : 'Los cupos y la asistencia corresponden a la temporada vigente.'}
                </p>
            </div>
            <Link
                className="inline-flex min-h-11 w-fit items-center rounded-xl border bg-card px-4 text-sm font-semibold text-foreground"
                href={mailSettings('talleres')}
            >
                Correos automáticos
            </Link>
            <ParticipantSearch />
            <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
                <nav
                    aria-label="Talleres"
                    className="hidden max-h-[78vh] content-start gap-2 overflow-y-auto lg:grid"
                >
                    <label className="sticky top-0 bg-background pb-2 text-sm font-semibold">
                        Talleres ({workshops.length})
                        <Input
                            type="search"
                            placeholder="Buscar taller o sede"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                        />
                    </label>
                    {workshops
                        .filter((w) =>
                            [w.name, w.venue, w.instructor]
                                .join(' ')
                                .toLowerCase()
                                .includes(filter.toLowerCase().trim()),
                        )
                        .map((w) => (
                            <Link
                                key={w.id}
                                href={workshopUrl(w.id)}
                                aria-current={
                                    selected === w.id ? 'page' : undefined
                                }
                                className="grid gap-1 rounded-xl border p-4 wrap-anywhere hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-muted"
                            >
                                <div className="flex items-center gap-3">
                                    <WorkshopCover workshop={w} compact />
                                    <strong>{w.name}</strong>
                                </div>
                                <span className="text-sm">
                                    {w.venue} · {w.schedule}
                                </span>
                                <span className="text-xs">
                                    {!w.open
                                        ? 'Cerrada'
                                        : w.forced_full ||
                                            (w.capacity !== null &&
                                                w.registrations_count >=
                                                    w.capacity)
                                          ? 'Completo'
                                          : 'Abierta'}{' '}
                                    · {w.registrations_count} /{' '}
                                    {w.capacity ?? '∞'} inscriptos vigentes ·{' '}
                                    {w.visible ? 'Visible' : 'Oculto'}
                                </span>
                            </Link>
                        ))}
                </nav>
                {current && records ? (
                    <section key={current.id} className="grid min-w-0 gap-4">
                        <h2 className="text-xl font-bold">
                            {current.name} · {season}
                            <span className="block text-sm font-medium text-muted-foreground">
                                {archived
                                    ? 'Padrón histórico'
                                    : current.registrations_count +
                                      ' inscriptos vigentes'}
                            </span>
                        </h2>
                        {!archived && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
                                <div>
                                    <p className="font-semibold">
                                        Visibilidad en la página
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {current.visible
                                            ? 'Visible en el catálogo público'
                                            : 'Oculto del catálogo público'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-label={
                                        'Visibilidad de ' + current.name
                                    }
                                    aria-checked={!!current.visible}
                                    disabled={visibilityBusy}
                                    onClick={() => {
                                        setVisibilityBusy(true);
                                        setError('');
                                        router.patch(
                                            visibility.url(current.id),
                                            { visible: !current.visible },
                                            {
                                                preserveScroll: true,
                                                onError: () =>
                                                    setError(
                                                        'No pudimos guardar la visibilidad.',
                                                    ),
                                                onFinish: () =>
                                                    setVisibilityBusy(false),
                                            },
                                        );
                                    }}
                                    className="flex h-11 min-w-24 items-center justify-center gap-2 rounded-full border px-3 text-sm font-semibold disabled:opacity-60 aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground"
                                >
                                    {current.visible ? 'Visible' : 'Oculto'}
                                </button>
                            </div>
                        )}
                        {!archived && (
                            <details className="rounded-xl border p-4">
                                <summary className="cursor-pointer font-semibold">
                                    Editar taller y cupos
                                </summary>
                                <div className="mt-4">
                                    <WorkshopEditor
                                        key={current.id}
                                        workshop={current}
                                    />
                                </div>
                            </details>
                        )}
                        {!archived && (
                            <div className="flex flex-wrap items-center gap-3">
                                <h3 className="font-semibold">
                                    Asistencia ·{' '}
                                    {today.split('-').reverse().join('/')}
                                </h3>
                                <Button
                                    variant="outline"
                                    onClick={() => setScan(!scan)}
                                >
                                    {scan ? 'Cerrar cámara' : 'Escanear QR'}
                                </Button>
                            </div>
                        )}
                        {!archived && scan && (
                            <div className="grid gap-2">
                                <p className="text-sm">
                                    Escaneá la credencial del participante para
                                    registrar asistencia solo en{' '}
                                    <strong>{current.name}</strong>.
                                </p>
                                <AttendanceCamera
                                    onRead={(reference) =>
                                        present({ reference })
                                    }
                                    paused={busy}
                                    unavailableMessage="No se pudo abrir la cámara. Marcá la asistencia en el listado."
                                />
                            </div>
                        )}
                        {error ? (
                            <p role="alert" className="text-destructive">
                                {error}
                            </p>
                        ) : (
                            attendance && (
                                <p role="status">Presente · {attendance}</p>
                            )
                        )}
                        {!records.data.length && (
                            <p className="rounded-xl border p-4">
                                No hay inscripciones registradas en esta
                                temporada.
                            </p>
                        )}
                        {records.data.map(
                            ({ id, data: d, dates, cancelled }) => (
                                <article
                                    key={id}
                                    className="grid gap-3 rounded-xl border p-4 wrap-anywhere"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h3 className="font-bold">
                                                {d.name}
                                            </h3>
                                            {cancelled && (
                                                <p className="text-sm text-muted-foreground">
                                                    Baja registrada
                                                </p>
                                            )}
                                            <p>
                                                DNI {d.dni} · Tel. {d.phone}
                                            </p>
                                        </div>
                                        {!archived && !cancelled && (
                                            <Button
                                                disabled={
                                                    busy ||
                                                    dates.includes(today)
                                                }
                                                onClick={() => present({ id })}
                                            >
                                                {dates.includes(today)
                                                    ? 'Presente'
                                                    : 'Marcar presente'}
                                            </Button>
                                        )}
                                    </div>
                                    <details>
                                        <summary className="cursor-pointer text-sm font-semibold">
                                            Ficha y asistencias ({dates.length})
                                        </summary>
                                        <div className="mt-3 grid gap-2 text-sm">
                                            <p>
                                                Nacimiento · {d.birth} ·{' '}
                                                {d.address} · {d.email}
                                            </p>
                                            <p>
                                                Responsable ·{' '}
                                                {d.responsible.name} · DNI{' '}
                                                {d.responsible.dni}{' '}
                                                {d.relationship}
                                            </p>
                                            <p>
                                                Emergencia · {d.emergency} ·{' '}
                                                {d.emergency_relationship} ·{' '}
                                                {d.emergency_phone}
                                            </p>
                                            <p>Salud · {d.medical}</p>
                                            <p>
                                                Grupo sanguíneo ·{' '}
                                                {d.blood_type || 'Sin informar'}{' '}
                                                · Obra social ·{' '}
                                                {d.insurance || 'Sin informar'}
                                            </p>
                                            <p>
                                                Uso de imagen ·{' '}
                                                {Number(d.image_consent)
                                                    ? 'Autorizado'
                                                    : 'No autorizado'}
                                            </p>
                                            <ProcedureAnswers
                                                submission={d.submission}
                                            />
                                            <p>
                                                Asistencias ·{' '}
                                                {dates.join(' · ') ||
                                                    'Sin registros'}
                                            </p>
                                            {!archived && !cancelled && (
                                                <Button
                                                    className="w-fit"
                                                    variant="destructive"
                                                    onClick={() => {
                                                        if (
                                                            window.confirm(
                                                                '¿Dar de baja a ' +
                                                                    d.name +
                                                                    ' y liberar su vacante?',
                                                            )
                                                        ) {
                                                            router.patch(
                                                                cancel.url(id),
                                                                {},
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            );
                                                        }
                                                    }}
                                                >
                                                    Dar de baja
                                                </Button>
                                            )}
                                        </div>
                                    </details>
                                </article>
                            ),
                        )}
                        {records.last_page > 1 && (
                            <div className="flex justify-between">
                                {records.prev_page_url && (
                                    <Link href={records.prev_page_url}>
                                        Anterior
                                    </Link>
                                )}
                                <span>
                                    {records.current_page} de{' '}
                                    {records.last_page}
                                </span>
                                {records.next_page_url && (
                                    <Link href={records.next_page_url}>
                                        Siguiente
                                    </Link>
                                )}
                            </div>
                        )}
                    </section>
                ) : (
                    <section className="rounded-xl border p-5">
                        <h2 className="text-lg font-semibold">
                            Seleccioná un taller
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Desde el padrón podés editar el taller y gestionar
                            sus inscripciones.
                        </p>
                    </section>
                )}
            </div>
        </main>
    );
}
