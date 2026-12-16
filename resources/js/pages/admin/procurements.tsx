import { useForm } from '@inertiajs/react';
import {
    PublicationPanel,
    PublishActions,
} from '@/components/publication-panel';
import { Input } from '@/components/ui/input';
import { store, update } from '@/routes/admin/procurements';
import { index } from '@/routes/procurements';

const optionalFields = {
    budget: 'Presupuesto oficial',
    record: 'Expediente',
    reference: 'Documento',
    authority: 'Autorizado por',
    department: 'Unidad solicitante',
    visit: 'Visita obligatoria previa',
    submission: 'Presentación de ofertas',
    result: 'Resultado',
};
type OptionalField = keyof typeof optionalFields;
export type Procurement = Record<OptionalField, string | null> & {
    id: number;
    kind: string;
    number: string;
    subject: string;
    issued_on: string;
    opening: string | null;
    status: string;
    display_status: string;
    published: boolean;
    links: Record<string, string>;
    updated: string;
};
type Options = {
    kinds: string[];
    statuses: string[];
    documents: Record<string, string>;
};

export default function Procurements({
    items,
    ...options
}: Options & { items: Procurement[] }) {
    return (
        <PublicationPanel
            title="Contrataciones públicas"
            url={index.url()}
            add="Nueva contratación"
            edit="Editar contratación"
            items={items}
            describe={(item) => ({
                name: item.kind + ' N.º ' + item.number,
                detail: item.display_status + ' · ' + item.subject,
                search: [
                    item.record,
                    item.department,
                    item.issued_on,
                    item.reference,
                ].join(' '),
                pdf: item.links.terms,
            })}
            editor={(item, close) => (
                <Editor item={item} close={close} {...options} />
            )}
        />
    );
}
function Editor({
    item,
    close,
    kinds,
    statuses,
    documents,
}: Options & { item: Procurement | null; close: () => void }) {
    const fields = Object.keys(optionalFields) as OptionalField[];
    const form = useForm({
        kind: item?.kind ?? kinds[0],
        number: item?.number ?? '',
        subject: item?.subject ?? '',
        issued_on: item?.issued_on ?? '',
        opening: item?.opening ?? '',
        status: item?.status ?? statuses[0],
        ...(Object.fromEntries(
            fields.map((key) => [key, item?.[key] ?? '']),
        ) as Record<OptionalField, string>),
        published: item?.published ?? false,
        uploads: {} as Record<string, File>,
        remove: [] as string[],
    });
    const { data, setData } = form;
    const select = 'mt-1 h-10 w-full rounded-md border bg-background px-2';

    return (
        <form
            className="grid min-w-0 gap-5 text-sm"
            onSubmit={(event) => {
                event.preventDefault();
                form.transform((values) => ({
                    ...values,
                    _method: item ? 'patch' : 'post',
                }));
                form.post(item ? update.url(item.id) : store.url(), {
                    preserveScroll: true,
                    onSuccess: close,
                });
            }}
        >
            <div className="grid gap-3 sm:grid-cols-2">
                <label>
                    Tipo de proceso
                    <select
                        className={select}
                        value={data.kind}
                        onChange={(e) => setData('kind', e.target.value)}
                    >
                        {kinds.map((kind) => (
                            <option key={kind}>{kind}</option>
                        ))}
                    </select>
                </label>
                <label>
                    Número
                    <Input
                        required
                        maxLength={60}
                        placeholder="Ej. 03/2026"
                        value={data.number}
                        onChange={(e) => setData('number', e.target.value)}
                    />
                </label>
                <label className="sm:col-span-2">
                    Objeto de la contratación
                    <textarea
                        required
                        rows={3}
                        maxLength={1500}
                        className="mt-1 w-full rounded-md border p-2"
                        value={data.subject}
                        onChange={(e) => setData('subject', e.target.value)}
                    />
                </label>
                <label>
                    Estado
                    <select
                        className={select}
                        value={data.status}
                        onChange={(e) => setData('status', e.target.value)}
                    >
                        {statuses.map((status) => (
                            <option key={status}>{status}</option>
                        ))}
                    </select>
                </label>
                <label>
                    Fecha de publicación
                    <Input
                        required
                        type="date"
                        value={data.issued_on}
                        onChange={(e) => setData('issued_on', e.target.value)}
                    />
                </label>
                <label>
                    Apertura (hora argentina)
                    <Input
                        type="datetime-local"
                        value={data.opening}
                        onChange={(e) => setData('opening', e.target.value)}
                    />
                </label>
                {fields.map((key) =>
                    ['visit', 'submission', 'result'].includes(key) ? (
                        <label key={key} className="sm:col-span-2">
                            {optionalFields[key]}
                            <textarea
                                className="mt-1 w-full rounded-md border p-2"
                                rows={2}
                                maxLength={
                                    key === 'visit'
                                        ? 1000
                                        : key === 'result'
                                          ? 3000
                                          : 2000
                                }
                                value={data[key]}
                                onChange={(e) => setData(key, e.target.value)}
                            />
                        </label>
                    ) : (
                        <label key={key}>
                            {optionalFields[key]}
                            <Input
                                maxLength={key === 'budget' ? 100 : 255}
                                value={data[key]}
                                onChange={(e) => setData(key, e.target.value)}
                            />
                        </label>
                    ),
                )}
            </div>
            <fieldset className="grid min-w-0 gap-3">
                <legend className="mb-1 font-semibold">Documentación</legend>
                <p className="text-muted-foreground">
                    PDF de hasta 20 MB por archivo. Al subir otro PDF del mismo
                    tipo se reemplaza el anterior.
                </p>
                {Object.entries(documents).map(([key, label]) => (
                    <div
                        key={key}
                        className="grid min-w-0 gap-2 rounded-lg border p-3"
                    >
                        <label>
                            {label}
                            <Input
                                type="file"
                                accept=".pdf,application/pdf"
                                disabled={data.remove.includes(key)}
                                onChange={(e) => {
                                    const uploads = { ...data.uploads };
                                    const file = e.target.files?.[0];

                                    if (file) {
                                        uploads[key] = file;
                                    } else {
                                        delete uploads[key];
                                    }

                                    setData('uploads', uploads);
                                }}
                            />
                        </label>
                        {item?.links[key] && (
                            <div className="flex flex-wrap justify-between gap-2">
                                <a
                                    href={item.links[key]}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline"
                                >
                                    Ver PDF actual
                                </a>
                                <label>
                                    <input
                                        type="checkbox"
                                        disabled={!!data.uploads[key]}
                                        checked={data.remove.includes(key)}
                                        onChange={(e) =>
                                            setData(
                                                'remove',
                                                e.target.checked
                                                    ? [...data.remove, key]
                                                    : data.remove.filter(
                                                          (value) =>
                                                              value !== key,
                                                      ),
                                            )
                                        }
                                    />{' '}
                                    Quitar al guardar
                                </label>
                            </div>
                        )}
                    </div>
                ))}
            </fieldset>
            <PublishActions
                busy={form.processing}
                errors={form.errors}
                active={data.published}
                change={(value) => setData('published', value)}
                close={close}
            />
        </form>
    );
}
