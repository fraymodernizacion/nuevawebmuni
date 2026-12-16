import { ArrowUpRight, Download, FileText } from 'lucide-react';
import { useState } from 'react';
import {
    ServicePage,
    ArchiveFilters,
    panelStyle,
    actionStyle,
    subheading,
} from '@/components/website';

type Issue = {
    id: number;
    issued_on: string;
    number: string;
    title: string | null;
    href: string;
};

const formatDate = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'UTC',
});

export default function Boletin({ bulletins }: { bulletins: Issue[] }) {
    const years = [
        ...new Set(bulletins.map((issue) => issue.issued_on.slice(0, 4))),
    ];
    const [year, setYear] = useState(years[0]);
    const [query, setQuery] = useState('');
    const results = bulletins.filter(
        (issue) =>
            issue.issued_on.startsWith(year) &&
            [issue.number, issue.title]
                .join(' ')
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
    );

    return (
        <ServicePage
            intro={{
                title: 'Boletín Oficial',
                text: 'Consultá y descargá las publicaciones oficiales de la Municipalidad de Fray Mamerto Esquiú.',
            }}
        >
            {years.length > 0 && (
                <ArchiveFilters
                    years={years}
                    year={year}
                    onYear={setYear}
                    query={query}
                    onQuery={setQuery}
                    search="Número o título del boletín"
                />
            )}
            <section className="grid gap-4">
                <h2 className={subheading} aria-live="polite">
                    Publicaciones {year} ({results.length})
                </h2>
                {!results.length && (
                    <p className={panelStyle}>
                        {bulletins.length
                            ? 'No encontramos boletines con esos datos. Probá con otro número o título.'
                            : 'Todavía no hay boletines publicados.'}
                    </p>
                )}
                {results.map((issue) => (
                    <article
                        key={issue.id}
                        className={
                            panelStyle + ' flex flex-wrap items-center gap-4'
                        }
                    >
                        <div className="flex min-w-0 grow basis-72 gap-3">
                            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-municipal-blue">
                                <FileText aria-hidden />
                            </span>
                            <div>
                                <h3 className="text-lg font-bold">
                                    Boletín N° {issue.number}
                                </h3>
                                <time
                                    className="text-sm text-slate-600"
                                    dateTime={issue.issued_on}
                                >
                                    {formatDate.format(
                                        new Date(issue.issued_on),
                                    )}
                                </time>
                                {issue.title && (
                                    <p className="mt-1">{issue.title}</p>
                                )}
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2 max-sm:w-full">
                            <a
                                href={issue.href}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-slate-100 px-3 text-sm font-semibold whitespace-nowrap hover:bg-slate-200"
                            >
                                <ArrowUpRight size={17} aria-hidden />
                                Ver PDF
                                <span className="sr-only">
                                    {' '}
                                    del boletín {issue.number}
                                </span>
                            </a>
                            <a
                                href={issue.href}
                                download
                                className={actionStyle + ' max-sm:grow'}
                            >
                                <Download size={17} aria-hidden />
                                Descargar
                                <span className="sr-only">
                                    {' '}
                                    boletín {issue.number}
                                </span>
                            </a>
                        </div>
                    </article>
                ))}
            </section>
        </ServicePage>
    );
}
