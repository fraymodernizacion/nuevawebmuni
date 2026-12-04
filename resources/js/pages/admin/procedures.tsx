import { Head, useForm, setLayoutProps } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { IntakeCatalogEditor } from '@/components/intake-catalog-editor';
import type { IntakeCategory } from '@/components/intake-catalog-editor';
import { ProcedureFields } from '@/components/procedure-fields';
import type {
    ProcedureField,
    ProcedureForm,
} from '@/components/procedure-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { index, update } from '@/routes/admin/procedures';

const states = {
    draft: 'En revisión',
    published: 'Publicado',
    paused: 'Pausado',
};

type Procedure = {
    key: string;
    label: string;
    status: keyof typeof states;
    featured: boolean;
    position: number;
    revision: number;
    draftFields: ProcedureField[];
    form: ProcedureForm;
};

const selectClass =
    'h-9 rounded-md border border-input bg-background px-3 text-sm';

function ProcedureEditor({ procedure }: { procedure: Procedure }) {
    const form = useForm({
        revision: procedure.revision,
        status: procedure.status,
        featured: procedure.featured,
        position: procedure.position,
        fields: procedure.draftFields,
        publish_fields: false,
    });
    const { data, setData } = form;
    const draftPending =
        JSON.stringify(data.fields) !== JSON.stringify(procedure.form.fields);

    function editField(id: string, changes: Partial<ProcedureField>) {
        setData(
            'fields',
            data.fields.map((field) =>
                field.id === id ? { ...field, ...changes } : field,
            ),
        );
    }

    function moveField(from: number, to: number) {
        const fields = [...data.fields];
        [fields[from], fields[to]] = [fields[to], fields[from]];
        setData('fields', fields);
    }

    function save(publishFields: boolean) {
        form.transform((input) => ({
            ...input,
            publish_fields: publishFields,
        }));
        form.patch(update.url(procedure.key), { preserveScroll: true });
    }

    return (
        <section className="grid gap-5 rounded-xl border p-5 sm:p-6">
            <div className="flex flex-wrap justify-between gap-2">
                <h2 className="text-xl font-semibold">{procedure.label}</h2>
                <p className="text-sm text-muted-foreground">
                    {states[procedure.status]} · Formulario v
                    {procedure.form.version}
                </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1.5 text-sm font-medium">
                    Estado en el portal
                    <select
                        className={selectClass}
                        value={data.status}
                        onChange={(event) =>
                            setData(
                                'status',
                                event.target.value as Procedure['status'],
                            )
                        }
                    >
                        {Object.entries(states).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                    Orden
                    <Input
                        type="number"
                        min={0}
                        max={999}
                        value={data.position}
                        onChange={(event) =>
                            setData('position', event.target.valueAsNumber)
                        }
                    />
                </label>
                <label className="flex items-center gap-2 self-end py-2 text-sm font-medium">
                    <input
                        type="checkbox"
                        checked={data.featured}
                        onChange={(event) =>
                            setData('featured', event.target.checked)
                        }
                    />
                    Destacar arriba
                </label>
            </div>
            <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">Campos complementarios</h3>
                    <Button
                        variant="outline"
                        type="button"
                        disabled={data.fields.length >= 12}
                        onClick={() =>
                            setData('fields', [
                                ...data.fields,
                                {
                                    id: crypto.randomUUID(),
                                    label: '',
                                    help: null,
                                    kind: 'text',
                                    required: false,
                                },
                            ])
                        }
                    >
                        <Plus aria-hidden="true" /> Agregar campo
                    </Button>
                </div>
                {!data.fields.length && (
                    <p className="text-sm text-muted-foreground">
                        Este formulario no tiene campos complementarios.
                    </p>
                )}
                {data.fields.map((field, position) => (
                    <div
                        key={field.id}
                        className="grid gap-3 rounded-lg border p-4"
                    >
                        <div className="flex flex-wrap justify-end gap-1">
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label="Subir campo"
                                disabled={position === 0}
                                onClick={() =>
                                    moveField(position, position - 1)
                                }
                            >
                                <ArrowUp aria-hidden="true" />
                            </Button>
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label="Bajar campo"
                                disabled={position === data.fields.length - 1}
                                onClick={() =>
                                    moveField(position, position + 1)
                                }
                            >
                                <ArrowDown aria-hidden="true" />
                            </Button>
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label="Retirar campo"
                                onClick={() =>
                                    setData(
                                        'fields',
                                        data.fields.filter(
                                            ({ id }) => id !== field.id,
                                        ),
                                    )
                                }
                            >
                                <Trash2 aria-hidden="true" />
                            </Button>
                        </div>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Etiqueta
                            <Input
                                maxLength={100}
                                value={field.label}
                                onChange={(event) =>
                                    editField(field.id, {
                                        label: event.target.value,
                                    })
                                }
                            />
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium">
                            Texto de ayuda
                            <Input
                                maxLength={300}
                                value={field.help ?? ''}
                                onChange={(event) =>
                                    editField(field.id, {
                                        help: event.target.value,
                                    })
                                }
                            />
                        </label>
                        <div className="flex flex-wrap gap-4">
                            <label className="flex items-center gap-2 text-sm">
                                Tipo
                                <select
                                    className={selectClass}
                                    value={field.kind}
                                    onChange={(event) =>
                                        editField(field.id, {
                                            kind: event.target
                                                .value as ProcedureField['kind'],
                                        })
                                    }
                                >
                                    <option value="text">Texto corto</option>
                                    <option value="textarea">
                                        Texto largo
                                    </option>
                                </select>
                            </label>
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={field.required}
                                    onChange={(event) =>
                                        editField(field.id, {
                                            required: event.target.checked,
                                        })
                                    }
                                />
                                Obligatorio
                            </label>
                        </div>
                    </div>
                ))}
            </div>
            {draftPending && (
                <details className="rounded-lg border p-4">
                    <summary className="cursor-pointer font-medium">
                        Vista previa del borrador
                    </summary>
                    <fieldset disabled className="mt-4">
                        <ProcedureFields
                            form={{
                                version: procedure.form.version + 1,
                                fields: data.fields,
                            }}
                        />
                    </fieldset>
                </details>
            )}
            {Object.keys(form.errors).length > 0 && (
                <ul
                    role="alert"
                    className="grid gap-1 text-sm text-red-700 dark:text-red-300"
                >
                    {Object.entries(form.errors).map(([key, message]) => (
                        <li key={key}>{message}</li>
                    ))}
                </ul>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    variant="outline"
                    disabled={!form.isDirty || form.processing}
                    onClick={() => save(false)}
                >
                    Guardar estado y borrador
                </Button>
                <Button
                    type="button"
                    disabled={!draftPending || form.processing}
                    onClick={() => save(true)}
                >
                    Publicar campos
                </Button>
            </div>
        </section>
    );
}

export default function Procedures({
    procedures,
    intake,
}: {
    procedures: Procedure[];
    intake: IntakeCategory[];
}) {
    setLayoutProps({
        breadcrumbs: [{ title: 'Portal de Trámites', href: index() }],
    });

    return (
        <>
            <Head title="Administrar trámites" />
            <div className="mx-auto grid w-full max-w-5xl gap-5 p-4 sm:p-6">
                <header>
                    <h1 className="text-2xl font-semibold">
                        Administrar trámites
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        La publicación controla el catálogo y la recepción de
                        nuevas solicitudes. Los cupos y fechas se configuran en
                        cada trámite.
                    </p>
                    <a
                        href="#catalogo-mesa-de-entrada"
                        className="mt-3 inline-block text-sm font-medium underline underline-offset-4"
                    >
                        Ir al catálogo de Mesa de Entrada
                    </a>
                </header>
                {procedures.map((procedure) => (
                    <ProcedureEditor
                        key={procedure.key + ':' + procedure.revision}
                        procedure={procedure}
                    />
                ))}
                <IntakeCatalogEditor categories={intake} />
            </div>
        </>
    );
}
