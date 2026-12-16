import { Download } from 'lucide-react';
import { useState } from 'react';
import {
    ServicePage,
    ArchiveFilters,
    panelStyle,
    actionStyle,
    subheading,
} from '@/components/website';
import type { Procurement } from '@/pages/admin/procurements';

type Documents = Record<string, string>;
const date = (value: string) =>
    value.slice(0, 10).split('-').reverse().join('/');
export default function Procurements({
    items,
    documents,
}: {
    items: Procurement[];
    documents: Documents;
}) {
    const years = [...new Set(items.map((item) => item.issued_on.slice(0, 4)))];
    const [year, setYear] = useState(years[0]);
    const [status, setStatus] = useState('');
    const [query, setQuery] = useState('');
    const annual = items.filter((item) => item.issued_on.startsWith(year));
    const latest = annual
        .map((item) => item.updated)
        .sort()
        .at(-1);
    const matches = annual.filter(
        (item) =>
            (!status || item.display_status === status) &&
            [
                item.kind,
                item.number,
                item.subject,
                item.record,
                item.reference,
                item.department,
            ]
                .join(' ')
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
    );

    return (
        <ServicePage
            intro={{
                title: 'Contrataciones públicas',
                text: 'Consultá los procesos vigentes, los expedientes y la documentación para presentar ofertas.',
            }}
        >
            {years.length > 0 && (
                <>
                    <ArchiveFilters
                        years={years}
                        year={year}
                        onYear={(y) => {
                            setYear(y);
                            setStatus('');
                        }}
                        query={query}
                        onQuery={setQuery}
                        search="Objeto, número o expediente"
                        states={[
                            ...new Set(
                                annual.map((item) => item.display_status),
                            ),
                        ]}
                        status={status}
                        onStatus={setStatus}
                    />
                    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                        <div className="flex gap-2">
                            <dt>Recepción de ofertas</dt>
                            <dd className="font-bold text-emerald-800">
                                {
                                    annual.filter(
                                        (item) =>
                                            item.display_status ===
                                            'Recepción de ofertas',
                                    ).length
                                }
                            </dd>
                        </div>
                        <div className="flex gap-2">
                            <dt>Publicadas</dt>
                            <dd className="font-bold">{annual.length}</dd>
                        </div>
                        {latest && (
                            <div className="flex gap-2 sm:ml-auto">
                                <dt>Última actualización</dt>
                                <dd className="font-bold">{date(latest)}</dd>
                            </div>
                        )}
                    </dl>
                </>
            )}
            <section
                className="grid gap-4"
                id={year && 'contrataciones-' + year}
            >
                <h2 className={subheading} aria-live="polite">
                    Procesos {year} ({matches.length})
                </h2>
                {!matches.length && (
                    <p className={panelStyle}>
                        {items.length
                            ? 'No se encontraron contrataciones para esos filtros.'
                            : 'Todavía no hay contrataciones publicadas.'}
                    </p>
                )}
                {matches.map((item) => (
                    <Card key={item.id} item={item} documents={documents} />
                ))}
            </section>
        </ServicePage>
    );
}
function Card({
    item,
    documents,
}: {
    item: Procurement;
    documents: Documents;
}) {
    const active = item.display_status === 'Recepción de ofertas';
    const details = [
        ['Publicación', date(item.issued_on)],
        ['Presupuesto oficial', item.budget],
        ['Documento', item.reference],
        ['Expediente', item.record],
        ['Unidad solicitante', item.department],
        ['Autorizado por', item.authority],
        ['Visita obligatoria previa', item.visit],
        ['Presentación de ofertas', item.submission],
        [
            'Apertura',
            item.opening &&
                date(item.opening) + ' · ' + item.opening.slice(11) + ' hs',
        ],
        ['Resultado', item.result],
    ];

    return (
        <article className={panelStyle}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                    className={
                        'rounded-full px-3 py-1 text-sm font-semibold ' +
                        (active
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-700')
                    }
                >
                    {item.display_status}
                </span>
                {item.links.terms && (
                    <strong className="text-sm">Pliego disponible</strong>
                )}
            </div>
            <h3 className="mt-4 text-lg font-bold">
                {item.kind} N° {item.number}
            </h3>
            <p className="mt-1 leading-relaxed">{item.subject}</p>
            <dl className="mt-4 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                {details.map(
                    ([label, value]) =>
                        value && (
                            <div key={label}>
                                <dt className="text-sm text-slate-600">
                                    {label}
                                </dt>
                                <dd className="mt-1 font-medium whitespace-pre-line">
                                    {value}
                                </dd>
                            </div>
                        ),
                )}
            </dl>
            <div className="mt-5 flex flex-wrap gap-2 empty:hidden">
                {Object.entries(documents).map(
                    ([key, label]) =>
                        item.links[key] && (
                            <a
                                key={key}
                                href={item.links[key]}
                                download
                                className={actionStyle + ' max-sm:w-full'}
                            >
                                <Download
                                    size={17}
                                    aria-hidden
                                    className="shrink-0"
                                />
                                {key === 'terms'
                                    ? 'Descargar pliego'
                                    : 'Descargar ' + label.toLowerCase()}
                            </a>
                        ),
                )}
            </div>
        </article>
    );
}
