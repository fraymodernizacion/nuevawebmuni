import { Head, Link, router, useHttp, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart3,
    Download,
    LayoutGrid,
    Mail,
    Pencil,
    Plus,
    QrCode,
    ScanLine,
    UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import AttendanceCamera from '@/components/colonies/attendance-camera';
import { ProcedureAnswers } from '@/components/procedure-fields';
import type { ProcedureSubmission } from '@/components/procedure-fields';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { WorkshopCover } from '@/components/workshops/cover';
import { credentialImage } from '@/components/workshops/credential';
import type { Credential } from '@/components/workshops/credential';
import { index as mailSettings } from '@/routes/admin/mail';
import {
    attendance as mark,
    cancel,
    credential,
    index,
    participant,
    visibility,
} from '@/routes/admin/workshops';
import AdminEnrollment from './admin-enrollment';
import {
    SeasonSummary,
    Status,
    WorkshopDirectory,
    WorkshopStatistics,
} from './admin-overview';
import type { SeasonStatistics, WorkshopSeasonData } from './admin-overview';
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
type WorkshopPass = Pick<Credential, 'name' | 'qr'>;
type CredentialPreview = {
    id: number;
    name: string;
    qr?: string;
    image?: Awaited<ReturnType<typeof credentialImage>>;
    error?: string;
};

type Props = {
    workshops: Workshop[];
    statistics: SeasonStatistics;
    seasonData: Record<number, WorkshopSeasonData>;
    selected: number | null;
    season: number;
    activeSeason: number;
    seasons: number[];
    today: string;
    attendance: string | null;
    enrolled: string | null;
    records: null | {
        data: {
            id: number;
            cancelled: boolean;
            administrative: boolean;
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
    statistics,
    seasonData,
    selected,
    season,
    activeSeason,
    seasons,
    records,
    today,
    attendance,
    enrolled,
}: Props) {
    const current = workshops.find((w) => w.id === selected);
    const archived = season !== activeSeason;
    const [visibilityBusy, setVisibilityBusy] = useState(false);
    const workshopUrl = (id: number | null, year = season) =>
        index(id ?? undefined, {
            query: year === activeSeason ? {} : { season: year },
        });
    const [scan, setScan] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const credentialRequest = useHttp<Record<string, never>, WorkshopPass>({});
    const [preview, setPreview] = useState<CredentialPreview | null>(null);

    async function showCredential(id: number, name: string) {
        setPreview({ id, name });
        const updatePreview = (data: Partial<CredentialPreview>) => {
            setPreview((currentPreview) =>
                currentPreview?.id === id
                    ? { ...currentPreview, ...data }
                    : currentPreview,
            );
        };

        try {
            const pass = await credentialRequest.post(credential.url(id));

            if (!pass) {
                return;
            }

            updatePreview(pass);

            try {
                updatePreview({ image: await credentialImage(pass) });
            } catch {
                updatePreview({
                    error: 'Podés mostrar el QR. Para guardar la credencial, intentá de nuevo.',
                });
            }
        } catch {
            updatePreview({
                error: 'No se pudo abrir la credencial. Volvé a intentar.',
            });
        }
    }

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

    const query = new URLSearchParams(usePage().url.split('?')[1]);
    const view = query.get('vista');
    const creating =
        !current && (view === 'nuevo' || query.get('nuevo') === '1');
    const editing = view === 'editar' && current && !archived;
    const enrolling = view === 'inscribir' && current && !archived;
    const createUrl = index(undefined, { query: { vista: 'nuevo' } });

    if (creating || editing || enrolling) {
        const title = enrolling
            ? 'Nueva inscripción'
            : editing
              ? 'Editar taller'
              : 'Nuevo taller';

        return (
            <main className="mx-auto grid w-full max-w-6xl min-w-0 gap-4 p-4 sm:gap-5 sm:p-7">
                <Head title={title + ' · Talleres Municipales'} />
                <Link
                    href={workshopUrl(current?.id ?? null)}
                    className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-primary"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    {current ? 'Volver al padrón' : 'Volver a Talleres'}
                </Link>
                <header className="grid gap-1 rounded-2xl border bg-card p-4 sm:p-6">
                    <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
                    <p className="text-sm text-muted-foreground">
                        {current
                            ? current.name + ' · Temporada ' + activeSeason
                            : 'Configurá los datos, la publicación y las inscripciones del taller.'}
                    </p>
                </header>
                {enrolling ? (
                    <AdminEnrollment
                        key={current.id}
                        workshop={current}
                        today={today}
                    />
                ) : (
                    <WorkshopEditor
                        key={editing ? current.id : 'new'}
                        workshop={editing ? current : undefined}
                    />
                )}
            </main>
        );
    }

    if (!current || !records) {
        const statsView = view === 'estadisticas';
        const overviewQuery = archived ? { season } : {};
        const overview = {
            workshops: archived
                ? workshops.filter(
                      (workshop) =>
                          seasonData[workshop.id].enrolled +
                              seasonData[workshop.id].cancelled >
                          0,
                  )
                : workshops,
            seasonData,
            archived,
            workshopHref: (id: number) => workshopUrl(id).url,
        };

        return (
            <main className="mx-auto grid w-full max-w-7xl min-w-0 gap-4 p-4 sm:gap-5 sm:p-7">
                <Head title="Gestión de Talleres Municipales" />
                <header className="grid gap-4 sm:flex sm:flex-wrap sm:items-end sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold sm:text-3xl">
                            Talleres Municipales
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Temporada {season} ·{' '}
                            {archived ? 'Historial' : 'Vigente'}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-end gap-2">
                        <label className="grid min-w-32 flex-1 gap-1 text-xs font-medium text-muted-foreground sm:flex-none">
                            Temporada
                            <select
                                className="h-11 rounded-md border bg-background px-3 text-sm text-foreground"
                                aria-label="Temporada"
                                value={season}
                                onChange={(event) =>
                                    router.get(
                                        index.url(undefined, {
                                            query: {
                                                season: Number(
                                                    event.target.value,
                                                ),
                                                ...(statsView
                                                    ? { vista: 'estadisticas' }
                                                    : {}),
                                            },
                                        }),
                                    )
                                }
                            >
                                {seasons.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <Button asChild className="min-h-11">
                            <Link href={createUrl}>
                                <Plus aria-hidden="true" /> Nuevo taller
                            </Link>
                        </Button>
                    </div>
                </header>
                <SeasonSummary stats={statistics} />
                <nav
                    aria-label="Gestión de talleres"
                    className="flex flex-wrap items-center gap-1 border-b pb-2"
                >
                    <Button
                        variant={statsView ? 'ghost' : 'secondary'}
                        asChild
                        className="min-h-11"
                    >
                        <Link
                            href={index(undefined, { query: overviewQuery })}
                            aria-current={statsView ? undefined : 'page'}
                        >
                            <LayoutGrid aria-hidden="true" /> Talleres
                        </Link>
                    </Button>
                    <Button
                        variant={statsView ? 'secondary' : 'ghost'}
                        asChild
                        className="min-h-11"
                    >
                        <Link
                            href={index(undefined, {
                                query: {
                                    ...overviewQuery,
                                    vista: 'estadisticas',
                                },
                            })}
                            aria-current={statsView ? 'page' : undefined}
                        >
                            <BarChart3 aria-hidden="true" /> Estadísticas
                        </Link>
                    </Button>
                    <Button
                        variant="ghost"
                        asChild
                        className="min-h-11 sm:ml-auto"
                    >
                        <Link href={mailSettings('talleres')}>
                            <Mail aria-hidden="true" /> Correos automáticos
                        </Link>
                    </Button>
                </nav>
                {statsView ? (
                    <WorkshopStatistics {...overview} stats={statistics} />
                ) : (
                    <>
                        <ParticipantSearch />
                        <WorkshopDirectory {...overview} />
                    </>
                )}
            </main>
        );
    }

    const counts = seasonData[current.id];

    return (
        <main className="mx-auto grid w-full max-w-6xl min-w-0 gap-4 p-4 sm:gap-5 sm:p-7">
            <Head title={current.name + ' · Talleres Municipales'} />
            {preview && (
                <Dialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            credentialRequest.cancel();
                            setPreview(null);
                        }
                    }}
                >
                    <DialogContent
                        closeLabel="Cerrar"
                        className="max-h-[95dvh] overflow-y-auto"
                    >
                        <DialogTitle>Credencial de Talleres</DialogTitle>
                        <DialogDescription>{preview.name}</DialogDescription>
                        {!preview.qr && !preview.error && (
                            <p
                                role="status"
                                className="py-3 text-sm text-muted-foreground"
                            >
                                Cargando credencial…
                            </p>
                        )}
                        {preview.qr && (
                            <img
                                alt={'Credencial con QR de ' + preview.name}
                                className="mx-auto max-h-[55dvh] max-w-full object-contain"
                                src={preview.image?.src ?? preview.qr}
                            />
                        )}
                        {preview.image && (
                            <Button className="min-h-11" asChild>
                                <a
                                    download={preview.image.filename}
                                    href={preview.image.src}
                                >
                                    <Download aria-hidden="true" /> Descargar
                                    PNG
                                </a>
                            </Button>
                        )}
                        {preview.error && (
                            <>
                                <p
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {preview.error}
                                </p>
                                <Button
                                    variant="outline"
                                    className="min-h-11"
                                    onClick={() =>
                                        void showCredential(
                                            preview.id,
                                            preview.name,
                                        )
                                    }
                                >
                                    Reintentar
                                </Button>
                            </>
                        )}
                    </DialogContent>
                </Dialog>
            )}

            <Link
                href={workshopUrl(null)}
                className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-primary"
            >
                <ArrowLeft aria-hidden="true" className="size-4" /> Volver a
                Talleres
            </Link>
            <header className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-6">
                <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                    <WorkshopCover workshop={current} compact />
                    <div className="grid min-w-0 gap-1 wrap-anywhere">
                        <p className="text-sm text-muted-foreground">
                            {archived
                                ? 'Padrón histórico'
                                : 'Temporada vigente'}{' '}
                            · {season}
                        </p>
                        <h1 className="text-2xl font-bold sm:text-3xl">
                            {current.name}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {current.venue} · {current.schedule}
                        </p>
                        {!archived && <Status workshop={current} />}
                    </div>
                </div>
                {!archived && (
                    <div className="grid gap-2 border-t pt-3 sm:flex sm:flex-wrap sm:items-center">
                        <Button asChild className="min-h-11">
                            <Link
                                href={index(current.id, {
                                    query: { vista: 'inscribir' },
                                })}
                            >
                                <UserPlus aria-hidden="true" /> Inscribir desde
                                el panel
                            </Link>
                        </Button>
                        <Button variant="outline" asChild className="min-h-11">
                            <Link
                                href={index(current.id, {
                                    query: { vista: 'editar' },
                                })}
                            >
                                <Pencil aria-hidden="true" /> Editar taller
                            </Link>
                        </Button>
                        <Button
                            type="button"
                            role="switch"
                            aria-label={'Visibilidad de ' + current.name}
                            aria-checked={!!current.visible}
                            variant="outline"
                            className="min-h-11 sm:ml-auto"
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
                        >
                            {current.visible
                                ? 'Visible en el catálogo'
                                : 'Oculto del catálogo'}
                        </Button>
                    </div>
                )}
            </header>
            <dl className="grid grid-cols-3 gap-2">
                <div className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
                    <dt className="text-xs text-muted-foreground sm:text-sm">
                        Inscripciones
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">
                        {counts.enrolled}
                        {!archived && current.capacity !== null
                            ? ' / ' + current.capacity
                            : ''}
                    </dd>
                </div>
                <div className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
                    <dt className="text-xs text-muted-foreground sm:text-sm">
                        Asistencias
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">
                        {counts.attendance}
                    </dd>
                </div>
                <div className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
                    <dt className="text-xs text-muted-foreground sm:text-sm">
                        Bajas
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">
                        {counts.cancelled}
                    </dd>
                </div>
            </dl>
            <section key={current.id} className="grid min-w-0 gap-3">
                {enrolled && (
                    <p
                        role="status"
                        className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm font-medium"
                    >
                        Inscripción registrada para {enrolled}.
                    </p>
                )}
                {!archived && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-2">
                        <h3 className="font-semibold">
                            Asistencia · {today.split('-').reverse().join('/')}
                        </h3>
                        <Button
                            variant="outline"
                            onClick={() => setScan(!scan)}
                        >
                            <ScanLine aria-hidden="true" />{' '}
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
                            onRead={(reference) => present({ reference })}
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
                    attendance && <p role="status">Presente · {attendance}</p>
                )}
                <h2 className="text-lg font-semibold">
                    Padrón de inscripciones
                </h2>
                {!records.data.length && (
                    <p className="rounded-xl border p-4">
                        No hay inscripciones registradas en esta temporada.
                    </p>
                )}
                {records.data.map(
                    ({ id, data: d, dates, cancelled, administrative }) => (
                        <article
                            key={id}
                            className="grid gap-3 rounded-xl border p-4 wrap-anywhere"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="font-bold">{d.name}</h3>
                                    {administrative && (
                                        <p className="text-sm text-muted-foreground">
                                            Alta desde el panel
                                        </p>
                                    )}
                                    {cancelled && (
                                        <p className="text-sm text-muted-foreground">
                                            Baja registrada
                                        </p>
                                    )}
                                    <p className="text-sm text-muted-foreground">
                                        DNI {d.dni}
                                        {d.phone && ' · Tel. ' + d.phone}
                                    </p>
                                </div>
                                {!archived && !cancelled && (
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            variant="outline"
                                            className="min-h-11"
                                            onClick={() =>
                                                void showCredential(id, d.name)
                                            }
                                        >
                                            <QrCode aria-hidden="true" /> Ver
                                            credencial
                                        </Button>
                                        <Button
                                            disabled={
                                                busy || dates.includes(today)
                                            }
                                            onClick={() => present({ id })}
                                        >
                                            {dates.includes(today)
                                                ? 'Presente'
                                                : 'Marcar presente'}
                                        </Button>
                                    </div>
                                )}
                            </div>
                            <details>
                                <summary className="cursor-pointer text-sm font-semibold">
                                    Ficha y asistencias ({dates.length})
                                </summary>
                                <div className="mt-3 grid gap-2 text-sm">
                                    <p>
                                        Nacimiento · {d.birth} ·{' '}
                                        {[d.address, d.email]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                    <p>
                                        Responsable ·{' '}
                                        {d.responsible?.name ?? 'Sin informar'}{' '}
                                        {d.responsible?.dni &&
                                            '· DNI ' + d.responsible.dni}{' '}
                                        {d.relationship}
                                    </p>
                                    <p>
                                        Emergencia ·{' '}
                                        {[
                                            d.emergency,
                                            d.emergency_relationship,
                                            d.emergency_phone,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ') || 'Sin informar'}
                                    </p>
                                    <p>Salud · {d.medical || 'Sin informar'}</p>
                                    <p>
                                        Grupo sanguíneo ·{' '}
                                        {d.blood_type || 'Sin informar'} · Obra
                                        social · {d.insurance || 'Sin informar'}
                                    </p>
                                    <p>
                                        Uso de imagen ·{' '}
                                        {d.image_consent == null
                                            ? 'Sin registrar'
                                            : Number(d.image_consent)
                                              ? 'Autorizado'
                                              : 'No autorizado'}
                                    </p>
                                    <ProcedureAnswers
                                        submission={d.submission}
                                    />
                                    <p>
                                        Asistencias ·{' '}
                                        {dates.join(' · ') || 'Sin registros'}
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
                            <Link href={records.prev_page_url}>Anterior</Link>
                        )}
                        <span>
                            {records.current_page} de {records.last_page}
                        </span>
                        {records.next_page_url && (
                            <Link href={records.next_page_url}>Siguiente</Link>
                        )}
                    </div>
                )}
            </section>
        </main>
    );
}
