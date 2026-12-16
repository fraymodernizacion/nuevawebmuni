import { Form, Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarDays,
    Download,
    MapPin,
    Palette,
    Printer,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { CitizenHeader } from '@/components/citizen-navigation';

import type { ProcedureForm } from '@/components/procedure-fields';
import { TutorAccessPanel } from '@/components/tutor-access-panel';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { SiteFooter, Notices } from '@/components/website';
import { WorkshopCover } from '@/components/workshops/cover';
import { credentialImage } from '@/components/workshops/credential';
import type { Credential } from '@/components/workshops/credential';
import { logout, portal } from '@/routes/citizen';
import { index, localLogin } from '@/routes/workshops';
import {
    acceptsAge,
    matchesWorkshop,
    availabilityOrder,
    unavailable,
} from './catalog';
import Registration from './registration';
import type { Workshop, Profile, Selection } from './types';

type Identity = { dni: string; name: string };
type Props = {
    workshops: Workshop[];
    profiles: Profile[];
    selection: Selection | null;
    registered: number;
    identity: Identity | null;
    procedureForm: ProcedureForm;
    today: string;
    credentials: Credential[];
    published: boolean;
    localLogin: boolean;
    miCatamarcaLogin: boolean;
    signedIn: boolean;
};

const pendingKey = 'talleres.eleccion';

function pendingWorkshop() {
    try {
        const [id, expires] = (sessionStorage.getItem(pendingKey) ?? '').split(
            '/',
        );

        return Number(expires) > Date.now() ? Number(id) : null;
    } catch {
        return null;
    }
}

export default function PublicWorkshops(props: Props) {
    const { workshops, identity, credentials, published } = props;
    const [image, setImage] = useState<{ filename: string; src: string }>();
    const [failedDownload, setFailedDownload] = useState<string>();
    const [pending, setPending] = useState<number | null>(pendingWorkshop);
    useEffect(() => {
        if (identity) {
            try {
                sessionStorage.removeItem(pendingKey);
            } catch {
                /* Storage is optional. */
            }
        }
    }, [identity]);
    const preferred = workshops.find((w) => w.id === pending);
    const [selected, setSelected] = useState(Boolean(preferred));
    const [onlyAvailable, setOnlyAvailable] = useState(false);
    const [age, setAge] = useState('');
    const [search, setSearch] = useState('');
    const [venue, setVenue] = useState('');
    const filtered = workshops
        .filter(
            (w) =>
                (!venue || w.venue === venue) &&
                (!age || acceptsAge(w, Number(age))) &&
                (!published || !onlyAvailable || !unavailable(w)) &&
                matchesWorkshop(w, search),
        )
        .sort(availabilityOrder);
    function select(start: boolean, id: number | null = null) {
        setPending(id);
        setSelected(start);

        try {
            if (id && !identity) {
                sessionStorage.setItem(
                    pendingKey,
                    id + '/' + (Date.now() + 900000),
                );
            } else {
                sessionStorage.removeItem(pendingKey);
            }
        } catch {
            /* Storage may be unavailable in private browsing. */
        }

        window.scrollTo(0, 0);
    }

    return (
        <div className="school-portal min-h-screen bg-[#f5f8fb] text-pine [--color-gold:#b4e660] [--color-leaf:#165a94] [--color-paper:#f5f8fb] [--color-pine:var(--color-municipal-navy)] print:bg-white">
            {image && identity && (
                <Dialog open onOpenChange={() => setImage(undefined)}>
                    <DialogContent
                        closeLabel="Cerrar"
                        className="max-h-[95dvh] overflow-y-auto"
                    >
                        <DialogTitle>Credencial única de Talleres</DialogTitle>
                        <img
                            alt="Credencial con código QR"
                            className="mx-auto max-h-[55dvh] max-w-full object-contain"
                            src={image.src}
                        />
                        <a
                            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-leaf font-bold text-white"
                            download={image.filename}
                            href={image.src}
                        >
                            <Download size={18} />
                            Guardar imagen PNG
                        </a>
                        <DialogDescription>
                            En el celular también podés mantener presionada la
                            imagen para guardarla.
                        </DialogDescription>
                    </DialogContent>
                </Dialog>
            )}
            <Head title="Talleres Municipales" />
            <div className="print:hidden">
                <CitizenHeader />
                <Notices />
            </div>
            <main className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-4 sm:gap-6 sm:px-8 sm:py-7">
                <header className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                    <Link
                        href={portal()}
                        className="flex items-center gap-2 font-bold"
                    >
                        <ArrowLeft size={18} /> Portal de Trámites
                    </Link>
                    {identity && (
                        <Form
                            {...logout.form()}
                            onSuccess={() => router.clearHistory()}
                        >
                            <button className="button-outline">
                                Cerrar sesión
                            </button>
                        </Form>
                    )}
                </header>
                {selected && identity && published ? (
                    <Registration
                        preferred={preferred}
                        workshops={workshops}
                        profiles={props.profiles}
                        selection={props.selection}
                        identity={identity}
                        today={props.today}
                        form={props.procedureForm}
                        close={() => select(false)}
                    />
                ) : (
                    <>
                        <section
                            id="acceso"
                            className="relative isolate grid grid-cols-1 items-center overflow-hidden rounded-3xl bg-pine text-white md:grid-cols-[1.5fr_1fr] print:hidden"
                        >
                            <img
                                src="/assets/talleres/portada.jpg"
                                alt=""
                                className="absolute inset-0 -z-20 size-full object-cover object-center"
                                fetchPriority="high"
                            />
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 -z-10 bg-linear-to-r from-[#092e30]/95 via-[#092e30]/90 to-[#092e30]/65"
                            />
                            <div className="grid gap-2 px-5 pt-5 sm:gap-4 sm:p-8">
                                <p className="flex items-center gap-2 font-bold text-gold">
                                    <Palette /> Fray Mamerto Esquiú
                                </p>
                                <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
                                    Talleres Municipales
                                </h1>
                                <p>
                                    Inscribite o anotá a un menor a cargo.
                                    Revisá la ficha y elegí uno o más talleres.
                                </p>
                                <a
                                    href="#oferta"
                                    className="flex min-h-11 w-fit items-center font-bold text-gold underline underline-offset-4"
                                >
                                    Ver talleres y horarios ↓
                                </a>
                            </div>
                            <TutorAccessPanel
                                description={
                                    preferred && published
                                        ? 'Taller elegido · ' + preferred.name
                                        : undefined
                                }
                                procedure="talleres"
                                returnUrl={index.url()}
                                signedIn={props.signedIn}
                                miCatamarcaLogin={props.miCatamarcaLogin}
                                localLogin={
                                    props.localLogin
                                        ? localLogin.form()
                                        : undefined
                                }
                            >
                                {identity ? (
                                    <div className="grid gap-3">
                                        <p>{identity.name}</p>
                                        {published && (
                                            <button
                                                className="rounded-lg bg-gold px-4 py-3 font-bold text-pine"
                                                onClick={() => select(true)}
                                            >
                                                Mis fichas e inscripción
                                            </button>
                                        )}
                                    </div>
                                ) : null}
                            </TutorAccessPanel>
                        </section>
                        {props.registered > 0 && (
                            <p role="status" className="panel font-bold">
                                Inscripción confirmada en {props.registered}{' '}
                                {props.registered === 1 ? 'taller' : 'talleres'}
                                . Ya podés descargar o imprimir la credencial.
                            </p>
                        )}
                        {credentials.length > 0 && (
                            <section className="grid gap-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-2xl font-bold">
                                        {credentials.length === 1
                                            ? 'Mi credencial'
                                            : 'Mis credenciales'}
                                    </h2>
                                    <button
                                        className="button-outline print:hidden"
                                        onClick={() => window.print()}
                                    >
                                        <Printer size={16} /> Imprimir
                                    </button>
                                </div>
                                <p>
                                    Usá el mismo QR en todos tus talleres. Cada
                                    participante tiene su propia credencial.
                                </p>
                                <div
                                    className={
                                        credentials.length > 1
                                            ? 'grid gap-3 md:grid-cols-2'
                                            : 'grid gap-3'
                                    }
                                >
                                    {credentials.map((c) => (
                                        <article
                                            key={c.qr}
                                            className="grid break-inside-avoid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-pine/20 bg-white p-3"
                                        >
                                            <img
                                                width="160"
                                                className="w-28 sm:w-40"
                                                height="160"
                                                src={c.qr}
                                                alt={
                                                    'QR de asistencia de ' +
                                                    c.name
                                                }
                                            />
                                            <div className="min-w-0 wrap-anywhere">
                                                <p className="text-xs font-bold uppercase">
                                                    Talleres Municipales · FME
                                                </p>
                                                <h3 className="text-xl font-bold">
                                                    {c.name}
                                                </h3>
                                                <p className="text-sm">
                                                    {c.workshops.length === 1
                                                        ? '1 taller activo'
                                                        : c.workshops.length +
                                                          ' talleres activos'}
                                                </p>
                                            </div>
                                            <button
                                                className="button col-span-2 print:hidden"
                                                aria-label={
                                                    'Descargar credencial de ' +
                                                    c.name
                                                }
                                                onClick={async () => {
                                                    setFailedDownload(
                                                        undefined,
                                                    );

                                                    try {
                                                        setImage(
                                                            await credentialImage(
                                                                c,
                                                            ),
                                                        );
                                                    } catch {
                                                        setFailedDownload(c.qr);
                                                    }
                                                }}
                                            >
                                                <Download size={18} />
                                                Descargar credencial
                                            </button>
                                            <ul className="col-span-2 grid divide-y divide-pine/10 text-sm print:hidden">
                                                {c.workshops.map((w) => (
                                                    <li
                                                        key={w.id}
                                                        className="grid gap-1 py-3 wrap-anywhere"
                                                    >
                                                        <strong>
                                                            {w.name}
                                                        </strong>
                                                        <span>
                                                            {w.venue} ·{' '}
                                                            {w.schedule}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                            {failedDownload === c.qr && (
                                                <p
                                                    role="alert"
                                                    className="col-span-2 text-sm text-red-800 print:hidden"
                                                >
                                                    No se pudo descargar. Probá
                                                    de nuevo o usá Imprimir para
                                                    guardar un PDF.
                                                </p>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            </section>
                        )}
                        <section
                            id="oferta"
                            className="grid min-w-0 scroll-mt-4 grid-cols-1 gap-3 print:hidden"
                        >
                            <h2 className="text-2xl font-extrabold">
                                Oferta de talleres
                            </h2>
                            {!published && (
                                <p>Las inscripciones están pausadas.</p>
                            )}
                            {workshops.length > 0 && (
                                <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-end gap-3 sm:grid-cols-[2fr_6rem_minmax(0,1fr)]">
                                    <label className="col-span-2 sm:col-span-1">
                                        Buscar
                                        <input
                                            className="field"
                                            placeholder="Actividad, sede, docente o día"
                                            type="search"
                                            value={search}
                                            onChange={(e) =>
                                                setSearch(e.target.value)
                                            }
                                        />
                                    </label>
                                    <label>
                                        Edad
                                        <input
                                            type="number"
                                            inputMode="numeric"
                                            className="field"
                                            placeholder="Todas"
                                            min={0}
                                            max={120}
                                            value={age}
                                            onChange={(e) =>
                                                setAge(e.target.value)
                                            }
                                        />
                                    </label>
                                    <label>
                                        Sede
                                        <select
                                            value={venue}
                                            className="field"
                                            onChange={(e) =>
                                                setVenue(e.target.value)
                                            }
                                        >
                                            <option value="">Todas</option>
                                            {[
                                                ...new Set(
                                                    workshops.map(
                                                        (w) => w.venue,
                                                    ),
                                                ),
                                            ].map((v) => (
                                                <option key={v}>{v}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                            )}
                            {workshops.length > 0 && (
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                                    {published && (
                                        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                                            <input
                                                type="checkbox"
                                                className="size-5 accent-leaf"
                                                checked={onlyAvailable}
                                                onChange={(e) =>
                                                    setOnlyAvailable(
                                                        e.target.checked,
                                                    )
                                                }
                                            />
                                            Solo con cupo
                                        </label>
                                    )}
                                    <p role="status">
                                        {filtered.length} de {workshops.length}{' '}
                                        talleres
                                    </p>
                                    {(search ||
                                        age ||
                                        venue ||
                                        onlyAvailable) && (
                                        <button
                                            className="min-h-11 font-bold underline underline-offset-4"
                                            onClick={() => {
                                                setAge('');
                                                setSearch('');
                                                setVenue('');
                                                setOnlyAvailable(false);
                                            }}
                                        >
                                            Limpiar filtros
                                        </button>
                                    )}
                                </div>
                            )}
                            {!filtered.length && (
                                <p className="panel">
                                    {workshops.length
                                        ? 'No encontramos talleres con esos filtros.'
                                        : 'Todavía no hay talleres publicados.'}
                                </p>
                            )}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {filtered.map((w) => {
                                    const free =
                                        w.capacity === null
                                            ? null
                                            : Math.max(
                                                  0,
                                                  w.capacity -
                                                      w.registrations_count,
                                              );

                                    return (
                                        <article
                                            key={w.id}
                                            className="flex flex-col gap-2 overflow-hidden rounded-2xl border border-pine/15 bg-white px-5 pb-5 wrap-anywhere"
                                        >
                                            <div className="-mx-5 mb-1">
                                                <WorkshopCover workshop={w} />
                                            </div>
                                            <span className="w-fit rounded-full bg-paper px-3 py-1 text-xs font-bold">
                                                {w.max_age !== null
                                                    ? w.min_age +
                                                      ' a ' +
                                                      w.max_age +
                                                      ' años'
                                                    : w.min_age
                                                      ? 'Desde ' +
                                                        w.min_age +
                                                        ' años'
                                                      : 'Todas las edades'}
                                            </span>
                                            <h3 className="text-xl font-extrabold">
                                                {w.name}
                                            </h3>
                                            <div className="grow">
                                                {w.instructor && (
                                                    <p className="text-sm">
                                                        Docente · {w.instructor}
                                                    </p>
                                                )}
                                                {w.description && (
                                                    <details className="mt-1 text-sm">
                                                        <summary className="cursor-pointer py-2 font-bold text-leaf">
                                                            Ver descripción
                                                        </summary>
                                                        <p className="whitespace-pre-line">
                                                            {w.description}
                                                        </p>
                                                    </details>
                                                )}
                                            </div>
                                            <p className="flex items-center gap-2">
                                                <MapPin
                                                    size={18}
                                                    className="shrink-0"
                                                />
                                                {w.venue}
                                            </p>
                                            <p className="flex items-center gap-2">
                                                <CalendarDays
                                                    size={18}
                                                    className="shrink-0"
                                                />
                                                {w.schedule}
                                            </p>
                                            {!published || !w.open ? (
                                                <strong>
                                                    Inscripción cerrada
                                                </strong>
                                            ) : w.forced_full || free === 0 ? (
                                                <strong>Cupo completo</strong>
                                            ) : (
                                                <>
                                                    <strong className="text-leaf">
                                                        {free === null
                                                            ? 'Inscripción abierta'
                                                            : free === 1
                                                              ? '1 vacante'
                                                              : free +
                                                                ' vacantes'}
                                                    </strong>
                                                    {identity ? (
                                                        <button
                                                            className="button"
                                                            onClick={() =>
                                                                select(
                                                                    true,
                                                                    w.id,
                                                                )
                                                            }
                                                        >
                                                            Iniciar inscripción
                                                        </button>
                                                    ) : (
                                                        <a
                                                            href="#acceso"
                                                            onClick={() =>
                                                                select(
                                                                    true,
                                                                    w.id,
                                                                )
                                                            }
                                                            className="button"
                                                        >
                                                            Ingresar para
                                                            inscribirme
                                                        </a>
                                                    )}
                                                </>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    </>
                )}
            </main>
            <div className="print:hidden">
                <SiteFooter />
            </div>
        </div>
    );
}
