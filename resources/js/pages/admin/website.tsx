import { Head, router, setLayoutProps } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    Check,
    ChevronDown,
    ExternalLink,
    Eye,
    EyeOff,
    ImagePlus,
    Plus,
    Save,
    Trash2,
} from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import type { SiteItem } from '@/lib/website';
import { home, rentas, juzgadoFaltas, sepelio } from '@/routes';
import { index, save } from '@/routes/admin/website';

const areas = {
    website: 'Portada y navegación',
    rentas: 'Rentas',
    juzgado: 'Juzgado de Faltas',
    parque: 'Parque Botánico',
    sepelio: 'Sepelio',
};
type Section = {
    area: keyof typeof areas;
    label: string;
    revision: number;
    fixed: boolean;
    locked: string[];
    max: number;
    fields: Record<string, string>;
    items: SiteItem[];
};
type Draft = SiteItem & { removeImage?: boolean; photo?: File };
const field =
    'w-full min-w-0 rounded-xl border bg-background px-3 py-2.5 text-base font-normal focus:ring-2 focus:ring-blue-400';
const targets = {
    website: home.url(),
    rentas: rentas.url(),
    juzgado: juzgadoFaltas.url(),
    parque: home.url() + '#parque-botanico',
    sepelio: sepelio.url(),
};
function Cover({
    item,
    change,
}: {
    item: Draft;
    change: (patch: Partial<Draft>) => void;
}) {
    const preview = useRef<HTMLImageElement>(null);
    useEffect(() => {
        if (!item.photo || !preview.current) {
            return;
        }

        const url = URL.createObjectURL(item.photo);
        preview.current.src = url;

        return () => URL.revokeObjectURL(url);
    }, [item.photo]);
    const src = item.photo || (!item.removeImage && item.image);

    return (
        <div className="grid gap-2">
            {src && (
                <img
                    className="max-h-52 w-full rounded-xl bg-muted object-contain"
                    alt="Vista previa"
                    ref={preview}
                    src={item.photo ? undefined : (item.image ?? undefined)}
                />
            )}
            <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-medium focus-within:ring-2">
                    <ImagePlus size={17} />
                    {src ? 'Cambiar imagen' : 'Subir imagen'}
                    <input
                        type="file"
                        className="sr-only"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                            const photo = e.target.files?.[0];

                            if (photo) {
                                change({ photo, removeImage: false });
                            }

                            e.target.value = '';
                        }}
                    />
                </label>
                {src && (
                    <button
                        type="button"
                        className="min-h-11 text-sm text-red-600"
                        onClick={() =>
                            change({ photo: undefined, removeImage: true })
                        }
                    >
                        Quitar imagen
                    </button>
                )}
            </div>
            <p className="text-xs text-muted-foreground">
                JPG, PNG o WebP de hasta 6 MB. Para portadas, usá una foto
                horizontal.
            </p>
        </div>
    );
}
function SectionEditor({
    name,
    section,
    dirty,
    setDirty,
}: {
    name: string;
    section: Section;
    dirty: boolean;
    setDirty: (value: boolean) => void;
}) {
    const [items, setItems] = useState<Draft[]>(section.items);
    const [open, setOpen] = useState<string | undefined>(
        section.fixed ? items[0]?.id : undefined,
    );
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);
    function update(next: Draft[]) {
        setItems(next);
        setDirty(true);
        setErrors([]);
    }
    function move(from: number, to: number) {
        const next = [...items];
        [next[from], next[to]] = [next[to], next[from]];
        update(next);
    }
    function add() {
        const id = crypto.randomUUID();
        update([
            ...items,
            {
                id,
                visible: true,
                title: '',
                ...(name === 'alerts' ? { level: 'info' } : {}),
            },
        ]);
        setOpen(id);
        requestAnimationFrame(() =>
            document
                .getElementById('row-' + id)
                ?.scrollIntoView({ block: 'start' }),
        );
    }
    function submit(e: FormEvent) {
        e.preventDefault();
        const data = new FormData();
        data.set('revision', String(section.revision));
        data.set(
            'items',
            JSON.stringify(
                items.map(({ photo, ...item }) => {
                    delete item.image;

                    if (photo) {
                        data.set('photos[' + item.id + ']', photo);
                    }

                    return item;
                }),
            ),
        );
        setSaving(true);
        setErrors([]);
        router.post(save.url(name), data, {
            preserveScroll: true,
            onSuccess: () => setDirty(false),
            onError: (issues) =>
                setErrors(
                    Object.entries(issues).map(([key, message]) => {
                        const [, i, property] = key.split('.');

                        return key.startsWith('items.')
                            ? 'Elemento ' +
                                  (Number(i) + 1) +
                                  ' · ' +
                                  (section.fields[property] ?? '') +
                                  ' — ' +
                                  message
                            : message;
                    }),
                ),
            onFinish: () => setSaving(false),
        });
    }

    return (
        <form onSubmit={submit} noValidate className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold">{section.label}</h2>
                    {!section.fixed && (
                        <p className="text-sm text-muted-foreground">
                            {items.filter((i) => i.visible).length} de{' '}
                            {items.length} visibles
                        </p>
                    )}
                </div>
                {!section.fixed && (
                    <Button
                        type="button"
                        className="min-h-11"
                        onClick={add}
                        disabled={saving || items.length >= section.max}
                    >
                        <Plus />
                        Agregar
                    </Button>
                )}
            </div>
            {name === 'actions' && (
                <p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-950">
                    El orden se aplica al inicio. Si un módulo está desactivado
                    en Portal de Trámites, su acceso queda oculto aunque lo
                    marques como visible.
                </p>
            )}
            <fieldset disabled={saving} className="grid min-w-0 gap-3">
                {!items.length && (
                    <p className="rounded-xl border border-dashed p-7 text-center text-sm text-muted-foreground">
                        Todavía no hay elementos. Usá Agregar para crear el
                        primero.
                    </p>
                )}
                {items.map((item, i) => {
                    const expanded = section.fixed || open === item.id;
                    const locked = section.locked.includes(item.id);
                    const title = item.title || 'Nuevo elemento';
                    const change = (patch: Partial<Draft>) =>
                        update(
                            items.map((row) =>
                                row.id === item.id ? { ...row, ...patch } : row,
                            ),
                        );

                    return (
                        <div
                            key={item.id}
                            id={'row-' + item.id}
                            className="min-w-0 scroll-mt-4 rounded-2xl border bg-card p-3 sm:p-4"
                        >
                            {(!section.fixed || name.endsWith('Contact')) && (
                                <div className="flex flex-wrap items-center gap-1">
                                    {!section.fixed && (
                                        <button
                                            type="button"
                                            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left font-semibold"
                                            onClick={() =>
                                                setOpen(
                                                    expanded
                                                        ? undefined
                                                        : item.id,
                                                )
                                            }
                                            aria-expanded={expanded}
                                        >
                                            <ChevronDown
                                                size={18}
                                                className={
                                                    'shrink-0 ' +
                                                    (expanded
                                                        ? 'rotate-180'
                                                        : '')
                                                }
                                            />
                                            <span className="line-clamp-2 break-words">
                                                {title}
                                            </span>
                                        </button>
                                    )}
                                    <div className="ml-auto flex items-center">
                                        {!section.fixed && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="grid size-11 place-items-center disabled:opacity-25"
                                                    aria-label={
                                                        'Subir ' + title
                                                    }
                                                    disabled={!i}
                                                    onClick={() =>
                                                        move(i, i - 1)
                                                    }
                                                >
                                                    <ArrowUp size={17} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="grid size-11 place-items-center disabled:opacity-25"
                                                    aria-label={
                                                        'Bajar ' + title
                                                    }
                                                    disabled={
                                                        i === items.length - 1
                                                    }
                                                    onClick={() =>
                                                        move(i, i + 1)
                                                    }
                                                >
                                                    <ArrowDown size={17} />
                                                </button>
                                            </>
                                        )}
                                        <button
                                            role="switch"
                                            aria-checked={item.visible}
                                            aria-label={'Mostrar ' + title}
                                            type="button"
                                            className={
                                                'flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-semibold ' +
                                                (item.visible
                                                    ? 'bg-teal-50 text-teal-900'
                                                    : 'bg-muted text-muted-foreground')
                                            }
                                            onClick={() =>
                                                change({
                                                    visible: !item.visible,
                                                })
                                            }
                                        >
                                            {item.visible ? (
                                                <Eye size={16} />
                                            ) : (
                                                <EyeOff size={16} />
                                            )}
                                            {item.visible
                                                ? 'Visible'
                                                : 'Oculto'}
                                        </button>
                                    </div>
                                </div>
                            )}
                            {expanded && (
                                <div className="mt-2 grid min-w-0 gap-4">
                                    {Object.entries(section.fields).map(
                                        ([key, label]) => {
                                            if (key === 'image') {
                                                return (
                                                    <Cover
                                                        key={key}
                                                        item={item}
                                                        change={change}
                                                    />
                                                );
                                            }

                                            if (key === 'url' && locked) {
                                                return null;
                                            }

                                            const value = String(
                                                item[key as keyof Draft] ?? '',
                                            );
                                            const props = {
                                                value,
                                                className: field,
                                                onChange: (e: {
                                                    target: { value: string };
                                                }) =>
                                                    change({
                                                        [key]: e.target.value,
                                                    }),
                                            };

                                            return (
                                                <label
                                                    className="grid min-w-0 gap-1.5 text-sm font-medium"
                                                    key={key}
                                                >
                                                    {label}
                                                    {key === 'level' ? (
                                                        <select {...props}>
                                                            <option value="info">
                                                                Informativo
                                                            </option>
                                                            <option value="warning">
                                                                Importante
                                                            </option>
                                                            <option value="urgent">
                                                                Urgente
                                                            </option>
                                                        </select>
                                                    ) : [
                                                          'text',
                                                          'payment',
                                                          'debt',
                                                          'dates',
                                                      ].includes(key) ? (
                                                        <textarea
                                                            {...props}
                                                            rows={Math.min(
                                                                12,
                                                                Math.max(
                                                                    3,
                                                                    value.split(
                                                                        '\n',
                                                                    ).length,
                                                                ),
                                                            )}
                                                        />
                                                    ) : (
                                                        <input
                                                            {...props}
                                                            inputMode={
                                                                key ===
                                                                    'whatsapp' ||
                                                                key === 'phone'
                                                                    ? 'tel'
                                                                    : key ===
                                                                        'email'
                                                                      ? 'email'
                                                                      : 'text'
                                                            }
                                                            placeholder={
                                                                key === 'url' ||
                                                                key === 'ticket'
                                                                    ? 'https://… o /ruta'
                                                                    : undefined
                                                            }
                                                        />
                                                    )}
                                                </label>
                                            );
                                        },
                                    )}
                                    {!section.fixed && !locked && (
                                        <button
                                            type="button"
                                            className="flex min-h-11 items-center gap-2 text-sm text-red-600"
                                            onClick={() => {
                                                if (
                                                    !item.title ||
                                                    window.confirm(
                                                        '¿Quitar «' +
                                                            title +
                                                            '» de esta sección?',
                                                    )
                                                ) {
                                                    update(
                                                        items.filter(
                                                            (row) =>
                                                                row.id !==
                                                                item.id,
                                                        ),
                                                    );
                                                }
                                            }}
                                        >
                                            <Trash2 size={16} />
                                            Quitar elemento
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </fieldset>
            <div className="sticky bottom-0 z-10 mt-4 grid gap-2 border-t bg-background py-3">
                {errors.length > 0 && (
                    <div
                        className="max-h-32 overflow-y-auto text-sm text-destructive"
                        role="alert"
                    >
                        {errors.map((message, i) => (
                            <p key={i}>{message}</p>
                        ))}
                    </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                        className="text-sm text-muted-foreground"
                        role="status"
                    >
                        {dirty ? (
                            'Cambios sin guardar'
                        ) : section.revision > 0 ? (
                            <span className="flex items-center gap-1">
                                <Check size={16} />
                                Guardado
                            </span>
                        ) : (
                            'Contenido inicial'
                        )}
                    </span>
                    <Button
                        type="submit"
                        className="min-h-11"
                        disabled={!dirty || saving}
                    >
                        <Save />
                        {saving ? 'Guardando…' : 'Guardar y publicar'}
                    </Button>
                </div>
            </div>
        </form>
    );
}
export default function WebsiteAdmin({
    sections,
}: {
    sections: Record<string, Section>;
}) {
    setLayoutProps({ breadcrumbs: [{ title: 'Sitio web', href: index() }] });
    const [name, setName] = useState(Object.keys(sections)[0]);
    const [dirty, setDirty] = useState(false);
    const section = sections[name];
    useEffect(() => {
        if (!dirty) {
            return;
        }

        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        const stop = router.on('before', (e) => {
            if (
                e.detail.visit.method === 'get' &&
                !window.confirm('¿Salir sin guardar los cambios?')
            ) {
                return false;
            }
        });

        return () => {
            stop();
            window.removeEventListener('beforeunload', warn);
        };
    }, [dirty]);
    function choose(key: string) {
        if (
            key === name ||
            (dirty && !window.confirm('¿Cambiar de sección sin guardar?'))
        ) {
            return;
        }

        setName(key);
        setDirty(false);
    }
    const groups = Object.entries(areas)
        .map(([area, title]) => ({
            area,
            title,
            rows: Object.entries(sections).filter(([, s]) => s.area === area),
        }))
        .filter((g) => g.rows.length);

    return (
        <div className="mx-auto w-full max-w-6xl min-w-0 p-3 sm:p-6">
            <Head title="Administración del sitio web" />
            <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Administración del sitio web
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Elegí una sección, revisá el contenido y publicá los
                        cambios.
                    </p>
                </div>
                <a
                    className="flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold"
                    href={targets[section.area]}
                    target="_blank"
                    rel="noreferrer"
                >
                    Ver página pública
                    <ExternalLink size={16} />
                </a>
            </header>
            <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
                <label className="grid min-w-0 gap-2 text-sm font-medium lg:hidden">
                    Sección
                    <select
                        className={field}
                        value={name}
                        onChange={(e) => choose(e.target.value)}
                    >
                        {groups.map((g) => (
                            <optgroup key={g.area} label={g.title}>
                                {g.rows.map(([key, s]) => (
                                    <option key={key} value={key}>
                                        {s.label}
                                    </option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </label>
                <nav
                    aria-label="Secciones del sitio"
                    className="hidden rounded-2xl border p-2 lg:block"
                >
                    {groups.map((g) => (
                        <div key={g.area}>
                            <h2 className="px-3 pt-4 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                {g.title}
                            </h2>
                            {g.rows.map(([key, s]) => (
                                <button
                                    className="block min-h-10 w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-muted aria-pressed:bg-municipal-navy aria-pressed:text-white"
                                    key={key}
                                    aria-pressed={key === name}
                                    onClick={() => choose(key)}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    ))}
                </nav>
                <SectionEditor
                    key={name + section.revision}
                    section={section}
                    name={name}
                    dirty={dirty}
                    setDirty={setDirty}
                />
            </div>
        </div>
    );
}
