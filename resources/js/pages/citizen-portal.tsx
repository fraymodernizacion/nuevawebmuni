import { Form, Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    GraduationCap,
    LogOut,
    Palette,
    Sun,
} from 'lucide-react';
import { CitizenHeader } from '@/components/citizen-navigation';
import {
    CitizenNav,
    CitizenSearch,
    useCitizenModules,
    TrackingLinks,
    lighting,
    programs,
} from '@/components/citizen-navigation';
import type { Directory, Procedure } from '@/components/citizen-navigation';
import MiCatamarcaLogo from '@/components/mi-catamarca-logo';
import { SiteFooter, Notices } from '@/components/website';

import { login, logout } from '@/routes/citizen';
import { index as colonies } from '@/routes/colonies';
import { index as school } from '@/routes/education';
import { index as enrollment } from '@/routes/education/enrollment';

import { index as intake } from '@/routes/intake/public';
import { index as workshops } from '@/routes/workshops';
const presentation = {
    talleres: {
        icon: Palette,
        description:
            'Buscá talleres por sede, edad y horario. Inscribite o consultá tus credenciales.',
        image: programs.talleres.image,
    },
    colonias: {
        icon: Sun,
        description:
            'Consultá los requisitos e inscribí a un participante o renová su inscripción.',
        image: '/assets/colonias/portada.jpg',
    },
    escuela: {
        icon: GraduationCap,
        description:
            'Consultá los requisitos para la PRE INSCRIPCIÓN escolar 2027.',
        image: programs.escuela.image,
    },
};

function ProcedureCard({
    procedure,
    identified,
}: {
    procedure: Procedure;
    identified: boolean;
}) {
    const { icon: Icon, description, image } = presentation[procedure.key];
    const href =
        procedure.key === 'talleres'
            ? workshops()
            : procedure.key === 'colonias'
              ? colonies()
              : identified
                ? enrollment()
                : school();
    const registration =
        procedure.key === 'escuela' ? 'PRE INSCRIPCIÓN' : 'Inscripción';
    const status =
        procedure.status === 'paused'
            ? procedure.key === 'escuela'
                ? 'PRE INSCRIPCIONES pausadas'
                : 'Inscripciones pausadas'
            : procedure.open
              ? `${registration} abierta`
              : `${registration} cerrada`;
    const date =
        procedure.opensOn &&
        new Intl.DateTimeFormat('es-AR', {
            dateStyle: 'long',
            timeZone: 'UTC',
        }).format(new Date(procedure.opensOn + 'T00:00:00Z'));

    return (
        <article className="flex flex-col overflow-hidden rounded-2xl border border-pine/15 bg-white">
            {procedure.featured && (
                <div className="relative isolate flex h-36 items-end overflow-hidden bg-pine px-5 py-4 text-white sm:h-44 sm:px-6">
                    {image && (
                        <img
                            src={image}
                            alt=""
                            className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
                        />
                    )}
                    <div className="absolute inset-0 -z-10 bg-linear-to-tr from-pine via-pine/75 to-leaf/10" />
                    <span className="grid size-12 place-items-center rounded-xl bg-gold text-pine">
                        <Icon size={25} aria-hidden="true" />
                    </span>
                </div>
            )}
            <div className="flex grow flex-col items-start gap-3 p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-bold">
                        {status}
                    </span>
                    {date && procedure.status === 'published' && (
                        <time
                            dateTime={procedure.opensOn!}
                            className="flex items-center gap-1 text-xs text-pine/85"
                        >
                            <CalendarDays size={14} aria-hidden="true" /> Desde
                            el {date}
                        </time>
                    )}
                </div>
                <h3 className="text-2xl leading-tight font-extrabold">
                    {procedure.label}
                </h3>
                <p className="grow text-sm leading-relaxed text-pine/85">
                    {description}
                </p>
                <Link href={href} className="button-outline mt-2">
                    {procedure.key === 'escuela'
                        ? identified
                            ? 'Mis PRE INSCRIPCIONES'
                            : 'Ver requisitos y PRE INSCRIPCIÓN'
                        : procedure.key === 'talleres'
                          ? 'Ver talleres y credenciales'
                          : 'Ver requisitos e inscripción'}
                    <ArrowRight size={17} aria-hidden="true" />
                </Link>
            </div>
        </article>
    );
}

export default function CitizenPortal({
    signInAvailable,
    providerConfigured,
    signedIn,
    citizenName,
    workshopHistory = [],
    signInError,
    directory,
    procedures,
}: {
    signInAvailable: boolean;
    providerConfigured: boolean;
    signedIn: boolean;
    citizenName: string | null;
    workshopHistory?: {
        id: number;
        year: number;
        participant: string;
        workshop: string;
        status: string;
    }[];
    signInError: string | null;
    directory: Directory;
    procedures: Procedure[];
}) {
    const modules = useCitizenModules();
    const featured = procedures.filter((procedure) => procedure.featured);
    const remaining = procedures.filter((procedure) => !procedure.featured);

    return (
        <div className="school-portal min-h-screen bg-[#f5f8fb] text-municipal-navy [--color-gold:#b4e660] [--color-leaf:#165a94] [--color-paper:#f5f8fb] [--color-pine:var(--color-municipal-navy)]">
            <Head title="Portal de Trámites" />
            <div id="cuenta">
                <div className="print:hidden">
                    <CitizenHeader />
                    <Notices />
                </div>
            </div>
            {(signedIn || signInAvailable) && (
                <header className="border-b border-slate-200 bg-white">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-4 px-5 py-3 sm:px-8">
                        {signedIn && (
                            <div className="flex flex-wrap items-center gap-3">
                                <Form
                                    {...logout.form()}
                                    onSuccess={() => router.clearHistory()}
                                >
                                    <button
                                        type="submit"
                                        className="button-outline"
                                    >
                                        <LogOut size={16} aria-hidden="true" />{' '}
                                        Cerrar sesión
                                    </button>
                                </Form>
                            </div>
                        )}
                        {signInAvailable && (
                            <a href={login.url()} className="button-outline">
                                <MiCatamarcaLogo /> Ingresar con Mi Catamarca
                            </a>
                        )}
                    </div>
                </header>
            )}
            <main className="mx-auto grid max-w-6xl gap-8 px-5 py-7 sm:px-8 sm:py-10">
                <div>
                    <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Portal de Trámites
                    </h1>
                    <p className="mt-3 max-w-2xl text-pine/85">
                        Consultá los requisitos y elegí el trámite que querés
                        realizar.
                    </p>
                </div>
                {citizenName && (
                    <section
                        aria-labelledby="saludo-vecinal"
                        className="rounded-xl border border-pine/12 bg-white px-5 py-4"
                    >
                        <h2 id="saludo-vecinal" className="text-xl font-bold">
                            Hola, {citizenName}
                        </h2>
                        <p className="mt-1 text-sm text-pine/85">
                            Accedé a tus inscripciones y credenciales.
                        </p>
                        <div className="mt-3 grid gap-2 sm:grid-cols-3">
                            {procedures.map(({ key }) => (
                                <a
                                    key={key}
                                    className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-paper p-3 text-sm font-bold"
                                    href={
                                        key === 'escuela'
                                            ? enrollment.url()
                                            : programs[key].href
                                    }
                                >
                                    {key === 'escuela'
                                        ? 'Preinscripciones escolares'
                                        : key === 'talleres'
                                          ? 'Talleres y credenciales'
                                          : 'Colonias de verano'}
                                    <ArrowRight size={16} />
                                </a>
                            ))}
                        </div>
                    </section>
                )}
                {signInError && (
                    <p
                        role="alert"
                        className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm"
                    >
                        {signInError}
                    </p>
                )}
                {providerConfigured && signedIn && !citizenName && (
                    <p className="rounded-lg border border-pine/15 bg-white p-4 text-sm">
                        Cerrá tu sesión actual para ingresar como vecino con Mi
                        Catamarca.
                    </p>
                )}
                {citizenName && (
                    <details className="rounded-2xl border border-pine/15 bg-white p-5">
                        <summary className="cursor-pointer text-lg font-bold">
                            Mis inscripciones a talleres
                        </summary>
                        <div className="mt-4 grid gap-3">
                            {workshopHistory.length ? (
                                <ul className="divide-y divide-pine/10">
                                    {workshopHistory.map((item) => (
                                        <li
                                            key={item.id}
                                            className="grid gap-1 py-3 sm:grid-cols-[1fr_auto]"
                                        >
                                            <div>
                                                <strong>{item.workshop}</strong>
                                                <p className="text-sm">
                                                    {item.participant}
                                                </p>
                                            </div>
                                            <span className="text-sm">
                                                {item.year} · {item.status}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p>
                                    Todavía no hay inscripciones vinculadas a tu
                                    cuenta.
                                </p>
                            )}
                            <Link
                                className="w-fit text-sm font-semibold underline"
                                href={workshops()}
                            >
                                Ver catálogo y credenciales vigentes
                            </Link>
                        </div>
                    </details>
                )}
                {modules.account_search && (
                    <CitizenSearch
                        procedures={procedures}
                        directory={directory}
                    />
                )}
                {modules.account_start &&
                    (directory.lighting || directory.intake) && (
                        <section className="grid gap-3">
                            <h2 className="text-xl font-extrabold">
                                Iniciar una gestión
                            </h2>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {directory.lighting && (
                                    <a
                                        className="button-outline"
                                        href={lighting}
                                    >
                                        Reclamar por alumbrado{' '}
                                        <ArrowRight size={18} />
                                    </a>
                                )}
                                {directory.intake && (
                                    <a
                                        className="button-outline"
                                        href={intake.url()}
                                    >
                                        Mesa de Entrada <ArrowRight size={18} />
                                    </a>
                                )}
                            </div>
                        </section>
                    )}
                {modules.account_tracking && directory.tracking && (
                    <section className="grid gap-3">
                        <h2 className="text-xl font-extrabold">Seguimiento</h2>
                        <TrackingLinks hasLighting={directory.lighting} />
                    </section>
                )}

                <h2 className="text-3xl font-extrabold" id="inscripciones">
                    Inscripciones
                </h2>
                {!procedures.length && (
                    <p className="panel">
                        No hay inscripciones publicadas en este momento.
                    </p>
                )}
                {[
                    {
                        title: 'Trámites destacados',
                        id: 'featured',
                        items: featured,
                    },
                    {
                        title: featured.length
                            ? 'Otros trámites'
                            : 'Trámites disponibles',
                        id: 'procedures',
                        items: remaining,
                    },
                ]
                    .filter(({ items }) => items.length > 0)
                    .map(({ title, id, items }) => (
                        <section
                            key={id}
                            aria-labelledby={id}
                            className="grid gap-4"
                        >
                            <h2 id={id} className="text-xl font-extrabold">
                                {title}
                            </h2>
                            <div
                                className={
                                    items.length === 3
                                        ? 'grid gap-4 md:grid-cols-2 lg:grid-cols-3'
                                        : 'grid gap-4 md:grid-cols-2'
                                }
                            >
                                {items.map((procedure) => (
                                    <ProcedureCard
                                        key={procedure.key}
                                        procedure={procedure}
                                        identified={Boolean(citizenName)}
                                    />
                                ))}
                            </div>
                        </section>
                    ))}
            </main>
            <SiteFooter />
            <CitizenNav current="portal" />
        </div>
    );
}
