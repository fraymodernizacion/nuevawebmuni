import { Form, Link, router } from '@inertiajs/react';
import { ArrowUpRight, BookOpen, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { logout } from '@/routes';
import { portal } from '@/routes/citizen';
import { index as educationIndex } from '@/routes/education';

export function Portal({
    children,
    signedIn = false,
}: {
    children: ReactNode;
    signedIn?: boolean;
}) {
    return (
        <div className="school-portal flex min-h-screen flex-col bg-paper text-pine">
            <header className="border-b border-pine/12 bg-white">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
                    <Link
                        href={educationIndex()}
                        className="flex items-center gap-3"
                    >
                        <span className="grid size-11 place-items-center rounded-xl bg-pine text-white">
                            <BookOpen size={22} aria-hidden="true" />
                        </span>
                        <span>
                            <span className="block text-[17px] leading-tight font-extrabold">
                                Escuela Municipal
                            </span>
                            <span className="block text-xs text-pine/75">
                                Fray Mamerto Esquiú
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
            <footer className="border-t border-pine/12 bg-white">
                <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-4 text-sm text-pine/75 sm:px-8">
                    <img
                        src="/assets/optimized/fme-04.png"
                        alt=""
                        className="max-h-12 w-24 object-contain object-left"
                    />
                    <span>Municipalidad de Fray Mamerto Esquiú</span>
                </div>
            </footer>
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
