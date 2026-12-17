import { useForm } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, FileUp } from 'lucide-react';
import { useState } from 'react';
import {
    PublicationPanel,
    PublishActions,
} from '@/components/publication-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { boletin } from '@/routes';
import { store, update } from '@/routes/admin/bulletins';

type Issue = {
    id: number;
    number: string;
    title: string | null;
    issued_on: string;
    published: boolean;
    href: string;
};
const months = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
];

function editionNumber(period: string) {
    return period.split('-').reverse().join('-');
}

export default function Bulletins({
    bulletins,
    currentPeriod,
}: {
    bulletins: Issue[];
    currentPeriod: string;
}) {
    return (
        <PublicationPanel
            title="Boletín Oficial"
            url={boletin.url()}
            add="Nuevo boletín"
            edit="Editar boletín"
            items={bulletins}
            describe={(item) => ({
                name: 'N.º ' + item.number,
                detail: [
                    item.issued_on.slice(0, 7).split('-').reverse().join('/'),
                    item.title,
                ]
                    .filter(Boolean)
                    .join(' · '),
                pdf: item.href,
            })}
            editor={(issue, close) => (
                <Editor
                    issue={issue}
                    currentPeriod={currentPeriod}
                    close={close}
                />
            )}
        />
    );
}
function Editor({
    issue,
    currentPeriod,
    close,
}: {
    issue: Issue | null;
    currentPeriod: string;
    close: () => void;
}) {
    const [customNumber, setCustomNumber] = useState(!!issue);
    const form = useForm({
        number: issue?.number ?? editionNumber(currentPeriod),
        title: issue?.title ?? '',
        period: issue?.issued_on.slice(0, 7) ?? currentPeriod,
        pdf: null as File | null,
        published: issue?.published ?? false,
    });

    const [year, month] = form.data.period.split('-').map(Number);

    function changePeriod(period: string) {
        form.setData({
            ...form.data,
            period,
            number: customNumber ? form.data.number : editionNumber(period),
        });

        if (!customNumber) {
            form.clearErrors('number');
        }
    }

    return (
        <form
            className="grid gap-4 text-sm"
            onSubmit={(e) => {
                e.preventDefault();
                form.transform(({ period, ...data }) => ({
                    ...data,
                    issued_on:
                        issue?.issued_on.slice(0, 7) === period
                            ? issue.issued_on
                            : period + '-01',
                    _method: issue ? 'patch' : 'post',
                }));
                form.post(issue ? update.url(issue.id) : store.url(), {
                    preserveScroll: true,
                    onSuccess: close,
                });
            }}
        >
            <fieldset className="min-w-0">
                <legend className="sr-only">Mes y año de edición</legend>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                        <Button
                            type="button"
                            variant="outline"
                            className="size-11"
                            aria-label="Año anterior"
                            disabled={year <= 1000}
                            onClick={() =>
                                changePeriod(
                                    String(year - 1) +
                                        form.data.period.slice(4),
                                )
                            }
                        >
                            <ChevronLeft />
                        </Button>
                        <span
                            aria-live="polite"
                            className="w-14 text-center text-lg font-semibold tabular-nums"
                        >
                            {year}
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            className="size-11"
                            aria-label="Año siguiente"
                            disabled={year >= 9999}
                            onClick={() =>
                                changePeriod(
                                    String(year + 1) +
                                        form.data.period.slice(4),
                                )
                            }
                        >
                            <ChevronRight />
                        </Button>
                    </div>
                    <Button
                        type="button"
                        variant="link"
                        className="h-11 px-1 text-teal-700 dark:text-teal-300"
                        onClick={() => changePeriod(currentPeriod)}
                    >
                        Mes actual
                    </Button>
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                    {months.map((name, index) => (
                        <label key={name} className="cursor-pointer">
                            <input
                                type="radio"
                                className="peer sr-only"
                                name="month"
                                aria-label={name}
                                value={index + 1}
                                checked={month === index + 1}
                                onChange={() =>
                                    changePeriod(
                                        year +
                                            '-' +
                                            String(index + 1).padStart(2, '0'),
                                    )
                                }
                            />
                            <span className="grid min-h-11 place-items-center rounded-lg border bg-background font-medium peer-checked:border-teal-700 peer-checked:bg-teal-700 peer-checked:font-bold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 hover:bg-muted">
                                {name.slice(0, 3)}
                            </span>
                        </label>
                    ))}
                </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
                <label className="grid gap-1.5 font-medium">
                    Número de edición
                    <Input
                        required
                        className="h-11"
                        maxLength={50}
                        placeholder={editionNumber(form.data.period)}
                        value={form.data.number}
                        aria-invalid={!!form.errors.number}
                        onChange={(e) => {
                            setCustomNumber(true);
                            form.clearErrors('number');
                            form.setData('number', e.target.value);
                        }}
                    />
                </label>
                <label className="grid gap-1.5 font-medium">
                    Título (opcional)
                    <Input
                        className="h-11"
                        maxLength={250}
                        value={form.data.title}
                        onChange={(e) => form.setData('title', e.target.value)}
                    />
                </label>
            </div>
            <div className="grid min-w-0 gap-2">
                {issue && (
                    <a
                        className="w-fit underline"
                        href={issue.href}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Ver PDF actual
                    </a>
                )}
                <label className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-muted-foreground/50 bg-muted/30 p-3 focus-within:ring-2 focus-within:ring-ring hover:bg-muted">
                    <FileUp className="size-6 shrink-0 text-teal-700 dark:text-teal-300" />
                    <span className="min-w-0">
                        <span className="block truncate font-semibold">
                            {form.data.pdf?.name ??
                                (issue
                                    ? 'Reemplazar PDF (opcional)'
                                    : 'Seleccionar PDF')}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {form.data.pdf
                                ? 'Cambiar archivo · ' +
                                  (form.data.pdf.size / 1048576).toFixed(2) +
                                  ' MB'
                                : 'Hasta 20 MB'}
                        </span>
                    </span>
                    <input
                        className="sr-only"
                        type="file"
                        required={!issue}
                        accept="application/pdf,.pdf"
                        onChange={(e) => {
                            form.clearErrors('pdf');
                            form.setData('pdf', e.target.files?.[0] ?? null);
                        }}
                    />
                </label>
            </div>
            <PublishActions
                active={form.data.published}
                change={(v) => form.setData('published', v)}
                errors={form.errors}
                busy={form.processing}
                close={close}
            />
        </form>
    );
}
