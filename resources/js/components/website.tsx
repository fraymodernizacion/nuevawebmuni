import { Head } from '@inertiajs/react';
import { ArrowUpRight, Mail, MessageCircle, Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    CitizenHeader,
    CitizenNav,
    useMunicipalAnchor,
} from '@/components/citizen-navigation';
import { useWebsite } from '@/lib/website';
import type { SiteItem } from '@/lib/website';

export const actionStyle =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-municipal-navy px-4 py-3 text-sm font-semibold text-white hover:bg-municipal-blue';
export const subheading =
    'text-xl font-bold tracking-tight text-municipal-navy sm:text-2xl';

export function SiteFooter() {
    const site = useWebsite();

    return (
        <footer className="bg-municipal-navy text-white">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 pt-7 pb-[calc(6rem+env(safe-area-inset-bottom))] text-sm md:pb-7">
                {site.footer.map((item) => (
                    <div key={item.id} className="min-w-0 wrap-anywhere">
                        {item.url ? (
                            <a
                                href={item.url}
                                className="inline-flex min-h-11 items-center gap-1 hover:underline"
                            >
                                {item.title}
                                <ArrowUpRight size={14} />
                            </a>
                        ) : (
                            <strong>{item.title}</strong>
                        )}
                        {item.text && (
                            <p className="mt-1 whitespace-pre-line">
                                {item.text}
                            </p>
                        )}
                    </div>
                ))}
            </div>
        </footer>
    );
}
export function Notices() {
    const site = useWebsite();

    return site.alerts.map((item) => (
        <aside
            key={item.id}
            className={
                item.level === 'urgent'
                    ? 'bg-red-100 text-red-950'
                    : item.level === 'warning'
                      ? 'bg-amber-100 text-amber-950'
                      : 'bg-sky-100 text-sky-950'
            }
        >
            <div className="mx-auto max-w-6xl px-4 py-3 text-sm wrap-anywhere sm:px-6">
                <strong>{item.title}</strong>
                {item.text && (
                    <p className="whitespace-pre-line">{item.text}</p>
                )}
                {item.url && (
                    <a
                        className="inline-block py-2 font-semibold underline"
                        href={item.url}
                    >
                        Más información
                    </a>
                )}
            </div>
        </aside>
    ));
}
export function ContactCard({ item }: { item: SiteItem }) {
    return (
        <article className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm wrap-anywhere">
            <div>
                <h3 className="text-base font-bold">{item.title}</h3>
                {item.text && (
                    <p className="mt-1 whitespace-pre-line">{item.text}</p>
                )}
                {item.hours && <p className="mt-1 font-medium">{item.hours}</p>}
                <div className="flex flex-wrap gap-x-3">
                    {item.phone && (
                        <a
                            className="inline-flex min-h-11 items-center gap-2 underline"
                            href={'tel:+54' + item.phone.replace(/\D/g, '')}
                        >
                            <Phone size={15} />
                            {item.phone}
                        </a>
                    )}
                    {item.email && (
                        <a
                            className="inline-flex min-h-11 min-w-0 items-center gap-2 underline"
                            href={'mailto:' + item.email}
                        >
                            <Mail size={15} />
                            {item.email}
                        </a>
                    )}
                </div>
            </div>
            {item.whatsapp && (
                <a
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-50 px-3 font-semibold text-teal-900"
                    aria-label={'WhatsApp de ' + item.title}
                    href={'https://wa.me/' + item.whatsapp}
                >
                    <MessageCircle size={17} />
                    WhatsApp
                </a>
            )}
        </article>
    );
}
export function SiteCards({ items }: { items: SiteItem[] }) {
    return (
        <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
            {items.map((item) => {
                const card = (
                    <>
                        {item.image && (
                            <img
                                src={item.image}
                                alt=""
                                loading="lazy"
                                className="max-h-80 w-full bg-slate-100 object-contain"
                            />
                        )}
                        <div className="grid gap-2 p-4">
                            <h3 className="flex items-start justify-between gap-2 font-bold wrap-anywhere">
                                {item.title}
                                {item.url && (
                                    <ArrowUpRight
                                        size={18}
                                        className="shrink-0"
                                    />
                                )}
                            </h3>
                            {item.price && (
                                <p className="text-xl font-bold">
                                    {item.price}
                                </p>
                            )}
                            {item.text && (
                                <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">
                                    {item.text}
                                </p>
                            )}
                        </div>
                    </>
                );
                const style =
                    'overflow-hidden rounded-2xl border border-slate-200 bg-white';

                return item.url ? (
                    <a
                        key={item.id}
                        className={style + ' hover:border-municipal-blue'}
                        href={item.url}
                    >
                        {card}
                    </a>
                ) : (
                    <article key={item.id} className={style}>
                        {card}
                    </article>
                );
            })}
        </div>
    );
}
export function ServicePage({
    intro,
    contacts = [],
    actions,
    children,
}: {
    intro: Pick<SiteItem, 'title' | 'text'>;
    contacts?: SiteItem[];
    actions?: ReactNode;
    children: ReactNode;
}) {
    useMunicipalAnchor();

    return (
        <div className="min-h-screen bg-[#f5f8fb] text-municipal-navy [color-scheme:light]">
            <Head title={intro.title}>
                {intro.text && <meta name="description" content={intro.text} />}
            </Head>
            <CitizenHeader />
            <Notices />
            <main id="top">
                <div className="bg-municipal-navy text-white">
                    <div className="mx-auto grid max-w-6xl gap-3 px-4 py-8 sm:px-6 sm:py-12">
                        <span className="flex items-center gap-2 text-xs font-semibold tracking-widest uppercase">
                            <span className="h-1 w-6 rounded-full bg-lime-400" />
                            Fray Mamerto Esquiú
                        </span>
                        <h1 className="text-3xl font-bold tracking-tight wrap-anywhere sm:text-5xl">
                            {intro.title}
                        </h1>
                        {intro.text && (
                            <p className="max-w-2xl leading-relaxed whitespace-pre-line">
                                {intro.text}
                            </p>
                        )}
                    </div>
                </div>
                <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 wrap-anywhere sm:px-6 sm:py-9">
                    {actions && (
                        <div className="flex flex-wrap gap-2">{actions}</div>
                    )}
                    {contacts.map((item) => (
                        <ContactCard key={item.id} item={item} />
                    ))}
                    {children}
                </div>
            </main>
            <SiteFooter />
            <CitizenNav />
        </div>
    );
}

export const panelStyle =
    'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5';
const fieldStyle =
    'min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-municipal-navy focus:ring-2 focus:ring-municipal-blue';

export function ArchiveFilters({
    years,
    year,
    onYear,
    query,
    onQuery,
    search,
    states,
    status,
    onStatus,
}: {
    years: string[];
    year: string;
    onYear: (year: string) => void;
    query: string;
    onQuery: (query: string) => void;
    search: string;
} & (
    | { states?: never; status?: never; onStatus?: never }
    | { states: string[]; status: string; onStatus: (status: string) => void }
)) {
    return (
        <div
            className={
                panelStyle +
                ' flex flex-wrap items-end gap-3 text-sm font-semibold'
            }
        >
            <label className="grid min-w-0 grow basis-72 gap-2">
                Buscar
                <input
                    type="search"
                    placeholder={search}
                    value={query}
                    onChange={(e) => onQuery(e.target.value)}
                    className={fieldStyle + ' font-normal'}
                />
            </label>
            <label className="grid min-w-0 grow basis-24 gap-2">
                Año
                <select
                    value={year}
                    onChange={(e) => onYear(e.target.value)}
                    className={fieldStyle}
                >
                    {years.map((y) => (
                        <option key={y}>{y}</option>
                    ))}
                </select>
            </label>
            {states && (
                <label className="grid min-w-0 grow basis-52 gap-2">
                    Estado
                    <select
                        className={fieldStyle}
                        value={status}
                        onChange={(e) => onStatus(e.target.value)}
                    >
                        <option value="">Todos los estados</option>
                        {states.map((s) => (
                            <option key={s}>{s}</option>
                        ))}
                    </select>
                </label>
            )}
        </div>
    );
}
