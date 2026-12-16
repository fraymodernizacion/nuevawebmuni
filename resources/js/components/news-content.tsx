import { show } from '@/routes/news';
export type Photo = { src: string; alt: string };
export type NewsCard = {
    id: number;
    slug: string;
    title: string;
    category: string | null;
    summary: string | null;
    cover: Photo | null;
    publish_at: string | null;
    featured: boolean;
    status: 'published' | 'scheduled' | 'draft';
};
export type Story = {
    title: string;
    category: string | null;
    summary: string | null;
    body: string | null;
    caption: string | null;
    author: string | null;
    video: string | null;
    photos: Photo[];
    publish_at: string | null;
};
export function newsDate(date: string) {
    return date.slice(0, 10).split('-').reverse().join('/');
}
export function NewsCards({ items }: { items: NewsCard[] }) {
    return (
        <div className="grid gap-5 pb-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
                <a
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition hover:shadow-md"
                    key={item.id}
                    href={show.url(item.slug)}
                >
                    {item.cover && (
                        <img
                            className="aspect-video w-full object-cover"
                            src={item.cover.src}
                            alt={item.cover.alt}
                            loading="lazy"
                        />
                    )}
                    <div className="grid gap-2 p-5">
                        <p className="text-xs font-semibold text-teal-800">
                            {item.category} ·{' '}
                            {item.publish_at && newsDate(item.publish_at)}
                        </p>
                        <h3 className="text-xl leading-tight font-bold wrap-anywhere text-slate-900 group-hover:underline">
                            {item.title}
                        </h3>
                        <p className="line-clamp-3 text-sm wrap-anywhere text-slate-600">
                            {item.summary}
                        </p>
                    </div>
                </a>
            ))}
        </div>
    );
}
function inline(text: string) {
    return text
        .split(/(\*\*[^*]+\*\*|_[^_]+_)/g)
        .map((part, i) =>
            part.startsWith('**') && part.endsWith('**') ? (
                <strong key={i}>{part.slice(2, -2)}</strong>
            ) : part.length > 2 &&
              part.startsWith('_') &&
              part.endsWith('_') ? (
                <em key={i}>{part.slice(1, -1)}</em>
            ) : (
                part
            ),
        );
}
export function NewsContent({ story }: { story: Story }) {
    const [cover, ...gallery] = story.photos;
    const videoId = story.video?.match(
        /(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/,
    )?.[1];

    return (
        <article className="mx-auto grid w-full max-w-3xl min-w-0 gap-5 rounded-xl bg-white p-4 text-left wrap-anywhere text-slate-900 sm:p-8">
            <header className="grid gap-3">
                <p className="text-sm font-bold text-teal-800">
                    {story.category}
                </p>
                <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
                    {story.title || 'Sin título'}
                </h1>
                <p className="text-sm text-slate-600">
                    {[
                        story.publish_at && newsDate(story.publish_at),
                        story.author,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
            </header>
            {cover && (
                <figure>
                    <img
                        className="max-h-[65vh] w-full rounded-xl bg-slate-50 object-contain"
                        src={cover.src}
                        alt={cover.alt}
                    />
                    {story.caption && (
                        <figcaption className="pt-2 text-sm text-slate-600">
                            {story.caption}
                        </figcaption>
                    )}
                </figure>
            )}
            <p className="text-xl leading-relaxed font-medium">
                {story.summary}
            </p>
            <div className="grid gap-4 text-lg leading-relaxed">
                {story.body
                    ?.split(/\n+/)
                    .filter(Boolean)
                    .map((line, i) => {
                        if (line.startsWith('## ')) {
                            return (
                                <h2
                                    key={i}
                                    className="pt-2 text-2xl leading-tight font-bold"
                                >
                                    {inline(line.slice(3))}
                                </h2>
                            );
                        }

                        if (line.startsWith('> ')) {
                            return (
                                <blockquote
                                    key={i}
                                    className="border-l-4 border-teal-600 pl-4 italic"
                                >
                                    {inline(line.slice(2))}
                                </blockquote>
                            );
                        }

                        if (line.startsWith('- ')) {
                            return (
                                <ul className="list-disc pl-6" key={i}>
                                    <li>{inline(line.slice(2))}</li>
                                </ul>
                            );
                        }

                        return <p key={i}>{inline(line)}</p>;
                    })}
            </div>
            {gallery.length > 0 && (
                <section className="min-w-0">
                    <h2 className="mb-3 text-xl font-bold">Galería de fotos</h2>
                    <div
                        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3"
                        tabIndex={0}
                        aria-label="Fotos de la noticia"
                    >
                        {gallery.map((photo, i) => (
                            <figure
                                className="w-[90%] shrink-0 snap-start"
                                key={photo.src}
                            >
                                <img
                                    src={photo.src}
                                    loading="lazy"
                                    alt={photo.alt}
                                    className="aspect-[4/3] w-full rounded-xl bg-slate-50 object-contain"
                                />
                                <figcaption className="pt-2 text-sm">
                                    {i + 1} de {gallery.length} · {photo.alt}
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                </section>
            )}
            {videoId && (
                <iframe
                    loading="lazy"
                    className="aspect-video w-full rounded-xl"
                    title={'Video de ' + story.title}
                    src={'https://www.youtube-nocookie.com/embed/' + videoId}
                    allowFullScreen
                />
            )}
        </article>
    );
}
