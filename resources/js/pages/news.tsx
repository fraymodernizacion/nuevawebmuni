import { Head } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { CitizenHeader, CitizenNav } from '@/components/citizen-navigation';
import { NewsCards, NewsContent } from '@/components/news-content';
import type { NewsCard, Story } from '@/components/news-content';
import { Notices, SiteFooter } from '@/components/website';

import { index } from '@/routes/news';

export default function News({
    items,
    article,
}: {
    items: NewsCard[];
    article: Story | null;
}) {
    const [query, setQuery] = useState('');
    const matches = items.filter((item) =>
        [item.title, item.category, item.summary]
            .join(' ')
            .toLowerCase()
            .includes(query.toLowerCase().trim()),
    );

    return (
        <div className="min-h-screen bg-[#f5f8fb] text-municipal-navy">
            <Head title={article?.title ?? 'Noticias municipales'} />
            <CitizenHeader />
            <Notices />
            <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:py-10">
                {article && (
                    <a
                        href={index.url()}
                        className="inline-flex min-h-11 items-center gap-2 font-semibold"
                    >
                        <ArrowLeft size={16} />
                        Todas las noticias
                    </a>
                )}
                {article ? (
                    <>
                        <NewsContent story={article} />
                        {items.length > 0 && (
                            <h2 className="pt-4 text-2xl font-semibold">
                                Más noticias
                            </h2>
                        )}
                    </>
                ) : (
                    <div className="grid gap-4">
                        <p className="font-semibold text-teal-800">
                            Actualidad
                        </p>
                        <h1 className="text-4xl font-bold tracking-tight">
                            Noticias municipales
                        </h1>
                        <input
                            type="search"
                            aria-label="Buscar noticias"
                            className="min-h-12 rounded-lg border border-slate-300 bg-white px-4"
                            placeholder="Buscar por tema o categoría"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </div>
                )}
                <NewsCards items={matches} />
                {!article && !matches.length && (
                    <p>No hay noticias para mostrar.</p>
                )}
            </main>
            <SiteFooter />
            <CitizenNav />
        </div>
    );
}
