import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, IdCard, Printer } from 'lucide-react';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import CredentialCard from '@/components/colonies/credential-card';
import { Field } from '@/components/colonies/registration-form';
import { Button } from '@/components/ui/button';
import { index } from '@/routes/admin/colonies';

type Credential = ComponentProps<typeof CredentialCard>['record'] & {
    id: number;
};

const normalized = (value: string) =>
    value
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

export default function Credentials({
    year,
    locations,
    records,
}: {
    year: number;
    locations: Record<string, string>;
    records: Credential[];
}) {
    const [location, setLocation] = useState('');
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(
        () => new Set(records.map((record) => record.id)),
    );
    const normalizedQuery = normalized(query);
    const visible = records.filter(
        (record) =>
            (!location || record.location === location) &&
            (!normalizedQuery ||
                normalized(record.name).includes(normalizedQuery) ||
                record.dni.includes(normalizedQuery)),
    );
    const allVisibleSelected =
        visible.length > 0 &&
        visible.every((record) => selected.has(record.id));
    const batch = records.filter((record) => selected.has(record.id));
    const sheets = Array.from(
        { length: Math.ceil(batch.length / 8) },
        (_, sheet) => batch.slice(sheet * 8, (sheet + 1) * 8),
    );
    const availableLocations = Object.entries(locations).filter(([code]) =>
        records.some((record) => record.location === code),
    );

    function updateSelection(ids: number[], checked: boolean) {
        setSelected((previous) => {
            const next = new Set(previous);

            for (const id of ids) {
                if (checked) {
                    next.add(id);
                } else {
                    next.delete(id);
                }
            }

            return next;
        });
    }

    return (
        <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 print:max-w-none print:p-0">
            <Head title={'Credenciales de Colonias ' + year} />
            <style>
                {
                    '@page { size: A4 portrait; margin: 10mm; } @media print { .colony-credential-sheet { grid-template-columns: repeat(2, 90mm); grid-auto-rows: 60mm; gap: 4mm; break-inside: avoid; } .colony-credential-sheet:not(:last-child) { break-after: page; } }'
                }
            </style>
            <header className="mb-5 grid gap-5 rounded-2xl bg-[#103b51] p-5 text-white sm:p-7 print:hidden">
                <div className="grid gap-2">
                    <p className="flex items-center gap-2 text-sm font-medium text-emerald-100">
                        <IdCard className="size-4" aria-hidden="true" />{' '}
                        Colonias de Verano {year}
                    </p>
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                        Credenciales por lote
                    </h1>
                    <p className="text-sm text-slate-200">
                        Formato A4 con hasta 8 credenciales de 90 × 60 mm por
                        hoja.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        asChild
                        variant="ghost"
                        className="border border-white/35 text-white hover:bg-white/15 hover:text-white"
                    >
                        <Link href={index()}>
                            <ArrowLeft aria-hidden="true" /> Volver al panel
                        </Link>
                    </Button>
                    <Button
                        type="button"
                        className="bg-white text-[#103b51] hover:bg-emerald-50"
                        disabled={!batch.length}
                        onClick={() => window.print()}
                    >
                        <Printer aria-hidden="true" /> Imprimir o guardar PDF
                    </Button>
                </div>
            </header>
            {records.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    No hay inscripciones con estos filtros.
                </p>
            ) : (
                <section className="mb-6 grid gap-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5 print:hidden">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Buscar por nombre o DNI">
                            <input
                                type="search"
                                className="rounded-md border bg-background px-3 py-2"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                            />
                        </Field>
                        <Field label="Sede">
                            <select
                                aria-label="Sede"
                                className="rounded-md border bg-background px-3 py-2"
                                value={location}
                                onChange={(event) =>
                                    setLocation(event.target.value)
                                }
                            >
                                <option value="">
                                    Todas las sedes del listado
                                </option>
                                {availableLocations.map(([code, name]) => (
                                    <option key={code} value={code}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <p
                            role="status"
                            className="mr-auto rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                        >
                            {batch.length}{' '}
                            {batch.length === 1
                                ? 'credencial seleccionada'
                                : 'credenciales seleccionadas'}
                            {' · '}
                            {sheets.length}{' '}
                            {sheets.length === 1 ? 'hoja' : 'hojas'}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={!visible.length}
                            onClick={() =>
                                updateSelection(
                                    visible.map((record) => record.id),
                                    !allVisibleSelected,
                                )
                            }
                        >
                            {allVisibleSelected
                                ? 'Quitar selección visible'
                                : 'Seleccionar visibles'}
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={!batch.length}
                            onClick={() => setSelected(new Set())}
                        >
                            Limpiar selección
                        </Button>
                    </div>
                    {visible.length > 0 ? (
                        <ul className="grid max-h-64 gap-1.5 overflow-y-auto sm:grid-cols-2">
                            {visible.map((record) => (
                                <li key={record.id}>
                                    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted/50 has-checked:border-emerald-300 has-checked:bg-emerald-50/65 dark:has-checked:border-emerald-800 dark:has-checked:bg-emerald-950/50">
                                        <input
                                            className="size-4 shrink-0 accent-emerald-700"
                                            type="checkbox"
                                            checked={selected.has(record.id)}
                                            onChange={(event) =>
                                                updateSelection(
                                                    [record.id],
                                                    event.target.checked,
                                                )
                                            }
                                        />
                                        <span>
                                            {record.name} ·{' '}
                                            {locations[record.location]}
                                        </span>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            No hay coincidencias.
                        </p>
                    )}
                </section>
            )}
            {sheets.length > 0 && (
                <h2 className="mb-3 text-lg font-semibold tracking-tight print:hidden">
                    Vista previa de impresión
                </h2>
            )}
            <div className="grid gap-3 print:block">
                {sheets.map((sheet, page) => (
                    <div
                        key={page}
                        className="colony-credential-sheet grid gap-3 sm:grid-cols-2"
                    >
                        {sheet.map((record) => (
                            <CredentialCard
                                key={record.id}
                                record={record}
                                venue={locations[record.location]}
                                year={year}
                            />
                        ))}
                    </div>
                ))}
            </div>
        </main>
    );
}
