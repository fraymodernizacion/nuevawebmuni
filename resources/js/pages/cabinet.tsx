import { ChevronDown, Mail } from 'lucide-react';
import {
    ServicePage,
    panelStyle,
    subheading,
    actionStyle,
} from '@/components/website';
import type { Area } from '@/pages/admin/organization';

export default function Cabinet({ areas }: { areas: Area[] }) {
    const main = areas.find((area) => area.featured);
    const team = areas.filter((area) => !area.featured && area.photo);

    return (
        <ServicePage
            intro={{
                title: 'Gabinete municipal',
                text: 'Conocé a las autoridades, consultá el organigrama y encontrá el contacto de cada área.',
            }}
            actions={
                areas.length > 0 && (
                    <a className={actionStyle} href="#organigrama">
                        Ver organigrama <ChevronDown size={17} aria-hidden />
                    </a>
                )
            }
        >
            {!areas.length && (
                <p className={panelStyle}>Todavía no hay áreas publicadas.</p>
            )}
            {main && (
                <section
                    className={
                        panelStyle +
                        ' flex flex-col items-center gap-5 sm:flex-row'
                    }
                >
                    {main.photo && (
                        <img
                            className="aspect-square w-full max-w-sm shrink-0 rounded-2xl object-cover object-top sm:size-48"
                            alt=""
                            src={main.photo}
                        />
                    )}
                    <div className="grid gap-2 text-center sm:text-left">
                        <p className="text-sm font-semibold text-municipal-blue">
                            {main.name} · {main.people[0]?.position}
                        </p>
                        <h2 className={subheading}>{main.people[0]?.name}</h2>
                        <p className="leading-relaxed whitespace-pre-line">
                            {main.description}
                        </p>
                    </div>
                </section>
            )}
            {team.length > 0 && (
                <section className="grid gap-4">
                    <h2 className={subheading}>Equipo de gestión</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {team.map((area) => (
                            <article
                                key={area.id}
                                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                            >
                                <img
                                    src={area.photo ?? undefined}
                                    loading="lazy"
                                    alt=""
                                    className="aspect-square w-full object-cover object-top"
                                />
                                <div className="grid gap-1 p-3 sm:p-4">
                                    <h3 className="text-sm font-bold sm:text-lg">
                                        {area.people[0]?.name}
                                    </h3>
                                    <p className="text-xs text-slate-600 sm:text-sm">
                                        {area.name}
                                    </p>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            )}
            {areas.length > 0 && (
                <section id="organigrama" className="grid scroll-mt-24 gap-3">
                    <h2 className={subheading}>Organigrama</h2>
                    {areas.map((area) => (
                        <details
                            key={area.id}
                            open
                            className="group rounded-2xl border border-slate-200 bg-white shadow-sm"
                        >
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-2xl p-4 font-bold hover:bg-slate-50 sm:text-lg [&::-webkit-details-marker]:hidden">
                                {area.name}
                                <ChevronDown
                                    aria-hidden
                                    size={20}
                                    className="shrink-0 group-open:rotate-180"
                                />
                            </summary>
                            {!area.featured && area.description && (
                                <p className="px-4 pb-3 whitespace-pre-line">
                                    {area.description}
                                </p>
                            )}
                            <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
                                {area.people.map((person, i) => (
                                    <article
                                        key={i}
                                        className="rounded-xl bg-slate-50 p-3 first:col-span-full first:bg-blue-50"
                                    >
                                        <h3 className="font-bold">
                                            {person.name}
                                        </h3>
                                        <p className="text-sm text-slate-600">
                                            {person.position}
                                        </p>
                                        {person.email && (
                                            <a
                                                className="inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-semibold underline underline-offset-4"
                                                href={'mailto:' + person.email}
                                            >
                                                <Mail
                                                    size={16}
                                                    className="shrink-0"
                                                    aria-hidden
                                                />
                                                <span>{person.email}</span>
                                            </a>
                                        )}
                                    </article>
                                ))}
                            </div>
                        </details>
                    ))}
                </section>
            )}
        </ServicePage>
    );
}
