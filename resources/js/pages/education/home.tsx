import { Head, Link } from '@inertiajs/react';
import { ArrowRight, GraduationCap } from 'lucide-react';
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
}: {
    localLogin: boolean;
    miCatamarcaLogin: boolean;
    canEnroll: boolean;
    signedIn: boolean;
}) {
    return (
        <Portal signedIn={canEnroll}>
            <Head title="PRE INSCRIPCIÓN 2027" />
            <section className="relative isolate grid overflow-hidden rounded-3xl bg-pine text-white lg:grid-cols-[1.5fr_1fr]">
                <div
                    className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#34735e,transparent_65%)]"
                    aria-hidden="true"
                />
                <div className="px-6 py-10 sm:px-10 sm:py-13">
                    <p className="flex items-center gap-2 text-sm font-bold text-gold">
                        <GraduationCap size={21} aria-hidden="true" /> Escuela
                        Municipal N.º 1 “Fray Mamerto Esquiú”
                    </p>
                    <h1 className="mt-4 max-w-xl text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
                        PRE INSCRIPCIÓN
                        <br />
                        escolar 2027
                    </h1>
                    <p className="mt-6 max-w-md text-lg leading-relaxed text-white/85">
                        Iniciá la pre inscripción para el próximo ciclo lectivo.
                        Tendrás que adjuntar el libre deuda 2026.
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
                            Mis PRE INSCRIPCIONES{' '}
                            <ArrowRight size={19} aria-hidden="true" />
                        </Link>
                    ) : null}
                </TutorAccessPanel>
            </section>

            <div className="mt-5">
                <DebtHelp />
            </div>
        </Portal>
    );
}
