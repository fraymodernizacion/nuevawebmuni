import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    revision: string;
    fields: Field[];
};

export type IntakeCategory = Entry & { subtypes: Entry[] };
type Selection = { categoryId: number; subtypeId?: number };
type EditableField = Omit<Field, 'options'> & { optionsText: string };

function IntakeEntryEditor({
    entry,
    category,
    subtype,
}: {
    entry: Entry;
    category: IntakeCategory;
    subtype: boolean;
}) {
    const form = useForm({
        revision: entry.revision,
        status: entry.status,
        fields: entry.fields.map(({ options, ...field }) => ({
            ...field,
            type: field.type ?? 'text',
            required: field.required ?? false,
            optionsText: (options ?? []).join('\n'),
        })) as EditableField[],
    });

    function editField(name: string, changes: Partial<EditableField>) {
        form.setData(
            'fields',
            form.data.fields.map((field) =>
                field.name === name ? { ...field, ...changes } : field,
            ),
        );
    }

    function save() {
        form.transform(({ fields, ...data }) => ({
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
        }));
        form.patch(
            subtype ? updateSubtype.url(entry.id) : updateType.url(entry.id),
            {
                preserveScroll: true,
            },
        );
    }

    return (
        <form
            className="grid content-start gap-4 rounded-lg border p-4"
            onSubmit={(event) => {
                event.preventDefault();
                save();
            }}
        >
            <h3 className="text-lg font-semibold">{entry.name}</h3>
            {subtype && category.status !== 'published' && (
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
            {(!category.subtypes.length || subtype) && (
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
                Guardar cambios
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
            className="grid scroll-mt-4 gap-4 rounded-xl border p-5 sm:p-6"
        >
            <h2 className="text-xl font-semibold">
                Catálogo de Mesa de Entrada
            </h2>
            <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <div className="grid gap-3">
                    <label className="grid gap-1.5 text-sm font-medium">
                        Buscar categoría o trámite
                        <Input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </label>
                    <div className="grid max-h-[32rem] content-start gap-2 overflow-y-auto">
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
                                            className="flex justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted aria-pressed:bg-muted"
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
                                                className="flex justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted aria-pressed:bg-muted"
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
                {entry && category && (
                    <IntakeEntryEditor
                        key={`${category.id}:${subtype?.id ?? 'category'}:${entry.revision}`}
                        entry={entry}
                        category={category}
                        subtype={Boolean(subtype)}
                    />
                )}
            </div>
        </section>
    );
}
