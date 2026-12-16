import { useForm } from '@inertiajs/react';
import {
    PublicationPanel,
    PublishActions,
} from '@/components/publication-panel';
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
export default function Bulletins({ bulletins }: { bulletins: Issue[] }) {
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
            editor={(issue, close) => <Editor issue={issue} close={close} />}
        />
    );
}
function Editor({ issue, close }: { issue: Issue | null; close: () => void }) {
    const form = useForm({
        number: issue?.number ?? '',
        title: issue?.title ?? '',
        period: issue?.issued_on.slice(0, 7) ?? '',
        pdf: null as File | null,
        published: issue?.published ?? false,
    });

    return (
        <form
            className="grid gap-4 text-sm"
            onSubmit={(e) => {
                e.preventDefault();
                form.transform(({ period, ...data }) => ({
                    ...data,
                    issued_on: period + '-01',
                    _method: issue ? 'patch' : 'post',
                }));
                form.post(issue ? update.url(issue.id) : store.url(), {
                    preserveScroll: true,
                    onSuccess: close,
                });
            }}
        >
            <div className="grid gap-3 sm:grid-cols-2">
                <label>
                    Número de edición
                    <Input
                        required
                        maxLength={50}
                        placeholder="Ej. 09-2026"
                        value={form.data.number}
                        onChange={(e) => form.setData('number', e.target.value)}
                    />
                </label>
                <label>
                    Mes y año
                    <Input
                        type="month"
                        required
                        placeholder="AAAA-MM"
                        pattern="[0-9]{4}-[0-9]{2}"
                        value={form.data.period}
                        onChange={(e) => form.setData('period', e.target.value)}
                    />
                </label>
            </div>
            <label>
                Título opcional
                <Input
                    maxLength={250}
                    value={form.data.title}
                    onChange={(e) => form.setData('title', e.target.value)}
                />
            </label>
            {issue && (
                <a
                    className="underline"
                    href={issue.href}
                    target="_blank"
                    rel="noreferrer"
                >
                    Ver PDF actual
                </a>
            )}
            <label>
                {issue ? 'Reemplazar PDF (opcional)' : 'Archivo PDF'} · Hasta 20
                MB
                <Input
                    type="file"
                    required={!issue}
                    accept="application/pdf,.pdf"
                    onChange={(e) =>
                        form.setData('pdf', e.target.files?.[0] ?? null)
                    }
                />
            </label>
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
