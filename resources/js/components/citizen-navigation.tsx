import { usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ChevronRight,
    CircleUserRound,
    ClipboardList,
    FileSearch,
    House,
    Menu,
    Search,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { findServices, searchAliases } from '@/lib/citizen-search';
import type { SearchEntry } from '@/lib/citizen-search';
import { useWebsite, phoneBook } from '@/lib/website';
import type { SiteItem } from '@/lib/website';
import {
    home,
    boletin,
    cabinet,
    juzgadoFaltas,
    rentas,
    sepelio,
} from '@/routes';
import { portal } from '@/routes/citizen';
import { index as colonies } from '@/routes/colonies';
import {
    create as complaint,
    track as trackComplaint,
} from '@/routes/complaints/public';
import { index as school } from '@/routes/education';
import {
    index as intake,
    create as requestForm,
    track as trackRequest,
} from '@/routes/intake/public';
import { index as news } from '@/routes/news';
import { index as procurements } from '@/routes/procurements';
import { index as workshops } from '@/routes/workshops';

const tourismGuideUrl = '/turismo/';

export type Procedure = {
    key: 'colonias' | 'escuela' | 'talleres';
    label: string;
    status: 'published' | 'paused';
    featured: boolean;
    open: boolean;
    opensOn: string | null;
};
type ServiceKey = 'intake' | 'lighting' | 'tracking';
export type CitizenModules = Record<
    | ServiceKey
    | 'home_search'
    | 'home_tracking'
    | 'account_search'
    | 'account_start'
    | 'account_tracking',
    boolean
>;
export function useCitizenModules() {
    return usePage<{ citizenModules: CitizenModules }>().props.citizenModules;
}
export type Directory = Pick<CitizenModules, ServiceKey> & {
    requests: {
        slug: string;
        name: string;
        subtypes: { slug: string; id: number; name: string }[];
    }[];
};
export type CitizenProps = { procedures: Procedure[]; directory: Directory };
export const payment = 'https://www.municipalidad.com/fray/deuda';
export const lighting = complaint.url('alumbrado-publico');
export const programs = {
    colonias: {
        title: 'Colonias de verano',
        href: colonies.url(),
        image: '/assets/colonias/portada.jpg',
        terms: 'vacaciones verano chicos hijos pileta polideportivo evita colonia',
    },
    talleres: {
        title: 'Talleres municipales',
        href: workshops.url(),
        image: '/assets/talleres/portada.jpg',
        terms: 'arte curso deporte credencial qr natación yoga basquet taller actividades',
    },
    escuela: {
        title: 'Escuela municipal',
        href: school.url(),
        image: '/assets/escuela-municipal-1.png',
        terms: 'educacion escolar colegio matrícula alumno preinscripción primaria secundaria',
    },
};
function entries(
    { procedures, directory }: CitizenProps,
    contacts: SiteItem[],
): SearchEntry[] {
    const list: SearchEntry[] = [];
    function add(title: string, href: string, group: string, terms = '') {
        list.push({ title, href, group, terms });
    }

    if (directory.lighting) {
        add(
            'Reclamo de alumbrado público',
            lighting,
            'Reclamos',
            'hacer reclamo quemó foco luz luminaria apagada poste cable calle farola rota parpadea no funciona prende cortado',
        );
    }

    if (directory.tracking) {
        add(
            'Consultar mi reclamo',
            trackComplaint.url(),
            'Seguimiento',
            'estado seguir código número',
        );
        add(
            'Consultar expediente o solicitud',
            trackRequest.url(),
            'Seguimiento',
            'estado seguir nota mesa entrada trámite',
        );
    }

    if (directory.intake) {
        add(
            'Presentar una nota',
            intake.url(),
            'Mesa de Entrada',
            'presentación general hacer solicitud trámite expediente',
        );
    }

    add(
        'Consultar deuda y pagar tasas',
        payment,
        'Portal de pagos',
        'pago impuesto barrido limpieza higiene municipal rentas padrón cuota contribución deuda',
    );
    add(
        'Consulta y pago de multas',
        juzgadoFaltas.url() + '#pagos',
        'Juzgado de Faltas',
        'tránsito infracción pagar multa acta',
    );
    add(
        'Vencimientos y normativa tributaria',
        rentas.url() + '#vencimientos',
        'Rentas',
        'calendario tasa impuestos',
    );
    add(
        'Inscripciones municipales',
        portal.url() + '#inscripciones',
        'Trámites',
        'anotar inscribir hijos hijo hija niños actividades',
    );

    for (const p of procedures) {
        const program = programs[p.key];
        add(
            program.title,
            program.href,
            'Inscripciones',
            program.terms + ' anotar inscribir hijos hijo hija inscripción',
        );
    }

    add(
        'Teléfonos útiles',
        home.url() + '#contacto',
        'Atención al vecino',
        'whatsapp llamar contacto ayuda atención hablar consultas teléfono municipalidad',
    );
    add(
        'Servicio de sepelio San José',
        sepelio.url(),
        'Servicios',
        'fallecimiento familiar falleció funeral cobertura',
    );
    add(
        'Guía de Turismo',
        tourismGuideUrl,
        'Turismo',
        'lugares mapa agenda audioguías qué visitar',
    );
    add(
        'Parque Botánico',
        home.url() + '#parque-botanico',
        'Turismo',
        'entradas horarios comprar ubicación',
    );
    add(
        'Noticias municipales',
        news.url(),
        'Actualidad',
        'novedades información',
    );
    add(
        'Boletín Oficial',
        boletin.url(),
        'Gobierno abierto',
        'decretos ordenanzas resoluciones',
    );
    add(
        'Contrataciones públicas',
        procurements.url(),
        'Gobierno abierto',
        'licitación licitaciones concursos proveedores pliego compras',
    );
    add(
        'Gabinete y organigrama',
        cabinet.url(),
        'Gobierno abierto',
        'autoridades secretarías funcionarios',
    );

    for (const item of contacts) {
        if (item.whatsapp) {
            add(
                'WhatsApp de ' + item.title,
                'https://wa.me/' + item.whatsapp,
                'Contacto',
                'teléfono hablar llamar',
            );
        } else if (item.phone) {
            add(
                'Llamar a ' + item.title,
                'tel:+54' + item.phone.replace(/\D/g, ''),
                'Contacto',
                'teléfono hablar',
            );
        }
    }

    for (const type of directory.requests) {
        if (!type.subtypes.length) {
            add(
                type.name,
                requestForm.url(type.slug),
                'Mesa de Entrada',
                type.slug,
            );
        }

        for (const sub of type.subtypes) {
            add(
                sub.name,
                requestForm.url(type.slug, { query: { subtipo: sub.id } }),
                'Mesa de Entrada',
                [type.name, sub.slug, searchAliases[sub.slug]].join(' '),
            );
        }
    }

    return list;
}
export function CitizenSearch(props: CitizenProps) {
    const [query, setQuery] = useState('');
    const field = useRef<HTMLInputElement>(null);
    const site = useWebsite();
    const matches = query.trim()
        ? findServices(entries(props, phoneBook(site)), query)
        : [];

    return (
        <div
            className="relative w-full text-left text-municipal-navy"
            role="search"
        >
            <div className="flex min-h-14 items-center rounded-2xl border border-slate-200 bg-white px-4 shadow-sm focus-within:ring-4 focus-within:ring-sky-300">
                <Search className="mr-3 size-5 shrink-0 text-municipal-blue" />
                <input
                    ref={field}
                    type="text"
                    enterKeyHint="search"
                    autoComplete="off"
                    className="min-h-14 w-full min-w-0 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-500"
                    placeholder="Buscá un trámite o servicio"
                    aria-label="Buscar trámites y servicios"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                            setQuery('');
                        }

                        if (e.key === 'Enter' && matches.length) {
                            e.preventDefault();
                            document
                                .getElementById('primer-resultado')
                                ?.focus();
                        }
                    }}
                />
                {query && (
                    <button
                        type="button"
                        className="grid size-11 shrink-0 place-items-center"
                        aria-label="Borrar búsqueda"
                        onClick={() => {
                            setQuery('');
                            field.current?.focus();
                        }}
                    >
                        <X size={18} />
                    </button>
                )}
            </div>
            {query.trim() && (
                <section className="mt-2 max-h-[48dvh] overflow-y-auto rounded-2xl bg-white p-2 shadow-lg">
                    <p
                        role="status"
                        className="px-3 py-2 text-sm font-medium text-slate-600"
                    >
                        {matches.length
                            ? matches.length === 1
                                ? '1 resultado'
                                : matches.length + ' resultados'
                            : 'Sin resultados. Probá con otra palabra o pedí ayuda.'}
                    </p>
                    {matches.map((entry, i) => (
                        <a
                            id={i === 0 ? 'primer-resultado' : undefined}
                            key={entry.href + entry.title}
                            href={entry.href}
                            className="flex min-h-14 items-center justify-between gap-2 rounded-lg p-3 hover:bg-blue-50 focus:bg-blue-50"
                        >
                            <span>
                                <span className="block text-xs text-slate-500">
                                    {entry.group}
                                </span>
                                <span className="font-semibold">
                                    {entry.title}
                                </span>
                            </span>
                            <ArrowRight className="size-5 shrink-0" />
                        </a>
                    ))}
                    {!matches.length && (
                        <a
                            className="block p-3 font-semibold underline"
                            href={home.url() + '#contacto'}
                            onClick={() => setQuery('')}
                        >
                            Ver teléfonos útiles
                        </a>
                    )}
                </section>
            )}
        </div>
    );
}

export function CitizenHeader() {
    const [menu, setMenu] = useState(false);
    const configuredMenu = useWebsite().menu;
    const nav = [
        { id: 'tourism-guide', title: 'Turismo', url: tourismGuideUrl },
        ...configuredMenu.filter(
            ({ url }) => url?.replace(/\/$/, '') !== '/turismo',
        ),
    ];

    return (
        <header
            className="relative z-30 border-b border-slate-200 bg-white text-municipal-navy"
            onKeyDown={(e) => {
                if (e.key === 'Escape') {
                    setMenu(false);
                }
            }}
        >
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6 sm:py-3">
                <a href={home.url()} aria-label="Inicio">
                    <img
                        src="/assets/optimized/fme-04.png"
                        alt="Fray Municipalidad"
                        className="h-12 w-auto min-w-16 sm:h-14"
                    />
                </a>
                <nav
                    aria-label="Menú principal"
                    className={
                        (menu ? 'flex' : 'hidden') +
                        ' absolute inset-x-0 top-full max-h-[70dvh] flex-col divide-y divide-slate-100 overflow-y-auto bg-white px-5 shadow-xl lg:static lg:flex lg:flex-row lg:flex-wrap lg:justify-center lg:gap-x-5 lg:divide-none lg:p-0 lg:shadow-none'
                    }
                >
                    {nav.map(({ id, title: label, url: href }) => (
                        <a
                            className="py-3 text-sm font-semibold wrap-anywhere hover:underline"
                            key={id}
                            href={href ?? undefined}
                            onClick={() => setMenu(false)}
                        >
                            {label}
                        </a>
                    ))}
                </nav>
                <div className="flex shrink-0 items-center gap-2">
                    <a
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-50 px-4 text-sm font-semibold"
                        href={portal.url() + '#cuenta'}
                    >
                        <CircleUserRound size={19} />
                        Mi cuenta
                    </a>
                    <button
                        type="button"
                        className="grid size-11 place-items-center rounded-xl lg:hidden"
                        aria-label={menu ? 'Cerrar menú' : 'Abrir menú'}
                        aria-expanded={menu}
                        onClick={() => setMenu(!menu)}
                    >
                        {menu ? <X /> : <Menu />}
                    </button>
                </div>
            </div>
        </header>
    );
}

export function CitizenNav({ current }: { current?: 'home' | 'portal' }) {
    const modules = useCitizenModules();
    const links = [
        { label: 'Inicio', href: home.url(), icon: House, key: 'home' },
        {
            label: 'Trámites',
            href: portal.url(),
            icon: ClipboardList,
            key: 'portal',
        },
        {
            label: 'Seguimiento',
            href: home.url() + '#seguimiento',
            icon: FileSearch,
            key: 'track',
        },
        {
            label: 'Mi cuenta',
            href: portal.url() + '#cuenta',
            icon: CircleUserRound,
            key: 'account',
        },
    ].filter(
        (link) =>
            (modules.tracking && modules.home_tracking) || link.key !== 'track',
    );

    return (
        <nav
            aria-label="Navegación ciudadana"
            style={{
                gridTemplateColumns:
                    'repeat(' + links.length + ',minmax(0,1fr))',
            }}
            className="fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200 bg-white px-1 pb-[env(safe-area-inset-bottom)] text-slate-600 shadow-[0_-4px_14px_#123d670a] md:hidden"
        >
            {links.map(({ key, label, href, icon: Icon }) => (
                <a
                    key={key}
                    aria-current={key === current ? 'page' : undefined}
                    className="flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold aria-current:text-municipal-blue"
                    href={href}
                >
                    <Icon style={{ fill: 'none' }} size={21} />
                    {label}
                </a>
            ))}
        </nav>
    );
}
export function TrackingLinks({ hasLighting }: { hasLighting: boolean }) {
    return (
        <div className="grid gap-2 sm:grid-cols-2">
            {[
                [
                    hasLighting
                        ? 'Consultar reclamo de alumbrado'
                        : 'Consultar reclamo',
                    trackComplaint.url(),
                ],
                ['Consultar solicitud o expediente', trackRequest.url()],
            ].map(([label, href]) => (
                <a
                    key={label}
                    className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-municipal-navy hover:border-municipal-blue"
                    href={href}
                >
                    {label}
                    <ChevronRight className="size-5 shrink-0 text-municipal-blue" />
                </a>
            ))}
        </div>
    );
}

export function useMunicipalAnchor() {
    useEffect(() => {
        const id = window.location.hash.slice(1);

        if (id) {
            document.getElementById(id)?.scrollIntoView();
        }
    }, []);
}
