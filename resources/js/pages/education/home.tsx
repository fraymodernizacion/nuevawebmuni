import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    ClipboardList,
    CreditCard,
    GraduationCap,
} from 'lucide-react';
import { DebtHelp, Portal } from '@/components/education/Portal';
import {
    TutorAccessPanel,
    tutorActionClassName,
} from '@/components/tutor-access-panel';
import { index as schoolIndex, localLogin as login } from '@/routes/education';
import { index as enrollment } from '@/routes/education/enrollment';

export default function Home({
    localLogin,
    miCatamarcaLogin,
    canEnroll,
    signedIn,
    preOpen,
    paymentOpen,
}: {
    localLogin: boolean;
    miCatamarcaLogin: boolean;
    canEnroll: boolean;
    signedIn: boolean;
    preOpen: boolean;
    paymentOpen: boolean;
}) {
    return (
        <Portal signedIn={canEnroll}>
            <Head title="Inscripción 2027" />
            <section className="relative isolate grid overflow-hidden rounded-3xl bg-pine text-white lg:grid-cols-[1.5fr_1fr]">
                <div
                    className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#34735e,transparent_65%)]"
                    aria-hidden="true"
                />
                <div className="px-6 py-10 sm:px-10 sm:py-13">
                    <p className="flex items-center gap-2 text-sm font-bold text-gold">
                        <GraduationCap size={21} aria-hidden="true" /> Escuela
                        Municipal
                    </p>
                    <h1 className="mt-4 max-w-xl text-4xl leading-[.98] font-extrabold tracking-tight sm:text-6xl">
                        Inscripción
                        <br />
                        escolar 2027
                    </h1>
                    <p className="mt-6 max-w-md text-lg leading-relaxed text-white/85">
                        Iniciá una inscripción o retomá el trámite para el
                        próximo ciclo lectivo.
                    </p>
                </div>
                <TutorAccessPanel
                    procedure="escuela"
                    returnUrl={schoolIndex.url()}
                    signedIn={signedIn}
                    miCatamarcaLogin={miCatamarcaLogin}
                    localLogin={localLogin ? login.form() : undefined}
                >
                    {canEnroll ? (
                        <Link
                            href={enrollment()}
                            className={tutorActionClassName}
                        >
                            Mis inscripciones{' '}
                            <ArrowRight size={19} aria-hidden="true" />
                        </Link>
                    ) : null}
                </TutorAccessPanel>
            </section>

            <section className="mt-7" aria-labelledby="dates">
                <h2
                    id="dates"
                    className="mb-4 flex items-center gap-2 text-2xl font-extrabold"
                >
                    <CalendarDays size={23} aria-hidden="true" /> Fechas de
                    inscripción
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                    <article className="panel">
                        <div className="flex items-center justify-between gap-3">
                            <ClipboardList
                                className="text-leaf"
                                size={25}
                                aria-hidden="true"
                            />
                            <time
                                dateTime="2026-12-04"
                                className="rounded-md bg-paper px-2.5 py-1 text-sm font-bold"
                            >
                                4 dic 2026
                            </time>
                        </div>
                        <h3 className="mt-3 text-xl font-bold">
                            Preinscripción
                        </h3>
                        <p className="mt-1 text-pine/80">
                            Adjuntá el Libre Deuda 2026. Si el DNI del
                            ingresante todavía no figura en Rentas, la
                            inscripción se hace de manera presencial.
                        </p>
                        {preOpen && (
                            <p className="mt-3 text-sm font-bold text-leaf">
                                Etapa habilitada
                            </p>
                        )}
                    </article>
                    <article className="panel">
                        <div className="flex items-center justify-between gap-3">
                            <CreditCard
                                className="text-leaf"
                                size={25}
                                aria-hidden="true"
                            />
                            <time
                                dateTime="2027-02-15T00:00:00-03:00"
                                className="rounded-md bg-paper px-2.5 py-1 text-sm font-bold"
                            >
                                15 feb 2027 · 00:00
                            </time>
                        </div>
                        <h3 className="mt-3 text-xl font-bold">
                            Pago y elección de modalidad
                        </h3>
                        <p className="mt-1 text-pine/80">
                            Adjuntá el comprobante de pago. En 1.º año de
                            secundaria se habilita la elección por orden de
                            confirmación, con 25 cupos por modalidad.
                        </p>
                        {paymentOpen && (
                            <p className="mt-3 text-sm font-bold text-leaf">
                                Etapa habilitada
                            </p>
                        )}
                    </article>
                </div>
            </section>
            <div className="mt-5">
                <DebtHelp />
            </div>
        </Portal>
    );
}
