import { Form, Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    GraduationCap,
    LogOut,
    Sun,
} from 'lucide-react';
import MiCatamarcaLogo from '@/components/mi-catamarca-logo';
import { home } from '@/routes';
import { login, logout } from '@/routes/citizen';
import { index as colonies } from '@/routes/colonies';
import { index as school } from '@/routes/education';
import { index as enrollment } from '@/routes/education/enrollment';

type Procedure = {
    key: 'colonias' | 'escuela';
    label: string;
    status: 'published' | 'paused';
    featured: boolean;
    open: boolean;
    opensOn: string | null;
};

const presentation = {
    colonias: {
        icon: Sun,
        description:
            'Consultá las sedes e inscribí a un participante o renová su inscripción.',
        image: '/assets/colonias/portada.jpg',
    },
    escuela: {
        icon: GraduationCap,
        description:
            'Consultá el calendario y los requisitos de preinscripción del ciclo lectivo 2027.',
        image: null,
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
        procedure.key === 'colonias'
            ? colonies()
            : identified
              ? enrollment()
              : school();
    const status =
        procedure.status === 'paused'
            ? 'Inscripciones pausadas'
            : procedure.open
              ? 'Inscripción abierta'
              : 'Inscripción cerrada';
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
                    {identified && procedure.key === 'escuela'
                        ? 'Mis inscripciones'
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
    signInError,
    procedures,
}: {
    signInAvailable: boolean;
    providerConfigured: boolean;
    signedIn: boolean;
    citizenName: string | null;
    signInError: string | null;
    procedures: Procedure[];
}) {
    const featured = procedures.filter((procedure) => procedure.featured);
    const remaining = procedures.filter((procedure) => !procedure.featured);

    return (
        <div className="school-portal min-h-screen bg-paper text-pine">
            <Head title="Portal de Trámites" />
            <header className="border-b border-pine/12 bg-white">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
                    <Link
                        href={home()}
                        className="flex items-center gap-3 text-sm font-bold"
                    >
                        <img
                            src="/assets/optimized/fme-04.png"
                            alt=""
                            className="h-11 w-20 object-contain"
                        />
                        Fray Mamerto Esquiú
                    </Link>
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
                            Ya podés continuar con tus trámites.
                        </p>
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
                {!procedures.length && (
                    <p className="panel">
                        No hay trámites publicados en este momento.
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
                            <div className="grid gap-4 md:grid-cols-2">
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
        </div>
    );
}
