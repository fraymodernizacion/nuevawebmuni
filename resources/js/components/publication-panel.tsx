import { Head } from '@inertiajs/react';
import { ExternalLink, Plus, Pencil } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
    DialogHeader,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type Entry = { id: number; published: boolean };
export function PublicationPanel<T extends Entry>({
    title,
    url,
    add,
    edit,
    items,
    describe,
    editor,
}: {
    title: string;
    url: string;
    add: string;
    edit: string;
    items: T[];
    describe: (item: T) => {
        name: string;
        detail: string;
        search?: string;
        photo?: string | null;
        pdf?: string;
    };
    editor: (item: T | null, close: () => void) => ReactNode;
}) {
    const [selection, setSelection] = useState<T | null | undefined>(undefined);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('all');
    const close = () => setSelection(undefined);
    const matches = items.filter((item) => {
        const { name, detail, search } = describe(item);

        return (
            (filter === 'all' || item.published === (filter === 'published')) &&
            [name, detail, search]
                .join(' ')
                .toLowerCase()
                .includes(query.toLowerCase().trim())
        );
    });

    return (
        <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-7">
            <Head title={title} />
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="text-sm text-muted-foreground">
                        Gobierno abierto
                    </p>
                    <h1 className="text-2xl font-semibold">{title}</h1>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" asChild>
                        <a href={url} target="_blank" rel="noreferrer">
                            Ver sitio <ExternalLink />
                        </a>
                    </Button>
                    <Button onClick={() => setSelection(null)}>
                        <Plus />
                        {add}
                    </Button>
                </div>
            </header>
            <section className="rounded-xl border bg-card">
                <div className="flex flex-wrap items-center gap-3 border-b p-4">
                    <Input
                        className="min-w-40 flex-1"
                        type="search"
                        placeholder="Buscar…"
                        aria-label={'Buscar en ' + title}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    <select
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        aria-label="Visibilidad"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    >
                        <option value="all">Todos</option>
                        <option value="published">En el sitio</option>
                        <option value="draft">Borradores</option>
                    </select>
                    <span className="text-sm text-muted-foreground">
                        {matches.length} de {items.length}
                    </span>
                </div>
                {matches.length === 0 && (
                    <p className="p-6 text-sm">
                        No hay resultados para mostrar.
                    </p>
                )}
                {matches.map((item) => {
                    const row = describe(item);

                    return (
                        <article
                            key={item.id}
                            className="flex flex-wrap items-center gap-3 border-b p-4 last:border-0"
                        >
                            {row.photo && (
                                <img
                                    src={row.photo}
                                    alt=""
                                    className="size-11 rounded-full object-cover object-top"
                                />
                            )}
                            <div className="min-w-40 flex-1">
                                <h2 className="font-semibold wrap-anywhere">
                                    {row.name}
                                </h2>
                                <p className="text-sm wrap-anywhere text-muted-foreground">
                                    {row.detail}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <span
                                    className={
                                        'rounded-full px-2.5 py-1 text-xs font-medium ' +
                                        (item.published
                                            ? 'bg-teal-100 text-teal-900'
                                            : 'bg-muted text-muted-foreground')
                                    }
                                >
                                    {item.published
                                        ? 'En el sitio'
                                        : 'Borrador'}
                                </span>
                                {row.pdf && (
                                    <a
                                        className="text-sm font-medium underline"
                                        href={row.pdf}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Ver PDF
                                    </a>
                                )}
                                <Button
                                    variant="outline"
                                    onClick={() => setSelection(item)}
                                    aria-label={'Editar ' + row.name}
                                >
                                    <Pencil />
                                    Editar
                                </Button>
                            </div>
                        </article>
                    );
                })}
            </section>
            <Dialog
                open={selection !== undefined}
                onOpenChange={(open) => {
                    if (!open) {
                        close();
                    }
                }}
            >
                <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>{selection ? edit : add}</DialogTitle>
                        <DialogDescription>
                            Al guardar, los cambios se reflejan en el sitio si
                            la publicación está activa.
                        </DialogDescription>
                    </DialogHeader>
                    {selection !== undefined && editor(selection, close)}
                </DialogContent>
            </Dialog>
        </main>
    );
}

export function PublishActions({
    busy,
    errors,
    active,
    change,
    close,
}: {
    busy: boolean;
    errors: Record<string, string | undefined>;
    active: boolean;
    change: (value: boolean) => void;
    close: () => void;
}) {
    return (
        <div className="sticky -bottom-6 grid gap-3 border-t bg-background py-4">
            {Object.keys(errors).length > 0 && (
                <p role="alert" className="text-sm text-destructive">
                    {Object.values(errors)[0]}
                </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm font-semibold">
                    <input
                        type="checkbox"
                        className="size-5 accent-teal-700"
                        checked={active}
                        onChange={(e) => change(e.target.checked)}
                    />
                    Publicar en el sitio
                </label>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        type="button"
                        disabled={busy}
                        onClick={close}
                    >
                        Cancelar
                    </Button>
                    <Button type="submit" disabled={busy}>
                        {busy
                            ? 'Guardando…'
                            : active
                              ? 'Guardar y publicar'
                              : 'Guardar borrador'}
                    </Button>
                </div>
            </div>
        </div>
    );
}
