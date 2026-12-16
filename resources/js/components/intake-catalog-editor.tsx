import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { store } from '@/routes/admin/procedures';
import { update as updateSubtype } from '@/routes/admin/procedures/intake-subtypes';
import { update as updateType } from '@/routes/admin/procedures/intake-types';

const states = {
    published: 'Publicado',
    paused: 'Pausado',
    draft: 'En revisión',
} as const;

const fieldTypes = {
    text: 'Texto corto',
    textarea: 'Texto largo',
    date: 'Fecha',
    time: 'Hora',
    select: 'Lista de opciones',
} as const;

const selectClass =
    'h-9 rounded-md border border-input bg-background px-3 text-sm';

type Field = {
    name: string;
    label: string;
    type?: keyof typeof fieldTypes;
    required?: boolean;
    options?: string[];
};

type Entry = {
    id: number;
    name: string;
    status: keyof typeof states;
    description: string | null;
    requirements: string[];
    cost_information: string | null;
    details_revision: string;
    revision: string;
    fields: Field[];
};

export type IntakeCategory = Entry & { subtypes: Entry[] };
type Selection = { categoryId: number; subtypeId?: number };
type EditableField = Omit<Field, 'options'> & { optionsText: string };

function IntakeEntryEditor({
    entry,
    category,
    categories,
    onSaved,
    subtype,
}: {
    entry: Entry;
    category?: IntakeCategory;
    categories: IntakeCategory[];
    onSaved: (name: string) => void;
    subtype: boolean;
}) {
    const creating = entry.id === 0;
    const form = useForm({
        name: entry.name,
        description: entry.description ?? '',
        requirements: entry.requirements.join('\n'),
        cost_information: entry.cost_information ?? '',
        category_id: '',
        revision: entry.revision,
        status: entry.status,
        fields: entry.fields.map(({ options, ...field }) => ({
            ...field,
            type: field.type ?? 'text',
            required: field.required ?? false,
            optionsText: (options ?? []).join('\n'),
        })) as EditableField[],
    });

    const parent = creating
        ? categories.find((c) => String(c.id) === form.data.category_id)
        : category;
    function editField(name: string, changes: Partial<EditableField>) {
        form.setData(
            'fields',
            form.data.fields.map((field) =>
                field.name === name ? { ...field, ...changes } : field,
            ),
        );
    }

    function save() {
        form.transform(
            ({ fields, revision, category_id, requirements, ...data }) => ({
                ...(creating
                    ? { category_id: category_id || null }
                    : { revision, details_revision: entry.details_revision }),
                requirements: requirements
                    .split('\n')
                    .map((r) => r.trim())
                    .filter(Boolean),
                ...data,
                fields: fields.map(({ optionsText, ...field }) => ({
                    ...field,
                    ...(field.type === 'select'
                        ? {
                              options: [
                                  ...new Set(
                                      optionsText
                                          .split('\n')
                                          .map((option) => option.trim())
                                          .filter(Boolean),
                                  ),
                              ],
                          }
                        : {}),
                })),
            }),
        );
        const options = {
            preserveScroll: true,
            onSuccess: () => onSaved(form.data.name),
        };

        if (creating) {
            form.post(store.url(), options);
        } else {
            form.patch(
                subtype
                    ? updateSubtype.url(entry.id)
                    : updateType.url(entry.id),
                options,
            );
        }
    }

    return (
        <form
            className="grid min-w-0 content-start gap-4 rounded-xl border p-3 sm:p-5"
            onSubmit={(event) => {
                event.preventDefault();
                save();
            }}
        >
            <h3 className="text-lg font-semibold">
                {creating ? 'Nuevo trámite' : entry.name}
            </h3>
            {creating && (
                <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                    Categoría
                    <select
                        className={selectClass + ' w-full min-w-0'}
                        value={form.data.category_id}
                        onChange={(event) =>
                            form.setData('category_id', event.target.value)
                        }
                    >
                        <option value="">Trámite independiente</option>
                        {categories
                            .filter((c) => c.subtypes.length)
                            .map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                    {c.status === 'paused' ? ' (pausada)' : ''}
                                </option>
                            ))}
                    </select>
                </label>
            )}
            <label className="grid gap-1.5 text-sm font-medium">
                Nombre
                <Input
                    required
                    maxLength={255}
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
                Descripción
                <textarea
                    required={(!creating && !subtype) || (creating && !parent)}
                    maxLength={255}
                    className="min-h-20 rounded-md border p-3"
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
                Requisitos (uno por línea)
                <textarea
                    className="min-h-24 rounded-md border p-3"
                    value={form.data.requirements}
                    onChange={(e) =>
                        form.setData('requirements', e.target.value)
                    }
                />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
                Costo o gratuidad
                <Input
                    maxLength={255}
                    value={form.data.cost_information}
                    onChange={(e) =>
                        form.setData('cost_information', e.target.value)
                    }
                />
            </label>
            {(subtype || creating) && parent?.status === 'paused' && (
                <p className="text-sm text-muted-foreground">
                    La categoría está pausada. Publicala para que sus trámites
                    publicados aparezcan en Mesa de Entrada.
                </p>
            )}
            <label className="grid gap-1.5 text-sm font-medium">
                Estado
                <select
                    className={selectClass}
                    value={form.data.status}
                    onChange={(event) =>
                        form.setData(
                            'status',
                            event.target.value as Entry['status'],
                        )
                    }
                >
                    <option value="published">{states.published}</option>
                    <option value="paused">{states.paused}</option>
                    {subtype && <option value="draft">{states.draft}</option>}
                </select>
            </label>
            {(!category?.subtypes.length || subtype) && (
                <>
                    <h4 className="font-medium">Campos del formulario</h4>
                    {form.data.fields.map((field) => (
                        <fieldset
                            className="grid gap-3 rounded border p-3"
                            key={field.name}
                        >
                            <label className="grid gap-1.5 text-sm font-medium">
                                Etiqueta
                                <Input
                                    required
                                    maxLength={200}
                                    value={field.label}
                                    onChange={(event) =>
                                        editField(field.name, {
                                            label: event.target.value,
                                        })
                                    }
                                />
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Tipo
                                <select
                                    className={selectClass}
                                    value={field.type}
                                    onChange={(event) =>
                                        editField(field.name, {
                                            type: event.target
                                                .value as Field['type'],
                                        })
                                    }
                                >
                                    {Object.entries(fieldTypes).map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </label>
                            {field.type === 'select' && (
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Opciones, una por línea
                                    <textarea
                                        className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        required
                                        value={field.optionsText}
                                        onChange={(event) =>
                                            editField(field.name, {
                                                optionsText: event.target.value,
                                            })
                                        }
                                    />
                                </label>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <label className="flex items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={field.required}
                                        onChange={(event) =>
                                            editField(field.name, {
                                                required: event.target.checked,
                                            })
                                        }
                                    />
                                    Obligatorio
                                </label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    aria-label={`Quitar ${field.label || 'campo'}`}
                                    onClick={() =>
                                        form.setData(
                                            'fields',
                                            form.data.fields.filter(
                                                (item) =>
                                                    item.name !== field.name,
                                            ),
                                        )
                                    }
                                >
                                    Quitar campo
                                </Button>
                            </div>
                        </fieldset>
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        className="w-fit"
                        disabled={form.data.fields.length >= 50}
                        onClick={() =>
                            form.setData('fields', [
                                ...form.data.fields,
                                {
                                    name: `campo_${crypto.randomUUID().replaceAll('-', '')}`,
                                    label: '',
                                    type: 'text',
                                    required: false,
                                    optionsText: '',
                                },
                            ])
                        }
                    >
                        Agregar campo
                    </Button>
                </>
            )}
            {Object.keys(form.errors).length > 0 && (
                <ul
                    role="alert"
                    className="grid gap-1 text-sm text-destructive"
                >
                    {Object.entries(form.errors).map(([key, message]) => (
                        <li key={key}>{message}</li>
                    ))}
                </ul>
            )}
            <Button
                type="submit"
                className="w-fit"
                disabled={!form.isDirty || form.processing}
            >
                {form.processing
                    ? 'Guardando…'
                    : creating
                      ? 'Crear trámite'
                      : 'Guardar cambios'}
            </Button>
        </form>
    );
}

function normalize(value: string) {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
}

export function IntakeCatalogEditor({
    categories,
}: {
    categories: IntakeCategory[];
}) {
    const [creating, setCreating] = useState(false);
    const [notice, setNotice] = useState('');
    const [search, setSearch] = useState('');
    const [selection, setSelection] = useState<Selection>();
    const query = normalize(search.trim());
    const category = categories.find(({ id }) => id === selection?.categoryId);
    const subtype = category?.subtypes.find(
        ({ id }) => id === selection?.subtypeId,
    );
    const entry = subtype ?? category;
    const visible = categories.filter(
        (item) =>
            normalize(item.name).includes(query) ||
            item.subtypes.some(({ name }) => normalize(name).includes(query)),
    );

    return (
        <section
            id="catalogo-mesa-de-entrada"
            className="grid min-w-0 scroll-mt-4 gap-4 rounded-xl border p-3 sm:p-6"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">
                    Catálogo de Mesa de Entrada
                </h2>
                <Button
                    type="button"
                    className="min-h-11"
                    onClick={() => {
                        setNotice('');
                        setSelection(undefined);
                        setCreating(!creating && !entry);
                    }}
                >
                    {creating || entry
                        ? 'Volver al catálogo'
                        : '+ Nuevo trámite'}
                </Button>
            </div>
            {notice && !entry && !creating && (
                <p
                    role="status"
                    className="rounded-lg bg-teal-50 p-3 text-sm text-teal-950"
                >
                    {notice}
                </p>
            )}
            {!creating && !entry && (
                <div className="grid gap-3">
                    <label className="grid gap-1.5 text-sm font-medium">
                        Buscar categoría o trámite
                        <Input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </label>
                    <div className="grid max-h-[60dvh] content-start gap-2 overflow-y-auto">
                        {visible.map((item) => {
                            const results = normalize(item.name).includes(query)
                                ? item.subtypes
                                : item.subtypes.filter(({ name }) =>
                                      normalize(name).includes(query),
                                  );

                            return (
                                <details
                                    key={item.id}
                                    open={query ? true : undefined}
                                    className="rounded-lg border p-3"
                                >
                                    <summary className="cursor-pointer font-medium">
                                        {item.name}
                                    </summary>
                                    <div className="mt-2 grid gap-1">
                                        <button
                                            type="button"
                                            className="flex min-h-11 items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted aria-pressed:bg-muted"
                                            aria-pressed={
                                                category?.id === item.id &&
                                                !subtype
                                            }
                                            onClick={() =>
                                                setSelection({
                                                    categoryId: item.id,
                                                })
                                            }
                                        >
                                            {item.subtypes.length
                                                ? 'Editar categoría'
                                                : 'Editar trámite'}
                                            <span className="shrink-0 text-muted-foreground">
                                                {states[item.status]}
                                            </span>
                                        </button>
                                        {results.map((child) => (
                                            <button
                                                key={child.id}
                                                type="button"
                                                className="flex min-h-11 items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted aria-pressed:bg-muted"
                                                aria-pressed={
                                                    subtype?.id === child.id
                                                }
                                                onClick={() =>
                                                    setSelection({
                                                        categoryId: item.id,
                                                        subtypeId: child.id,
                                                    })
                                                }
                                            >
                                                {child.name}
                                                <span className="shrink-0 text-muted-foreground">
                                                    {states[child.status]}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </details>
                            );
                        })}
                        {!visible.length && (
                            <p className="text-sm text-muted-foreground">
                                {categories.length
                                    ? 'No encontramos trámites con esa búsqueda.'
                                    : 'El catálogo de Mesa de Entrada está vacío.'}
                            </p>
                        )}
                    </div>
                </div>
            )}
            {(creating || entry) && (
                <IntakeEntryEditor
                    key={
                        entry
                            ? String(category?.id) +
                              ':' +
                              entry.id +
                              ':' +
                              entry.revision +
                              entry.details_revision
                            : 'new'
                    }
                    entry={
                        entry ?? {
                            id: 0,
                            name: '',
                            revision: '',
                            status: 'paused',
                            fields: [],
                            requirements: [],
                            description: '',
                            cost_information: '',
                            details_revision: '',
                        }
                    }
                    category={category}
                    categories={categories}
                    subtype={Boolean(subtype)}
                    onSaved={(name) => {
                        setNotice('Se guardó «' + name + '».');
                        setSelection(undefined);
                        setCreating(false);
                        setSearch(name);
                    }}
                />
            )}
        </section>
    );
}
