import { Head, useHttp } from '@inertiajs/react';
import { Check, CircleAlert, ScanLine, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import AttendanceCamera from '@/components/colonies/attendance-camera';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Participant = {
    id: number;
    name: string;
    present: boolean;
    location?: string;
    days?: string | null;
    scheduled?: boolean;
    otherVenue?: boolean;
};

type Match = { id: number; name: string; detail: string };
type Registration = { qr: string } | { id: number };
type Payload = {
    qr?: string;
    id?: number;
    name?: string;
    venue?: string;
    expectedDate?: string;
};
type Status = { text: string; error: boolean };

const actionClass =
    'min-h-14 px-4 py-3 text-lg leading-tight whitespace-normal';

export default function AttendanceStation({
    title,
    date,
    lookupUrl,
    searchUrl,
    storeUrl,
    venue,
    context,
    navigation,
}: {
    title: string;
    date: string;
    lookupUrl?: string;
    searchUrl?: string;
    storeUrl?: string;
    venue?: string;
    context?: (locked: boolean) => ReactNode;
    navigation?: ReactNode;
}) {
    const [mode, setMode] = useState<'qr' | 'manual' | null>(null);
    const [term, setTerm] = useState('');
    const [matches, setMatches] = useState<{
        matches: Match[];
        more: boolean;
    } | null>(null);
    const [participant, setParticipant] = useState<Participant | null>(null);
    const [cameraVersion, setCameraVersion] = useState(0);
    const [status, setStatus] = useState<Status | null>(null);
    const active = useRef(false);
    const lookup = useHttp<Payload, Participant>({});
    const search = useHttp<Payload, { matches: Match[]; more: boolean }>({});
    const store = useHttp<Payload, { message: string }>({});
    const busy = lookup.processing || search.processing || store.processing;
    const displayDate = new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'full',
        timeZone: 'UTC',
    }).format(new Date(date + 'T00:00:00Z'));

    const failed = (text: string) => setStatus({ text, error: true });
    const requestOptions = {
        onError: (errors: Record<string, string>) =>
            failed(
                Object.values(errors)[0] ??
                    'No pudimos completar la solicitud.',
            ),
        onHttpException: (response: { status: number }) => {
            if ([401, 403, 419].includes(response.status)) {
                failed(
                    'Revisá tu sesión y tus permisos. Volvé a ingresar si la sesión venció.',
                );
            } else if (response.status === 429) {
                failed(
                    'Hubo muchas consultas. Esperá un momento y volvé a intentar.',
                );
            } else {
                failed('No pudimos completar la solicitud. Volvé a intentar.');
            }
        },
        onNetworkError: () =>
            failed(
                'Se cortó la conexión. Volvé a intentar cuando tengas señal.',
            ),
        onFinish: () => {
            active.current = false;
        },
    };

    function find(registration: Registration): boolean {
        if (!lookupUrl || active.current || participant) {
            return false;
        }

        active.current = true;
        setStatus(null);
        lookup.transform(() => ({
            ...registration,
            venue,
            expectedDate: date,
        }));
        void lookup
            .post(lookupUrl, {
                ...requestOptions,
                onSuccess: setParticipant,
            })
            .catch(() => undefined);

        return true;
    }

    function findByNameOrDni() {
        const value = term.trim();

        if (!searchUrl || !value || active.current) {
            return;
        }

        setMatches(null);

        if (/^[\d.\s-]+$/.test(value)) {
            find({ qr: value });

            return;
        }

        active.current = true;
        setStatus(null);
        search.transform(() => ({ name: value, venue }));
        void search
            .post(searchUrl, { ...requestOptions, onSuccess: setMatches })
            .catch(() => undefined);
    }

    function next() {
        setParticipant(null);
        setMatches(null);
        setTerm('');
        setStatus(null);
    }

    function confirm() {
        if (!storeUrl || !participant || active.current) {
            return;
        }

        active.current = true;
        setStatus(null);
        store.transform(() => ({
            id: participant.id,
            venue,
            expectedDate: date,
        }));
        void store
            .post(storeUrl, {
                ...requestOptions,
                onSuccess: ({ message }) => {
                    next();
                    setStatus({
                        text: participant.name + ' · ' + message,
                        error: false,
                    });
                },
            })
            .catch(() => undefined);
    }

    const exception =
        participant?.otherVenue || participant?.scheduled === false;

    return (
        <main className="mx-auto grid w-full max-w-xl min-w-0 gap-4 p-4 sm:gap-5 sm:p-6">
            <Head title={'Asistencia de ' + title} />
            <header className="grid gap-1">
                <h1 className="text-3xl leading-tight font-bold sm:text-4xl">
                    Tomar asistencia
                </h1>
                <p className="text-xl font-semibold">{title}</p>
                <time
                    dateTime={date}
                    className="text-lg text-muted-foreground capitalize"
                >
                    {displayDate}
                </time>
            </header>

            {context?.(busy || !!participant)}

            {lookupUrl && (
                <>
                    <div
                        className="grid grid-cols-2 gap-2"
                        aria-label="Forma de buscar"
                    >
                        <Button
                            type="button"
                            aria-pressed={mode === 'qr'}
                            variant={mode === 'manual' ? 'outline' : 'default'}
                            className={actionClass}
                            disabled={busy || !!participant}
                            onClick={() => {
                                next();
                                setMode(mode === 'qr' ? null : 'qr');
                            }}
                        >
                            <ScanLine aria-hidden="true" />{' '}
                            {mode === 'qr' ? 'Cerrar cámara' : 'Escanear QR'}
                        </Button>
                        <Button
                            type="button"
                            aria-pressed={mode === 'manual'}
                            variant={mode === 'manual' ? 'default' : 'outline'}
                            className={actionClass}
                            disabled={busy || !!participant}
                            onClick={() => {
                                next();
                                setMode('manual');
                            }}
                        >
                            <Search aria-hidden="true" /> Buscar
                        </Button>
                    </div>

                    {status && (
                        <div
                            role={status.error ? 'alert' : 'status'}
                            className={
                                status.error
                                    ? 'flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-lg font-semibold text-destructive'
                                    : 'flex items-start gap-2 rounded-xl border border-emerald-600/30 bg-emerald-600/10 p-4 text-lg font-semibold text-emerald-800 dark:text-emerald-300'
                            }
                        >
                            {status.error ? (
                                <CircleAlert
                                    aria-hidden="true"
                                    className="mt-0.5 shrink-0"
                                />
                            ) : (
                                <Check
                                    aria-hidden="true"
                                    className="mt-0.5 shrink-0"
                                />
                            )}
                            {status.text}
                        </div>
                    )}

                    {busy && !participant && (
                        <p
                            role="status"
                            className="text-lg text-muted-foreground"
                        >
                            Buscando participante…
                        </p>
                    )}

                    {mode === 'qr' && (
                        <div hidden={!!participant} className="space-y-3">
                            <AttendanceCamera
                                key={cameraVersion}
                                onRead={(qr) => find({ qr })}
                                paused={
                                    busy ||
                                    !!participant ||
                                    status?.error === true
                                }
                                unavailableMessage="No se pudo abrir la cámara. Tocá Buscar para usar nombre o DNI."
                                largeText
                            />
                            {status?.error && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className={'w-full ' + actionClass}
                                    onClick={() => {
                                        setCameraVersion(
                                            (version) => version + 1,
                                        );
                                        next();
                                    }}
                                >
                                    Volver a escanear
                                </Button>
                            )}
                        </div>
                    )}

                    {mode === 'manual' && !participant && (
                        <div className="grid gap-3">
                            <form
                                className="grid gap-2"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    findByNameOrDni();
                                }}
                            >
                                <label
                                    htmlFor="attendance-search"
                                    className="text-lg font-semibold"
                                >
                                    Nombre, apellido o DNI
                                </label>
                                <Input
                                    id="attendance-search"
                                    value={term}
                                    onChange={(event) => {
                                        setTerm(event.target.value);
                                        setMatches(null);
                                        setStatus(null);
                                    }}
                                    autoComplete="off"
                                    enterKeyHint="search"
                                    maxLength={80}
                                    className="min-h-14 text-lg md:text-lg"
                                    required
                                    disabled={busy}
                                />
                                <Button
                                    type="submit"
                                    className={actionClass}
                                    disabled={busy || term.trim().length < 2}
                                >
                                    Buscar participante
                                </Button>
                            </form>
                            {matches && (
                                <div className="grid gap-2">
                                    <p
                                        role="status"
                                        className="text-lg text-muted-foreground"
                                    >
                                        {!matches.matches.length
                                            ? 'No encontramos inscripciones. Revisá el nombre o probá con el DNI.'
                                            : matches.more
                                              ? 'Hay más resultados. Agregá el apellido o buscá por DNI.'
                                              : 'Elegí el participante.'}
                                    </p>
                                    <ul className="grid gap-2">
                                        {matches.matches.map((match) => (
                                            <li key={match.id}>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className={
                                                        'h-auto w-full flex-col items-start text-left ' +
                                                        actionClass
                                                    }
                                                    disabled={busy}
                                                    onClick={() =>
                                                        find({ id: match.id })
                                                    }
                                                >
                                                    <span>{match.name}</span>
                                                    {match.detail && (
                                                        <span className="text-lg font-normal text-muted-foreground">
                                                            {match.detail}
                                                        </span>
                                                    )}
                                                </Button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}

                    {participant && (
                        <section
                            aria-label="Participante encontrado"
                            className="grid gap-3 rounded-xl border bg-card p-4"
                        >
                            <div aria-live="polite" className="grid gap-1">
                                <h2 className="text-2xl leading-tight font-bold">
                                    {participant.name}
                                </h2>
                                {participant.location && (
                                    <p className="text-lg text-muted-foreground">
                                        {participant.location}
                                        {participant.days
                                            ? ' · ' + participant.days
                                            : ''}
                                    </p>
                                )}
                            </div>
                            {participant.present ? (
                                <p className="rounded-lg bg-emerald-600/10 p-3 text-lg font-semibold text-emerald-800 dark:text-emerald-300">
                                    Ya está presente hoy.
                                </p>
                            ) : (
                                <>
                                    {exception && (
                                        <div className="grid gap-1 rounded-lg bg-amber-500/15 p-3 text-lg font-semibold text-amber-900 dark:text-amber-200">
                                            {participant.otherVenue && (
                                                <p>
                                                    Está asignado a otra sede.
                                                </p>
                                            )}
                                            {participant.scheduled ===
                                                false && (
                                                <p>
                                                    Hoy no le corresponde por
                                                    sus días asignados.
                                                </p>
                                            )}
                                        </div>
                                    )}
                                    <Button
                                        type="button"
                                        className={actionClass}
                                        disabled={busy}
                                        onClick={confirm}
                                    >
                                        <Check aria-hidden="true" />
                                        {store.processing
                                            ? 'Guardando…'
                                            : exception
                                              ? 'Registrar de todos modos'
                                              : 'Confirmar presente'}
                                    </Button>
                                </>
                            )}
                            <Button
                                type="button"
                                variant={
                                    participant.present ? 'default' : 'outline'
                                }
                                className={actionClass}
                                disabled={busy}
                                onClick={next}
                            >
                                {participant.present
                                    ? 'Siguiente participante'
                                    : 'Cancelar'}
                            </Button>
                        </section>
                    )}
                </>
            )}

            {navigation && (
                <nav className="grid gap-2 border-t pt-4 text-lg font-semibold">
                    {navigation}
                </nav>
            )}
        </main>
    );
}
