import { Head, Link } from '@inertiajs/react';
import {
    ExternalLink,
    Plus,
    Pencil,
    Star,
    Search,
    Newspaper,
} from 'lucide-react';
import { useState } from 'react';
import { newsDate } from '@/components/news-content';
import type { NewsCard } from '@/components/news-content';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { create, edit } from '@/routes/admin/news';
import { index, show } from '@/routes/news';

const filters = {
    all: 'Todas',
    draft: 'Borradores',
    scheduled: 'Programadas',
    published: 'Publicadas',
};
const labels = {
    draft: 'Borrador',
    scheduled: 'Programada',
    published: 'Publicada',
};
const colors = {
    draft: 'bg-muted text-muted-foreground',
    scheduled: 'bg-blue-100 text-blue-900',
    published: 'bg-teal-100 text-teal-900',
};
export default function NewsAdmin({ items }: { items: NewsCard[] }) {
    const [filter, setFilter] = useState('all');
    const [query, setQuery] = useState('');
    const matches = items.filter(
        (item) =>
            (filter === 'all' || item.status === filter) &&
            [item.title, item.category, item.summary]
                .join(' ')
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
    );

    return (
        <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-7">
            <Head title="Noticias" />
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-sm text-muted-foreground">
                        Gobierno abierto
                    </p>
                    <h1 className="text-2xl font-semibold">Noticias</h1>
                </div>
                <Button variant="outline" asChild>
                    <a href={index.url()} target="_blank" rel="noreferrer">
                        Ver sitio <ExternalLink />
                    </a>
                </Button>
                <Button asChild className="h-12 w-full sm:h-10 sm:w-auto">
                    <Link href={create()}>
                        <Plus />
                        Nueva noticia
                    </Link>
                </Button>
            </header>
            <section className="overflow-hidden rounded-xl border bg-card">
                <div className="grid gap-3 border-b p-3 sm:p-4">
                    <div className="relative">
                        <Search className="absolute top-3 left-3 size-5 text-muted-foreground" />
                        <Input
                            aria-label="Buscar noticias"
                            className="h-11 pl-10"
                            placeholder="Buscar por título o categoría"
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {Object.entries(filters).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={key === filter}
                                className="flex min-h-11 items-center justify-between rounded-lg border px-2 text-xs font-medium aria-pressed:border-teal-600 aria-pressed:bg-teal-50 aria-pressed:text-teal-950 sm:px-4 sm:text-sm"
                                onClick={() => setFilter(key)}
                            >
                                {label}
                                <span className="font-semibold">
                                    {key === 'all'
                                        ? items.length
                                        : items.filter(
                                              (item) => item.status === key,
                                          ).length}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
                {!matches.length && (
                    <p className="p-6 text-center text-sm text-muted-foreground">
                        {items.length
                            ? 'No hay noticias para estos filtros.'
                            : 'Creá la primera noticia municipal.'}
                    </p>
                )}
                {matches.map((item) => (
                    <article
                        key={item.id}
                        className="grid gap-2 border-b p-4 last:border-0 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-5"
                    >
                        <Link
                            href={edit(item.id)}
                            className="flex min-w-0 items-start gap-3 rounded-lg"
                        >
                            {item.cover ? (
                                <img
                                    className="size-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-36"
                                    src={item.cover.src}
                                    loading="lazy"
                                    alt=""
                                />
                            ) : (
                                <div className="grid size-20 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground sm:h-24 sm:w-36">
                                    <Newspaper />
                                </div>
                            )}
                            <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span
                                        className={
                                            'rounded-full px-2 py-1 text-xs font-medium ' +
                                            colors[item.status]
                                        }
                                    >
                                        {labels[item.status]}
                                    </span>
                                    {item.featured && (
                                        <span className="flex items-center gap-1 text-xs font-medium">
                                            <Star className="size-3.5 text-amber-600" />
                                            Destacada
                                        </span>
                                    )}
                                </div>
                                <h2 className="line-clamp-3 leading-snug font-semibold wrap-anywhere">
                                    {item.title}
                                </h2>
                                <p className="text-xs wrap-anywhere text-muted-foreground">
                                    {[
                                        item.category,
                                        item.publish_at &&
                                            newsDate(item.publish_at) +
                                                (item.status === 'scheduled'
                                                    ? ' · ' +
                                                      item.publish_at.slice(
                                                          11,
                                                      ) +
                                                      ' h'
                                                    : ''),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </div>
                        </Link>
                        <div className="flex items-center justify-end gap-2">
                            {item.status === 'published' && (
                                <Button
                                    variant="ghost"
                                    asChild
                                    className="min-h-11"
                                >
                                    <a
                                        href={show.url(item.slug)}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Ver nota
                                        <ExternalLink />
                                    </a>
                                </Button>
                            )}
                            <Button
                                asChild
                                variant="outline"
                                className="min-h-11"
                            >
                                <Link
                                    href={edit(item.id)}
                                    aria-label={'Editar ' + item.title}
                                >
                                    <Pencil />
                                    Editar
                                </Link>
                            </Button>
                        </div>
                    </article>
                ))}
            </section>
        </main>
    );
}
