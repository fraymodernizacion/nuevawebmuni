import { Head } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    ChevronRight,
    ClipboardList,
    CreditCard,
    FileSearch,
    GraduationCap,
    Lightbulb,
    Phone,
    TreePine,
} from 'lucide-react';
import {
    CitizenHeader,
    CitizenNav,
    CitizenSearch,
    useCitizenModules,
    lighting,
    payment,
    programs,
    TrackingLinks,
} from '@/components/citizen-navigation';
import type { CitizenProps } from '@/components/citizen-navigation';
import { NewsCards } from '@/components/news-content';
import type { NewsCard } from '@/components/news-content';
import {
    ContactCard,
    Notices,
    SiteCards,
    SiteFooter,
} from '@/components/website';
import { useWebsite, phoneBook } from '@/lib/website';
import { boletin, cabinet, juzgadoFaltas, rentas, sepelio } from '@/routes';
import { portal } from '@/routes/citizen';
import { index as intake } from '@/routes/intake/public';
import { index as newsIndex } from '@/routes/news';
import { index as procurements } from '@/routes/procurements';

const government = [
    ['Boletín Oficial', boletin.url()],
    ['Contrataciones públicas', procurements.url()],
    ['Gabinete y organigrama', cabinet.url()],
];
const payments = [
    ['Consultar deuda y pagar tasas', payment],
    ['Multas de tránsito', juzgadoFaltas.url() + '#pagos'],
    ['Calendario de vencimientos', rentas.url() + '#vencimientos'],
    ['Dirección de Rentas', rentas.url()],
];
function LinkList({ items }: { items: string[][] }) {
    return (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4">
            {items.map(([label, href]) => (
                <a
                    href={href}
                    key={href}
                    className="flex min-h-14 items-center justify-between gap-2 py-3 text-sm font-semibold hover:underline"
                >
                    {label}
                    {href.startsWith('http') ? (
                        <ArrowUpRight size={18} />
                    ) : (
                        <ChevronRight size={18} />
                    )}
                </a>
            ))}
        </div>
    );
}
const heading = 'mb-4 text-xl font-bold tracking-tight sm:text-2xl';
export default function Home({
    news,
    directory,
    procedures,
}: CitizenProps & { news: NewsCard[] }) {
    const modules = useCitizenModules();
    const showTracking = directory.tracking && modules.home_tracking;
    const site = useWebsite(),
        hero = site.hero[0],
        park = site.park[0],
        parkContact = site.parqueContact[0],
        contacts = phoneBook(site);
    const assistant = site.contacts.find((item) => item.id === 'contacts-0');
    const system = [
        {
            visible: directory.lighting,
            id: 'lighting',
            icon: Lightbulb,
            href: lighting,
            color: 'bg-amber-100 text-amber-800',
        },
        {
            id: 'payments',
            icon: CreditCard,
            href: '#pagos',
            color: 'bg-blue-100 text-blue-800',
        },
        {
            visible: showTracking,
            id: 'tracking',
            icon: FileSearch,
            href: '#seguimiento',
            color: 'bg-teal-100 text-teal-800',
        },
        {
            id: 'registration',
            icon: GraduationCap,
            href: '#inscripciones',
            color: 'bg-purple-100 text-purple-800',
        },
        {
            visible: directory.intake,
            id: 'intake',
            icon: ClipboardList,
            href: intake.url(),
            color: 'bg-rose-100 text-rose-800',
        },
        {
            id: 'phones',
            icon: Phone,
            href: '#contacto',
            color: 'bg-lime-100 text-lime-800',
        },
    ];

    const actions = site.actions
        .map((item) => {
            const link = system.find((a) => a.id === item.id);

            return {
                id: item.id,
                title: item.title,
                icon: link?.icon ?? ArrowUpRight,
                href: link?.href ?? item.url,
                color: link?.color ?? 'bg-blue-100 text-blue-800',
                visible:
                    link?.visible !== false &&
                    (item.id !== 'phones' || contacts.length > 0),
            };
        })
        .filter((item) => item.visible && item.href);

    return (
        <div className="min-h-screen bg-[#f5f8fb] text-municipal-navy [color-scheme:light]">
            <Head title="Municipalidad de Fray Mamerto Esquiú">
                <meta
                    name="description"
                    content="Hacé trámites, consultá pagos, inscripciones y servicios de Fray Mamerto Esquiú."
                />
            </Head>
            <a className="sr-only focus:not-sr-only" href="#servicios">
                Saltar a servicios
            </a>
            <CitizenHeader />
            <Notices />
            <main>
                <section className="relative isolate bg-municipal-navy text-white">
                    <img
                        src={hero.image ?? undefined}
                        className="absolute inset-0 -z-20 size-full object-cover object-center"
                        alt=""
                        fetchPriority="high"
                    />
                    <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#082f52] via-[#103956]/80 to-[#092e47]/40 sm:via-[#123d67]/85 sm:to-transparent" />
                    <div className="mx-auto max-w-6xl px-4 pt-6 pb-11 sm:px-6 sm:pt-12 sm:pb-20">
                        <div className="max-w-xl">
                            <p className="mb-2 flex items-center gap-2 text-xs font-bold tracking-widest uppercase">
                                <span className="h-1 w-6 rounded-full bg-lime-400" />
                                {hero.subtitle}
                            </p>
                            <h1 className="text-[clamp(1.65rem,6vw,2.9rem)] leading-tight font-bold tracking-tight wrap-anywhere not-last:mb-5">
                                {hero.title}
                            </h1>
                            {modules.home_search && (
                                <CitizenSearch
                                    procedures={procedures}
                                    directory={directory}
                                />
                            )}
                        </div>
                    </div>
                </section>
                <div className="relative mx-auto -mt-6 grid max-w-6xl gap-8 px-4 pb-10 sm:-mt-10 sm:gap-10 sm:px-6">
                    <nav
                        id="servicios"
                        aria-label="Accesos rápidos"
                        className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(145px,1fr))] sm:gap-3 [&>a:last-child:nth-child(odd)]:max-sm:col-span-2"
                    >
                        {actions.map(
                            ({ id, title, icon: Icon, href, color }) => (
                                <a
                                    key={id}
                                    href={href ?? undefined}
                                    className="flex min-h-20 items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-2.5 text-sm leading-tight font-semibold wrap-anywhere shadow-sm transition hover:border-municipal-blue hover:shadow-md sm:flex-col sm:justify-center sm:gap-3 sm:p-4 sm:text-center sm:text-base"
                                >
                                    <span
                                        className={
                                            'grid size-9 shrink-0 place-items-center rounded-xl sm:size-12 ' +
                                            color
                                        }
                                    >
                                        <Icon className="size-5 sm:size-6" />
                                    </span>
                                    {title}
                                </a>
                            ),
                        )}
                    </nav>
                    {site.banners.length > 0 && (
                        <SiteCards items={site.banners} />
                    )}
                    <section id="inscripciones" className="scroll-mt-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                                Inscripciones
                            </h2>
                            <a
                                href={portal.url() + '#inscripciones'}
                                className="flex min-h-11 items-center gap-1 text-sm font-semibold text-blue-800"
                            >
                                Ver portal <ArrowRight size={16} />
                            </a>
                        </div>
                        {!procedures.length && (
                            <p>
                                Por el momento no hay inscripciones publicadas.
                            </p>
                        )}
                        <div className="grid gap-3 md:grid-cols-3">
                            {procedures.map((p) => {
                                const program = programs[p.key];

                                return (
                                    <a
                                        key={p.key}
                                        href={program.href}
                                        className="group flex items-center overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-md md:block"
                                    >
                                        <img
                                            className={
                                                'h-24 w-24 shrink-0 md:h-36 md:w-full ' +
                                                (p.key === 'escuela'
                                                    ? 'bg-slate-50 object-contain p-2'
                                                    : 'object-cover')
                                            }
                                            alt=""
                                            src={program.image}
                                        />
                                        <div className="flex w-full items-center justify-between gap-2 px-3 py-3 sm:p-4">
                                            <div>
                                                <span
                                                    className={
                                                        'mb-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ' +
                                                        (p.open
                                                            ? 'bg-emerald-50 text-emerald-800'
                                                            : 'bg-slate-100 text-slate-700')
                                                    }
                                                >
                                                    {p.status === 'paused'
                                                        ? 'Pausada'
                                                        : p.open
                                                          ? 'Inscripción abierta'
                                                          : 'Inscripción cerrada'}
                                                </span>
                                                <h3 className="font-bold group-hover:underline">
                                                    {program.title}
                                                </h3>
                                            </div>
                                            <ChevronRight className="size-5 shrink-0" />
                                        </div>
                                    </a>
                                );
                            })}
                        </div>
                    </section>
                    {showTracking && (
                        <section
                            className="scroll-mt-4 rounded-2xl bg-[#e4eef8] p-4 sm:p-6"
                            id="seguimiento"
                        >
                            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                                Seguimiento de gestiones
                            </h2>
                            <p className="mt-1 mb-4 text-sm text-slate-700">
                                Elegí qué presentaste y tené a mano el número de
                                seguimiento.
                            </p>
                            <TrackingLinks hasLighting={directory.lighting} />
                            <a
                                className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline"
                                href={portal.url() + '#cuenta'}
                            >
                                Mis inscripciones y credenciales{' '}
                                <ArrowRight size={16} />
                            </a>
                        </section>
                    )}
                    <div className="grid gap-7 md:grid-cols-2">
                        <section id="pagos" className="scroll-mt-4">
                            <h2 className={heading}>Pagos y vencimientos</h2>
                            <LinkList items={payments} />
                        </section>
                        <section id="barrio" className="scroll-mt-4">
                            <h2 className={heading}>
                                Servicios para tu barrio
                            </h2>
                            <LinkList
                                items={[
                                    ...(directory.lighting
                                        ? [
                                              [
                                                  'Informar un problema de alumbrado',
                                                  lighting,
                                              ],
                                          ]
                                        : []),
                                    ...(directory.intake
                                        ? [
                                              [
                                                  'Solicitar servicios públicos',
                                                  intake.url(),
                                              ],
                                          ]
                                        : []),
                                    [
                                        'Servicio de Sepelio San José',
                                        sepelio.url(),
                                    ],
                                    ...(assistant?.whatsapp
                                        ? [
                                              [
                                                  'Consultar con ' +
                                                      assistant.title +
                                                      ' por WhatsApp',
                                                  'https://wa.me/' +
                                                      assistant.whatsapp,
                                              ],
                                          ]
                                        : []),
                                ]}
                            />
                        </section>
                    </div>
                    {news.length > 0 && (
                        <section id="noticias">
                            <div className="flex flex-wrap justify-between">
                                <h2 className={heading}>
                                    Noticias municipales
                                </h2>
                                <a
                                    className="text-sm font-semibold underline"
                                    href={newsIndex.url()}
                                >
                                    Ver todas
                                </a>
                            </div>
                            <NewsCards items={news} />
                        </section>
                    )}
                    <section id="contacto" className="scroll-mt-4">
                        <h2 className={heading}>Teléfonos útiles</h2>
                        <div className="grid gap-3 md:grid-cols-2">
                            {contacts.map((item) => (
                                <ContactCard item={item} key={item.id} />
                            ))}
                        </div>
                    </section>
                    <section
                        id="parque-botanico"
                        className="grid scroll-mt-4 overflow-hidden rounded-2xl bg-[#134b44] text-white md:grid-cols-2"
                    >
                        {park.image && (
                            <img
                                src={park.image}
                                loading="lazy"
                                className="h-40 w-full object-cover md:h-full md:max-h-80"
                                alt=""
                            />
                        )}
                        <div className="p-5 sm:p-8">
                            <h2 className="mb-3 flex items-center gap-2 text-2xl font-bold">
                                <TreePine />
                                {park.title}
                            </h2>
                            <p>{parkContact?.hours}</p>
                            <p className="mt-2 whitespace-pre-line">
                                {park.text}
                            </p>
                            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-semibold">
                                {park.ticket && (
                                    <a
                                        className="rounded-xl bg-white px-4 py-3 text-teal-900"
                                        href={park.ticket}
                                    >
                                        Comprar entrada
                                    </a>
                                )}
                                {park.url && (
                                    <a
                                        className="py-3 underline"
                                        href={park.url}
                                    >
                                        Ver ubicación
                                    </a>
                                )}
                                {parkContact?.whatsapp && (
                                    <a
                                        className="py-3 underline"
                                        href={
                                            'https://wa.me/' +
                                            parkContact.whatsapp
                                        }
                                    >
                                        Consultar horarios
                                    </a>
                                )}
                            </div>
                        </div>
                    </section>
                    <section id="gobierno-abierto" className="scroll-mt-4">
                        <h2 className={heading}>Gobierno abierto</h2>
                        <LinkList items={government} />
                        <div className="mt-3">
                            <SiteCards items={site.institution} />
                        </div>
                    </section>
                </div>
            </main>
            <SiteFooter />
            <CitizenNav current="home" />
        </div>
    );
}
