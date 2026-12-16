import { Form, Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import AttendanceCamera from '@/components/colonies/attendance-camera';
import { ProcedureAnswers } from '@/components/procedure-fields';
import type { ProcedureSubmission } from '@/components/procedure-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WorkshopCover, CoverEditor } from '@/components/workshops/cover';
import {
    attendance as mark,
    cancel,
    index,
    store,
    update,
} from '@/routes/admin/workshops';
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
    today: string;
    attendance: string | null;
    records: null | {
        data: { id: number; data: RecordData; dates: string[] }[];
        prev_page_url: string | null;
        next_page_url: string | null;
        current_page: number;
        last_page: number;
    };
};

function Editor({ workshop: w }: { workshop?: Workshop }) {
    return (
        <Form
            {...(w ? update.form(w.id) : store.form())}
            className="grid gap-4 py-4 sm:grid-cols-2"
        >
            {({ errors, processing, recentlySuccessful }) => (
                <>
                    <CoverEditor key={w?.cover_hash ?? 'empty'} workshop={w} />
                    <label>
                        Nombre del taller
                        <Input required name="name" defaultValue={w?.name} />
                    </label>
                    <label>
                        Sede y dirección
                        <Input required name="venue" defaultValue={w?.venue} />
                    </label>
                    <label>
                        Días y horarios
                        <Input
                            required
                            name="schedule"
                            defaultValue={w?.schedule}
                        />
                    </label>
                    <label>
                        Docente
                        <Input
                            name="instructor"
                            defaultValue={w?.instructor ?? ''}
                        />
                    </label>
                    <label className="sm:col-span-2">
                        Descripción
                        <textarea
                            className="block w-full rounded-md border bg-background p-2"
                            name="description"
                            defaultValue={w?.description ?? ''}
                        />
                    </label>
                    <label>
                        Edad mínima
                        <Input
                            type="number"
                            name="min_age"
                            min={0}
                            max={120}
                            required
                            defaultValue={w?.min_age ?? 0}
                        />
                    </label>
                    <label>
                        Edad máxima (opcional)
                        <Input
                            type="number"
                            name="max_age"
                            min={0}
                            max={120}
                            defaultValue={w?.max_age ?? ''}
                        />
                    </label>
                    <label>
                        Cupo (vacío para ilimitado)
                        <Input
                            name="capacity"
                            type="number"
                            min={1}
                            defaultValue={w?.capacity ?? ''}
                        />
                    </label>
                    <label>
                        Inscripción
                        <select
                            name="open"
                            className="block h-9 w-full rounded-md border bg-background px-3"
                            defaultValue={w?.open ? '1' : '0'}
                        >
                            <option value="0">Cerrada</option>
                            <option value="1">Abierta</option>
                        </select>
                    </label>
                    <label>
                        Disponibilidad
                        <select
                            className="block h-9 w-full rounded-md border bg-background px-3"
                            name="forced_full"
                            defaultValue={w?.forced_full ? '1' : '0'}
                        >
                            <option value="0">Según el cupo</option>
                            <option value="1">Marcar como completo</option>
                        </select>
                    </label>
                    {w &&
                        w.capacity !== null &&
                        w.registrations_count > w.capacity && (
                            <p className="text-amber-700">
                                Hay más inscriptos que plazas. Podés conservar
                                el cupo actual o ampliarlo.
                            </p>
                        )}
                    <p className="text-sm text-muted-foreground sm:col-span-2">
                        El taller será visible en el catálogo aunque esté
                        cerrado. Para una nueva edición creá otro taller.
                    </p>
                    {Object.entries(errors).map(([k, error]) => (
                        <p key={k} role="alert" className="text-destructive">
                            {error}
                        </p>
                    ))}
                    <Button disabled={processing}>
                        {w ? 'Guardar cambios' : 'Crear taller'}
                    </Button>
                    {recentlySuccessful && (
                        <p role="status">Cambios guardados</p>
                    )}
                </>
            )}
        </Form>
    );
}

export default function Admin({
    workshops,
    selected,
    records,
    today,
    attendance,
}: Props) {
    const current = workshops.find((w) => w.id === selected);
    const [filter, setFilter] = useState('');
    const [scan, setScan] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    function present(data: { reference: string } | { id: number }) {
        if (busy || !current) {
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

    return (
        <main className="grid gap-6 p-4 sm:p-7">
            <Head title="Gestión de Talleres Municipales" />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold">Talleres Municipales</h1>
                <Button asChild>
                    <Link href={index()}>Nuevo taller</Link>
                </Button>
            </div>
            <div className="grid items-start gap-5 lg:grid-cols-[17rem_1fr]">
                <nav className="grid max-h-64 content-start gap-2 overflow-y-auto lg:max-h-[78vh]">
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
                                href={index(w.id)}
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
                                    {w.capacity ?? '∞'} inscriptos
                                </span>
                            </Link>
                        ))}
                </nav>
                {current && records ? (
                    <section key={current.id} className="grid min-w-0 gap-4">
                        <h2 className="text-xl font-bold">
                            {current.name} · {current.registrations_count}{' '}
                            inscriptos
                        </h2>
                        <details className="rounded-xl border p-4">
                            <summary className="cursor-pointer font-semibold">
                                Editar taller y cupos
                            </summary>
                            <Editor workshop={current} />
                        </details>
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
                        {scan && (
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
                            <p>Aún no hay inscripciones activas.</p>
                        )}
                        {records.data.map(({ id, data: d, dates }) => (
                            <article
                                key={id}
                                className="grid gap-3 rounded-xl border p-4 wrap-anywhere"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="font-bold">{d.name}</h3>
                                        <p>
                                            DNI {d.dni} · Tel. {d.phone}
                                        </p>
                                    </div>
                                    <Button
                                        disabled={busy || dates.includes(today)}
                                        onClick={() => present({ id })}
                                    >
                                        {dates.includes(today)
                                            ? 'Presente'
                                            : 'Marcar presente'}
                                    </Button>
                                </div>
                                <details>
                                    <summary className="cursor-pointer text-sm font-semibold">
                                        Ficha y asistencias ({dates.length})
                                    </summary>
                                    <div className="mt-3 grid gap-2 text-sm">
                                        <p>
                                            Nacimiento · {d.birth} · {d.address}{' '}
                                            · {d.email}
                                        </p>
                                        <p>
                                            Responsable · {d.responsible.name} ·
                                            DNI {d.responsible.dni}{' '}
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
                                            {d.blood_type || 'Sin informar'} ·
                                            Obra social ·{' '}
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
                                    </div>
                                </details>
                            </article>
                        ))}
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
                        <h2 className="text-xl font-bold">Nuevo taller</h2>
                        <Editor />
                    </section>
                )}
            </div>
        </main>
    );
}
