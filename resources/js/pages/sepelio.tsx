import { payment } from '@/components/citizen-navigation';
import {
    ServicePage,
    SiteCards,
    actionStyle,
    subheading,
} from '@/components/website';
import { useWebsite } from '@/lib/website';
export default function Sepelio() {
    const site = useWebsite(),
        intro = site.funeral[0];

    return (
        <ServicePage
            intro={intro}
            contacts={site.sepelioContact}
            actions={
                <>
                    <a className={actionStyle} href="#planes">
                        Planes y tarifas
                    </a>
                    <a className={actionStyle} href="#requisitos">
                        Requisitos
                    </a>
                    <a className={actionStyle} href="#pago">
                        Cómo abonar
                    </a>
                </>
            }
        >
            <section className="grid gap-3" id="planes">
                <h2 className={subheading}>Planes y tarifas</h2>
                <SiteCards items={site.plans} />
            </section>
            <section className="grid gap-3" id="requisitos">
                <h2 className={subheading}>Información para afiliarte</h2>
                <SiteCards items={site.requirements} />
            </section>
            <section className="grid justify-items-start gap-3" id="pago">
                <h2 className={subheading}>Cómo abonar el servicio</h2>
                <p className="leading-8 whitespace-pre-line">{intro.payment}</p>
                <a href={payment} className={actionStyle}>
                    Abonar servicio
                </a>
            </section>
            <section className="grid gap-3">
                <h2 className={subheading}>Sala Velatoria San José</h2>
                <iframe
                    loading="lazy"
                    title="Ubicación de la Sala Velatoria San José"
                    className="h-72 w-full rounded-2xl"
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3559.073014702378!2d-65.695300353856!3d-28.386838371978662!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94242571fb2fade7%3A0x7ca8de588cb89432!2sSala%20Velatoria%20San%20Jos%C3%A9!5e0!3m2!1ses!2sar!4v1785420003935!5m2!1ses!2sar"
                />
            </section>
        </ServicePage>
    );
}
