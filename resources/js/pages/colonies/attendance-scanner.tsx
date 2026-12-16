import { Head, useHttp } from '@inertiajs/react';
import { ScanLine } from 'lucide-react';
import { useRef, useState } from 'react';
import AttendanceCamera from '@/components/colonies/attendance-camera';
import { Field } from '@/components/colonies/registration-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { lookup, store } from '@/routes/admin/colonies/scanner';

type Participant = { name: string; location: string; present: boolean };
type Status = { text: string; error: boolean };

export default function ColonyAttendanceScanner({
    date,
    available,
}: {
    date: string;
    available: boolean;
}) {
    const [camera, setCamera] = useState(false);
    const [manualCode, setManualCode] = useState('');
    const [selected, setSelected] = useState<{
        code: string;
        participant: Participant;
    } | null>(null);
    const [status, setStatus] = useState<Status | null>(null);
    const lookupActive = useRef(false);
    const lookupRequest = useHttp<{ qr: string }, Participant>({ qr: '' });
    const attendance = useHttp<{ qr: string }, { message: string }>({ qr: '' });
    const displayDate = new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'long',
        timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));

    function showError(message: string) {
        setStatus({ text: message, error: true });
    }

    function findParticipant(rawCode: string): boolean {
        const code = rawCode.trim();

        if (!code || lookupActive.current || selected) {
            return false;
        }

        lookupActive.current = true;
        setStatus(null);
        lookupRequest.transform(() => ({ qr: code }));
        void lookupRequest
            .post(lookup.url(), {
                onSuccess: (participant) => {
                    setSelected({ code, participant });
                    setManualCode('');
                },
                onError: (errors) =>
                    showError(errors.qr ?? 'No pudimos leer la credencial.'),
                onHttpException: () =>
                    showError(
                        'No pudimos consultar la credencial. Revisá tu sesión y volvé a intentar.',
                    ),
                onNetworkError: () =>
                    showError('Se cortó la conexión. Volvé a intentar.'),
                onFinish: () => {
                    lookupActive.current = false;
                },
            })
            .catch(() => undefined);

        return true;
    }

    function confirmAttendance() {
        if (!selected || attendance.processing) {
            return;
        }

        const { code, participant } = selected;
        setStatus(null);
        attendance.transform(() => ({ qr: code }));
        void attendance
            .post(store.url(), {
                onSuccess: ({ message }) => {
                    setSelected(null);
                    setStatus({
                        text: `${participant.name} · ${message}`,
                        error: false,
                    });
                },
                onError: (errors) =>
                    showError(
                        errors.qr ?? 'No pudimos registrar la asistencia.',
                    ),
                onHttpException: () =>
                    showError(
                        'No pudimos registrar la asistencia. Revisá tu sesión y volvé a intentar.',
                    ),
                onNetworkError: () =>
                    showError('Se cortó la conexión. Volvé a intentar.'),
            })
            .catch(() => undefined);
    }

    return (
        <section className="grid max-w-2xl gap-5 p-4 sm:p-6">
            <Head title="Escáner de Colonias" />
            <header className="grid gap-1">
                <h1 className="text-2xl font-bold">Escáner de asistencia</h1>
                <p className="text-sm text-muted-foreground">
                    Colonias de Verano ·{' '}
                    <time dateTime={date}>{displayDate}</time>
                </p>
            </header>
            {available ? (
                <>
                    <div className="grid gap-4 rounded-xl border bg-card p-4">
                        <Button
                            type="button"
                            className="min-h-11 w-fit"
                            onClick={() => setCamera(!camera)}
                        >
                            <ScanLine aria-hidden="true" />
                            {camera ? 'Cerrar cámara' : 'Escanear credencial'}
                        </Button>
                        {camera && (
                            <AttendanceCamera
                                onRead={findParticipant}
                                paused={
                                    lookupRequest.processing ||
                                    selected !== null
                                }
                                unavailableMessage="No se pudo abrir la cámara. Podés pegar el código QR de la credencial."
                            />
                        )}
                        {!selected && (
                            <form
                                className="flex flex-wrap items-end gap-2"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    findParticipant(manualCode);
                                }}
                            >
                                <div className="min-w-40 flex-1">
                                    <Field label="Código QR de la credencial">
                                        <Input
                                            value={manualCode}
                                            onChange={(event) =>
                                                setManualCode(
                                                    event.target.value,
                                                )
                                            }
                                            autoComplete="off"
                                            maxLength={80}
                                            className="min-h-11"
                                            required
                                        />
                                    </Field>
                                </div>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    className="min-h-11"
                                    disabled={lookupRequest.processing}
                                >
                                    Buscar credencial
                                </Button>
                            </form>
                        )}
                    </div>
                    {selected && (
                        <div className="grid gap-2 rounded-xl border bg-card p-4">
                            <h2 className="text-lg font-bold">
                                {selected.participant.name}
                            </h2>
                            <p className="text-sm">
                                {selected.participant.location}
                            </p>
                            <p className="text-sm font-semibold">
                                {selected.participant.present
                                    ? 'Ya registró asistencia hoy'
                                    : 'Asistencia pendiente'}
                            </p>
                            <div className="mt-1 flex flex-wrap gap-2">
                                {!selected.participant.present && (
                                    <Button
                                        type="button"
                                        className="min-h-11"
                                        disabled={attendance.processing}
                                        onClick={confirmAttendance}
                                    >
                                        Confirmar asistencia
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-11"
                                    disabled={attendance.processing}
                                    onClick={() => {
                                        setSelected(null);
                                        setStatus(null);
                                    }}
                                >
                                    Siguiente credencial
                                </Button>
                            </div>
                        </div>
                    )}
                    {status && (
                        <p
                            role={status.error ? 'alert' : 'status'}
                            className={
                                status.error
                                    ? 'rounded-lg border border-red-300 bg-red-50 p-3 font-semibold text-red-950'
                                    : 'rounded-lg border border-emerald-300 bg-emerald-50 p-3 font-semibold text-emerald-950'
                            }
                        >
                            {status.text}
                        </p>
                    )}
                </>
            ) : (
                <p className="rounded-xl border bg-card p-4">
                    El escáner se habilita durante las fechas de la temporada.
                </p>
            )}
        </section>
    );
}
