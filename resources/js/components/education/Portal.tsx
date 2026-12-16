import { Form, Link, router } from '@inertiajs/react';
import { ArrowUpRight, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { CitizenHeader } from '@/components/citizen-navigation';
import { SiteFooter, Notices } from '@/components/website';
import { logout, portal } from '@/routes/citizen';
import { index as educationIndex } from '@/routes/education';

export function Portal({
    children,
    signedIn = false,
}: {
    children: ReactNode;
    signedIn?: boolean;
}) {
    return (
        <div className="school-portal flex min-h-screen flex-col bg-paper text-pine [--color-gold:#b4e660] [--color-leaf:#165a94] [--color-paper:#f5f8fb] [--color-pine:var(--color-municipal-navy)]">
            <div className="print:hidden">
                <CitizenHeader />
                <Notices />
            </div>
            <header className="border-b border-pine/12 bg-white">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
                    <Link
                        href={educationIndex()}
                        className="flex items-center gap-3"
                    >
                        <span className="relative size-16 shrink-0 overflow-hidden rounded-full">
                            <img
                                src="/assets/escuela-municipal-1.png"
                                alt=""
                                className="absolute -top-[30%] -left-[40%] w-[173%] max-w-none"
                            />
                        </span>
                        <span>
                            <span className="block text-[17px] leading-tight font-extrabold">
                                Escuela Municipal N.º 1
                            </span>
                            <span className="block text-sm text-pine/75">
                                “Fray Mamerto Esquiú”
                            </span>
                        </span>
                    </Link>
                    <div className="flex flex-wrap items-center gap-4">
                        <a
                            className="flex items-center gap-1 text-sm font-bold text-leaf hover:underline"
                            href={portal.url()}
                        >
                            Portal de Trámites{' '}
                            <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                        {signedIn && (
                            <Form
                                {...logout.form()}
                                onSuccess={() => router.clearHistory()}
                            >
                                <button
                                    type="submit"
                                    className="button-outline"
                                >
                                    <LogOut size={16} aria-hidden="true" />{' '}
                                    Cerrar sesión
                                </button>
                            </Form>
                        )}
                    </div>
                </div>
            </header>
            <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 sm:px-8 sm:py-10">
                {children}
            </main>
            <SiteFooter />
        </div>
    );
}

export function DebtHelp() {
    return (
        <details className="rounded-xl border border-pine/15 bg-paper px-4 py-3">
            <summary className="cursor-pointer font-bold text-leaf">
                Cómo obtener el Libre Deuda 2026
            </summary>
            <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-pine/80">
                <li>
                    <a
                        href="https://municipalidad.com/fray/deuda"
                        className="font-bold underline"
                    >
                        Portal de Rentas
                    </a>
                    . Usá el DNI del alumno como número de cuenta.
                </li>
                <li>
                    <a
                        href="https://wa.me/5493834586744"
                        className="font-bold underline"
                    >
                        WhatsApp de Rentas
                    </a>{' '}
                    · 383 458 6744.
                </li>
                <li>
                    También podés solicitarlo en la Oficina de Hacienda
                    Municipal.
                </li>
            </ul>
        </details>
    );
}

export function Errors({
    errors,
}: {
    errors: Record<string, string | undefined>;
}) {
    const messages = Object.values(errors);

    return (
        messages.length > 0 && (
            <ul
                role="alert"
                className="grid gap-1 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800"
            >
                {messages.map((message, index) => (
                    <li key={index}>{message}</li>
                ))}
            </ul>
        )
    );
}
