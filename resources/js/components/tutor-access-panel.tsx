import { Form, router } from '@inertiajs/react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import MiCatamarcaLogo from '@/components/mi-catamarca-logo';
import { login, logout } from '@/routes/citizen';
import type { RouteFormDefinition } from '@/wayfinder';

export const tutorActionClassName =
    'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-bold text-pine transition hover:bg-amber-200 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-pine disabled:opacity-50 sm:w-fit';

export function TutorAccessPanel({
    procedure,
    returnUrl,
    signedIn,
    miCatamarcaLogin,
    localLogin,
    description,
    instructions,
    children,
}: {
    procedure: 'escuela' | 'colonias' | 'talleres';
    returnUrl: string;
    signedIn: boolean;
    miCatamarcaLogin: boolean;
    localLogin?: RouteFormDefinition<'post'>;
    description?: string;
    instructions?: ReactNode;
    children?: ReactNode;
}) {
    return (
        <section
            aria-label={
                procedure === 'talleres'
                    ? 'Acceso ciudadano'
                    : 'Acceso para tutores'
            }
            className="z-10 m-4 self-center rounded-2xl border border-white/20 bg-white/10 p-5 text-white sm:m-7 sm:p-6"
        >
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
                <ShieldCheck size={21} aria-hidden="true" />
                {procedure === 'talleres'
                    ? 'Acceso ciudadano'
                    : 'Acceso para tutores'}
            </h2>
            {description && (
                <p className="mb-3 text-sm leading-relaxed text-white/85">
                    {description}
                </p>
            )}
            {children ??
                (signedIn ? (
                    <Form
                        {...logout.form()}
                        className="grid gap-3"
                        onSuccess={() => {
                            router.clearHistory();
                            router.visit(returnUrl, { replace: true });
                        }}
                    >
                        {({ processing }) => (
                            <>
                                <p className="text-sm leading-relaxed text-white/85">
                                    Cerrá tu sesión actual para ingresar con Mi
                                    Catamarca.
                                </p>
                                <button
                                    type="submit"
                                    className={tutorActionClassName}
                                    disabled={processing}
                                >
                                    Cerrar sesión
                                </button>
                            </>
                        )}
                    </Form>
                ) : miCatamarcaLogin ? (
                    <a
                        href={login.url({ query: { tramite: procedure } })}
                        className={tutorActionClassName}
                    >
                        <MiCatamarcaLogo />
                        Ingresar con Mi Catamarca
                        <ArrowRight size={19} aria-hidden="true" />
                    </a>
                ) : localLogin ? (
                    <Form {...localLogin} className="grid gap-3">
                        {({ processing, errors }) => (
                            <>
                                <p className="text-sm text-white/90">
                                    {procedure === 'talleres'
                                        ? 'Probá el recorrido como adulto o como responsable de un menor.'
                                        : 'Acceso de prueba para el tutor autorizado.'}
                                </p>
                                {Object.entries(errors).map(
                                    ([field, message]) => (
                                        <InputError
                                            key={field}
                                            message={message}
                                            role="alert"
                                            className="text-red-100"
                                        />
                                    ),
                                )}
                                <button
                                    type="submit"
                                    className={tutorActionClassName}
                                    disabled={processing}
                                >
                                    {procedure === 'talleres'
                                        ? 'Probar inscripción'
                                        : 'Probar como tutor'}
                                    <ArrowRight size={19} aria-hidden="true" />
                                </button>
                            </>
                        )}
                    </Form>
                ) : (
                    <p className="text-sm leading-relaxed text-white/85">
                        El acceso en línea estará disponible cuando se habilite
                        Mi Catamarca.
                    </p>
                ))}
            {instructions}
        </section>
    );
}
