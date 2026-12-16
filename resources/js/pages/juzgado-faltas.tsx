import { payment } from '@/components/citizen-navigation';
import {
    ServicePage,
    SiteCards,
    actionStyle,
    subheading,
} from '@/components/website';
import { useWebsite } from '@/lib/website';

export default function JuzgadoFaltas() {
    const site = useWebsite(),
        intro = site.court[0];

    return (
        <ServicePage
            intro={intro}
            contacts={site.juzgadoContact}
            actions={
                <>
                    <a className={actionStyle} href="#pagos">
                        Cómo pagar una multa
                    </a>
                    {intro.debt && (
                        <a className={actionStyle} href="#libre-deuda">
                            Libre deuda
                        </a>
                    )}
                    {intro.url && (
                        <a className={actionStyle} href={intro.url}>
                            Ver ubicación
                        </a>
                    )}
                </>
            }
        >
            <section
                id="pagos"
                className="grid scroll-mt-5 justify-items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
                <h2 className={subheading}>Cómo pagar una multa</h2>
                <p className="leading-8 whitespace-pre-line">{intro.payment}</p>
                <a href={payment} className={actionStyle}>
                    Consulta y pago de multas
                </a>
            </section>
            {intro.debt && (
                <section id="libre-deuda" className="grid gap-3">
                    <h2 className={subheading}>
                        Libre deuda de infracciones municipal
                    </h2>
                    <p className="whitespace-pre-line">{intro.debt}</p>
                </section>
            )}
            {[
                ['offences', 'Infracciones en las que interviene'],
                ['process', 'Cómo continúa una infracción'],
                ['staff', 'Autoridades del área'],
            ].map(
                ([key, label]) =>
                    site[key].length > 0 && (
                        <section className="grid gap-3" key={key}>
                            <h2 className={subheading}>{label}</h2>
                            <SiteCards items={site[key]} />
                        </section>
                    ),
            )}
        </ServicePage>
    );
}
