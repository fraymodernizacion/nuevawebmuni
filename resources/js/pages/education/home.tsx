import { Form, Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    ClipboardList,
    CreditCard,
    GraduationCap,
    ShieldCheck,
} from 'lucide-react';
import { DebtHelp, Errors, Portal } from '@/components/education/Portal';
import MiCatamarcaLogo from '@/components/mi-catamarca-logo';
import { login as citizenLogin, logout } from '@/routes/citizen';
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
                <div className="m-4 self-center rounded-2xl border border-white/20 bg-white/10 p-5 sm:m-7 sm:p-6">
                    <div className="mb-4 flex items-center gap-2 font-bold">
                        <ShieldCheck size={21} aria-hidden="true" /> Acceso para
                        tutores
                    </div>
                    {canEnroll ? (
                        <Link
                            href={enrollment()}
                            className="button bg-gold text-pine hover:bg-amber-200"
                        >
                            Mis inscripciones{' '}
                            <ArrowRight size={19} aria-hidden="true" />
                        </Link>
                    ) : signedIn ? (
                        <Form
                            {...logout.form()}
                            className="grid gap-3"
                            onSuccess={() => {
                                router.clearHistory();
                                router.visit(schoolIndex.url(), {
                                    replace: true,
                                });
                            }}
                        >
                            <p className="text-sm leading-relaxed text-white/85">
                                Cerrá tu sesión actual para ingresar como tutor.
                            </p>
                            <button
                                type="submit"
                                className="inline-flex min-h-11 w-fit items-center rounded-lg border border-white/45 px-4 font-bold text-white hover:bg-white/10"
                            >
                                Cerrar sesión
                            </button>
                        </Form>
                    ) : miCatamarcaLogin ? (
                        <a
                            href={citizenLogin.url({
                                query: { tramite: 'escuela' },
                            })}
                            className="button bg-gold text-pine hover:bg-amber-200"
                        >
                            <MiCatamarcaLogo />
                            Ingresar con Mi Catamarca
                            <ArrowRight size={19} aria-hidden="true" />
                        </a>
                    ) : localLogin ? (
                        <Form {...login.form()} className="grid gap-3">
                            {({ processing, errors }) => (
                                <>
                                    <p className="text-sm text-white/90">
                                        Acceso de prueba para el tutor
                                        autorizado.
                                    </p>
                                    <Errors errors={errors} />
                                    <button
                                        disabled={processing}
                                        className="inline-flex min-h-11 items-center justify-between rounded-lg bg-gold px-4 font-bold text-pine hover:bg-amber-200"
                                    >
                                        Probar como tutor{' '}
                                        <ArrowRight
                                            size={19}
                                            aria-hidden="true"
                                        />
                                    </button>
                                </>
                            )}
                        </Form>
                    ) : (
                        <p className="text-sm leading-relaxed text-white/85">
                            El acceso en línea estará disponible cuando la
                            integración con Mi Catamarca esté habilitada.
                        </p>
                    )}
                </div>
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
                                dateTime="2026-12-14"
                                className="rounded-md bg-paper px-2.5 py-1 text-sm font-bold"
                            >
                                14 dic 2026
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
