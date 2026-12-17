import { Head, router, useForm, setLayoutProps } from '@inertiajs/react';
import {
    ArrowDown,
    Lightbulb,
    ClipboardList,
    FileSearch,
    Search,
    ExternalLink,
    ArrowUp,
    Plus,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { CitizenModules } from '@/components/citizen-navigation';
import { IntakeCatalogEditor } from '@/components/intake-catalog-editor';
import type { IntakeCategory } from '@/components/intake-catalog-editor';
import { ProcedureFields } from '@/components/procedure-fields';
import type {
    ProcedureField,
    ProcedureForm,
} from '@/components/procedure-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { home } from '@/routes';
import { index, update, visibility } from '@/routes/admin/procedures';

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

const switches = [
    {
        key: 'intake',
        label: 'Mesa de Entrada',
        icon: ClipboardList,
        description: 'Catálogo de trámites y recepción de nuevas solicitudes.',
    },
    {
        key: 'lighting',
        label: 'Reclamar por alumbrado',
        icon: Lightbulb,
        description: 'Formulario para informar problemas de iluminación.',
    },
    {
        key: 'tracking',
        label: 'Seguir mi trámite',
        icon: FileSearch,
        description: 'Consulta por número de reclamo o expediente y DNI.',
    },
] as const;
const groups = [
    {
        title: 'Página de inicio',
        description:
            'Estos controles solo cambian lo que se muestra en la portada.',
        items: [
            {
                key: 'home_search',
                label: 'Buscador del inicio',
                icon: Search,
                description: 'Campo de búsqueda sobre la foto de portada.',
            },
            {
                key: 'home_tracking',
                label: 'Seguimiento de gestiones',
                icon: FileSearch,
                description:
                    'Sección del inicio y accesos a ella, incluida la barra del celular.',
            },
        ],
    },
    {
        title: 'Mi cuenta',
        description:
            'Estos controles solo cambian lo que se muestra en el Portal de Trámites. El acceso con Mi Catamarca se mantiene.',
        items: [
            {
                key: 'account_search',
                label: 'Buscador de Mi cuenta',
                icon: Search,
                description: 'Campo de búsqueda de trámites y servicios.',
            },
            {
                key: 'account_start',
                label: 'Iniciar una gestión',
                icon: ClipboardList,
                description:
                    'Accesos a los servicios habilitados de alumbrado y Mesa de Entrada.',
            },
            {
                key: 'account_tracking',
                label: 'Seguimiento',
                icon: FileSearch,
                description:
                    'Consultas de reclamos y expedientes dentro de Mi cuenta.',
            },
        ],
    },
    {
        title: 'Módulos visibles para el vecino',
        description:
            'Desactivar un módulo oculta sus accesos en todo el sitio y bloquea el ingreso directo a sus formularios. Seguir mi trámite controla el seguimiento en ambas páginas.',
        items: switches,
    },
] as const;
const tabs = ['Visibilidad', 'Trámites', 'Inscripciones'] as const;

export default function Procedures({
    procedures,
    intake,
    citizenModules,
}: {
    procedures: Procedure[];
    intake: IntakeCategory[];
    citizenModules: CitizenModules;
}) {
    setLayoutProps({
        breadcrumbs: [{ title: 'Portal de Trámites', href: index() }],
    });
    const [section, setSection] = useState<(typeof tabs)[number]>(
        typeof window !== 'undefined' &&
            window.location.hash === '#catalogo-mesa-de-entrada'
            ? 'Trámites'
            : 'Visibilidad',
    );
    const [busy, setBusy] = useState<keyof CitizenModules>();
    const [message, setMessage] = useState('');
    function toggle(key: keyof CitizenModules, label: string) {
        const enabled = !citizenModules[key];
        setBusy(key);
        setMessage('');
        router.patch(
            visibility.url(key),
            { enabled },
            {
                preserveScroll: true,
                onSuccess: () =>
                    setMessage(
                        label + (enabled ? ' se activó.' : ' se desactivó.'),
                    ),
                onError: () =>
                    setMessage('No se pudo guardar. Volvé a intentar.'),
                onFinish: () => setBusy(undefined),
            },
        );
    }

    return (
        <>
            <Head title="Administrar trámites" />
            <div className="mx-auto grid w-full max-w-5xl min-w-0 content-start gap-5 p-3 sm:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            Portal de Trámites
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Administrá los servicios disponibles para los
                            vecinos.
                        </p>
                    </div>
                    <a
                        className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold"
                        href={home.url()}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Ver portal público <ExternalLink size={16} />
                    </a>
                </header>
                <nav
                    aria-label="Administración de trámites"
                    className="grid grid-cols-3 rounded-xl bg-muted p-1"
                >
                    {tabs.map((t) => (
                        <button
                            key={t}
                            type="button"
                            aria-pressed={section === t}
                            className="min-h-11 rounded-lg text-xs font-semibold aria-pressed:bg-background aria-pressed:shadow-sm sm:text-sm"
                            onClick={() => setSection(t)}
                        >
                            {t}
                        </button>
                    ))}
                </nav>
                <div hidden={section !== 'Visibilidad'}>
                    <p className="mb-3 text-sm text-muted-foreground">
                        Los cambios se guardan al instante.
                    </p>
                    {groups.map(({ title, description, items }) => (
                        <section
                            key={title}
                            className="mb-4 overflow-hidden rounded-2xl border bg-card"
                        >
                            <div className="border-b p-4 sm:p-6">
                                <h2 className="text-lg font-semibold">
                                    {title}
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {description}
                                </p>
                            </div>
                            <div className="divide-y">
                                {items.map(
                                    ({
                                        key,
                                        label,
                                        description,
                                        icon: Icon,
                                    }) => (
                                        <button
                                            key={key}
                                            type="button"
                                            role="switch"
                                            aria-checked={citizenModules[key]}
                                            aria-label={label}
                                            disabled={!!busy}
                                            onClick={() => toggle(key, label)}
                                            className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/40 disabled:opacity-70 sm:gap-4 sm:p-6"
                                        >
                                            <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-muted sm:grid">
                                                <Icon size={21} />
                                            </span>
                                            <span className="grow">
                                                <span className="block font-semibold">
                                                    {label}
                                                </span>
                                                <span className="mt-1 block text-sm text-muted-foreground">
                                                    {description}
                                                </span>
                                            </span>
                                            <span className="grid shrink-0 justify-items-center gap-1">
                                                <span
                                                    className={
                                                        'flex h-7 w-12 items-center rounded-full p-1 ' +
                                                        (citizenModules[key]
                                                            ? 'bg-teal-700'
                                                            : 'bg-slate-500')
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            'size-5 rounded-full bg-white shadow transition-transform ' +
                                                            (citizenModules[key]
                                                                ? 'translate-x-5'
                                                                : '')
                                                        }
                                                    />
                                                </span>
                                                <span className="text-xs font-medium">
                                                    {busy === key
                                                        ? 'Guardando…'
                                                        : citizenModules[key]
                                                          ? 'Activo'
                                                          : 'Inactivo'}
                                                </span>
                                            </span>
                                        </button>
                                    ),
                                )}
                            </div>
                        </section>
                    ))}
                    <p className="mt-3 text-sm text-muted-foreground">
                        El seguimiento funciona por separado. Se conservan las
                        solicitudes, los comprobantes y los enlaces de respuesta
                        ya emitidos.
                    </p>
                    <p className="mt-2 font-medium" role="status">
                        {message}
                    </p>
                </div>
                <div hidden={section !== 'Trámites'}>
                    {!citizenModules.intake && (
                        <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
                            Mesa de Entrada está desactivada. Podés editar el
                            catálogo, pero los vecinos no podrán acceder hasta
                            que la actives.
                        </p>
                    )}
                    <IntakeCatalogEditor categories={intake} />
                </div>
                <div hidden={section !== 'Inscripciones'}>
                    <div className="grid gap-4">
                        <p className="text-sm text-muted-foreground">
                            En revisión oculta el trámite. Pausado mantiene la
                            información visible y cierra las inscripciones.
                            Configurá los cupos y fechas en cada módulo.
                        </p>
                        {procedures.map((procedure) => (
                            <ProcedureEditor
                                key={procedure.key + ':' + procedure.revision}
                                procedure={procedure}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}
