import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Eye, Mail, RotateCcw, Save } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { update } from '@/routes/admin/mail';

type Draft = { subject: string; body: string; enabled: boolean };
type Template = Draft & {
    key: string;
    label: string;
    defaults: Pick<Draft, 'subject' | 'body'>;
    example: Record<string, string>;
};
type Props = {
    module: string;
    program: string;
    returnUrl: string;
    buttonLabel: string;
    delivery: boolean;
    templates: Template[];
};

function TemplateEditor({
    module,
    program,
    buttonLabel,
    template,
}: Pick<Props, 'module' | 'program' | 'buttonLabel'> & { template: Template }) {
    const form = useForm<Draft>({
        subject: template.subject,
        body: template.body,
        enabled: template.enabled,
    });
    const body = useRef<HTMLTextAreaElement>(null);
    const example = (value: string) =>
        value.replace(
            /\{([^{}]+)\}/g,
            (match, key: string) => template.example[key] ?? match,
        );

    function insert(field: string) {
        const text = '{' + field + '}';
        const start = body.current?.selectionStart ?? form.data.body.length;
        const end = body.current?.selectionEnd ?? start;
        form.setData(
            'body',
            form.data.body.slice(0, start) + text + form.data.body.slice(end),
        );
        requestAnimationFrame(() => {
            body.current?.focus();
            body.current?.setSelectionRange(
                start + text.length,
                start + text.length,
            );
        });
    }

    return (
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
            <form
                data-template-dirty={form.isDirty}
                className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.patch(update.url({ module, key: template.key }), {
                        preserveScroll: true,
                        onSuccess: () => form.setDefaults(),
                    });
                }}
            >
                <label className="grid gap-1 text-sm font-semibold">
                    Asunto
                    <Input
                        className="h-11"
                        maxLength={160}
                        required
                        value={form.data.subject}
                        aria-invalid={!!form.errors.subject}
                        onChange={(e) =>
                            form.setData('subject', e.target.value)
                        }
                    />
                </label>
                {form.errors.subject && (
                    <p role="alert" className="text-sm text-destructive">
                        {form.errors.subject}
                    </p>
                )}
                <label className="grid gap-1 text-sm font-semibold">
                    Cuerpo del mensaje
                    <textarea
                        ref={body}
                        className="min-h-48 w-full rounded-lg border bg-background p-3 text-base font-normal sm:text-sm"
                        maxLength={5000}
                        required
                        value={form.data.body}
                        aria-invalid={!!form.errors.body}
                        onChange={(e) => form.setData('body', e.target.value)}
                    />
                </label>
                {form.errors.body && (
                    <p role="alert" className="text-sm text-destructive">
                        {form.errors.body}
                    </p>
                )}
                <div className="grid gap-2">
                    <p className="text-sm text-muted-foreground">
                        Tocá una variable para insertarla en el mensaje.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {Object.keys(template.example).map((field) => (
                            <Button
                                key={field}
                                variant="outline"
                                type="button"
                                className="min-h-10 max-w-full font-mono text-xs"
                                onClick={() => insert(field)}
                            >
                                {'{' + field + '}'}
                            </Button>
                        ))}
                    </div>
                </div>
                <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
                    <input
                        className="size-5 shrink-0"
                        type="checkbox"
                        role="switch"
                        checked={form.data.enabled}
                        onChange={(e) =>
                            form.setData('enabled', e.target.checked)
                        }
                    />{' '}
                    Enviar este aviso automáticamente
                </label>
                {form.errors.enabled && (
                    <p role="alert" className="text-sm text-destructive">
                        {form.errors.enabled}
                    </p>
                )}
                <div className="flex flex-wrap gap-2">
                    <Button
                        className="min-h-11"
                        disabled={form.processing || !form.isDirty}
                    >
                        <Save className="size-4" />
                        {form.processing ? 'Guardando…' : 'Guardar cambios'}
                    </Button>
                    <Button
                        variant="outline"
                        type="button"
                        className="min-h-11"
                        onClick={() =>
                            form.setData({ ...form.data, ...template.defaults })
                        }
                    >
                        <RotateCcw className="size-4" /> Cargar texto original
                    </Button>
                </div>
                {form.recentlySuccessful && (
                    <p role="status" className="text-sm font-semibold">
                        Cambios guardados.
                    </p>
                )}
            </form>
            <section className="grid min-w-0 gap-3 rounded-2xl border bg-muted/40 p-4 sm:p-5">
                <h2 className="flex items-center gap-2 text-base font-bold">
                    <Eye className="size-5" />
                    Vista previa con datos ficticios
                </h2>
                <div className="overflow-hidden rounded-xl border bg-card">
                    <header className="border-b-4 border-[#8abb20] bg-[#103d65] p-4 text-white">
                        <span className="text-xs">
                            Municipalidad de Fray Mamerto Esquiú
                        </span>
                        <h3 className="text-xl font-bold">{program}</h3>
                    </header>
                    <div className="grid gap-4 p-4 wrap-anywhere">
                        <p className="border-b pb-3 text-sm">
                            <strong>Asunto</strong> ·{' '}
                            {example(form.data.subject)}
                        </p>
                        {module === 'mesa' && (
                            <p className="rounded-lg bg-muted p-3 text-sm">
                                Trámite {template.example.referencia} ·{' '}
                                {template.example.estado}
                            </p>
                        )}
                        <p className="text-sm leading-6 whitespace-pre-wrap">
                            {example(form.data.body)}
                        </p>
                        <span className="w-fit rounded-lg bg-[#103d65] px-4 py-2 text-sm font-bold text-white">
                            {buttonLabel}
                        </span>
                        {module === 'mesa' && (
                            <p className="text-xs text-muted-foreground">
                                El enlace de seguimiento de Mesa de Entrada
                                vence en siete días.
                            </p>
                        )}
                        <p className="border-t pt-3 text-xs text-muted-foreground">
                            Municipalidad de Fray Mamerto Esquiú
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}

export default function MunicipalMail({
    module,
    program,
    returnUrl,
    buttonLabel,
    delivery,
    templates,
}: Props) {
    const [selected, setSelected] = useState(templates[0].key);
    const template =
        templates.find((item) => item.key === selected) ?? templates[0];

    return (
        <div className="mx-auto grid w-full max-w-6xl min-w-0 gap-4 p-4 sm:p-6">
            <Head title={'Correos · ' + program} />
            <Link
                href={returnUrl}
                className="flex min-h-10 w-fit items-center gap-2 text-sm font-semibold"
            >
                <ArrowLeft className="size-4" /> Volver a {program}
            </Link>
            <header className="rounded-2xl bg-[#103d65] p-5 text-white">
                <p className="text-sm text-blue-100">{program}</p>
                <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold">
                    <Mail className="size-6" /> Correos automáticos
                </h1>
            </header>
            {!delivery && (
                <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                    El envío general está desactivado. Podés preparar los
                    mensajes y revisar cómo se verán.
                </p>
            )}
            <label className="grid gap-1 text-sm font-semibold">
                Aviso que querés editar
                <select
                    className="min-h-11 w-full max-w-lg rounded-lg border bg-card px-3"
                    value={template.key}
                    onChange={(e) => {
                        if (
                            document.querySelector(
                                '[data-template-dirty="true"]',
                            ) &&
                            !window.confirm(
                                '¿Cambiar de aviso sin guardar los cambios?',
                            )
                        ) {
                            return;
                        }

                        setSelected(e.target.value);
                    }}
                >
                    {templates.map((item) => (
                        <option key={item.key} value={item.key}>
                            {item.label}
                            {item.enabled ? '' : ' · Pausado'}
                        </option>
                    ))}
                </select>
            </label>
            <TemplateEditor
                key={template.key}
                template={template}
                module={module}
                program={program}
                buttonLabel={buttonLabel}
            />
        </div>
    );
}
