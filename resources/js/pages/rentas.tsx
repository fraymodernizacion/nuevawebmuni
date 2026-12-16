import { payment } from '@/components/citizen-navigation';
import {
    ServicePage,
    SiteCards,
    actionStyle,
    subheading,
} from '@/components/website';
import { useWebsite } from '@/lib/website';

export default function Rentas() {
    const site = useWebsite(),
        intro = site.taxIntro[0];

    return (
        <ServicePage
            intro={intro}
            contacts={site.rentasContact}
            actions={
                <>
                    <a className={actionStyle} href={payment}>
                        Consultar deuda y pagar
                    </a>
                    <a className={actionStyle} href="#vencimientos">
                        Vencimientos
                    </a>
                    <a className={actionStyle} href="#normativa">
                        Normativa
                    </a>
                    {intro.url && (
                        <a className={actionStyle} href={intro.url}>
                            Empadronamiento de contribuyentes
                        </a>
                    )}
                </>
            }
        >
            <section id="vencimientos" className="grid scroll-mt-5 gap-3">
                <h2 className={subheading}>{intro.year}</h2>
                {!site.taxes.length && (
                    <p>Consultá los vencimientos con Rentas.</p>
                )}
                {site.taxes.map((tax) => (
                    <details
                        key={tax.id}
                        className="rounded-2xl border border-slate-200 bg-white px-4"
                    >
                        <summary className="cursor-pointer py-4 font-semibold">
                            {tax.title}
                        </summary>
                        <div className="divide-y divide-slate-100">
                            {tax.dates?.split('\n').map((line, i) => (
                                <p className="py-2 text-sm font-medium" key={i}>
                                    {line}
                                </p>
                            ))}
                        </div>
                        <p className="pt-2 pb-4 text-sm whitespace-pre-line text-slate-600">
                            {tax.text}
                        </p>
                    </details>
                ))}
            </section>
            <section id="normativa" className="grid scroll-mt-5 gap-3">
                <h2 className={subheading}>Legislación tributaria</h2>
                <SiteCards items={site.laws} />
            </section>
        </ServicePage>
    );
}
