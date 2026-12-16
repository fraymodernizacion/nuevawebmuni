import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Bold,
    Heading2,
    Italic,
    Quote,
    List,
    Images,
    PenLine,
    Eye,
    CalendarClock,
    Trash2,
    Camera,
    Star,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NewsContent } from '@/components/news-content';
import type { NewsCard, Story } from '@/components/news-content';
import { RegistrationSteps } from '@/components/registration-steps';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { index, store, update } from '@/routes/admin/news';

type Article = NewsCard & Story;
type Picture = { src: string; alt: string; file?: File; source?: number };
const steps = [
    { label: 'Redacción', short: 'Texto', icon: PenLine },
    { label: 'Fotos y video', short: 'Fotos', icon: Images },
    { label: 'Publicación', short: 'Fecha', icon: CalendarClock },
    { label: 'Vista previa', short: 'Revisar', icon: Eye },
];
const formats = [
    { label: 'Negrita', icon: Bold, prefix: '**', suffix: '**' },
    { label: 'Cursiva', icon: Italic, prefix: '_', suffix: '_' },
    { label: 'Subtítulo', icon: Heading2, prefix: '## ', suffix: '' },
    { label: 'Cita', icon: Quote, prefix: '> ', suffix: '' },
    { label: 'Lista', icon: List, prefix: '- ', suffix: '' },
];
const input =
    'min-h-11 mt-1 w-full rounded-md border bg-background px-3 py-2 text-base font-normal';
const categories = [
    'Obras y espacios públicos',
    'Gobierno',
    'Comunidad',
    'Cultura',
    'Deportes',
    'Educación',
    'Salud',
    'Turismo',
];
export default function NewsEditor({ article }: { article: Article | null }) {
    const [step, setStep] = useState(0);
    const [message, setMessage] = useState('');
    const [schedule, setSchedule] = useState(article?.status === 'scheduled');
    const textarea = useRef<HTMLTextAreaElement>(null);
    const urls = useRef(new Set<string>());
    const top = useRef<HTMLDivElement>(null);
    const form = useForm({
        title: article?.title ?? '',
        category: article?.category ?? '',
        summary: article?.summary ?? '',
        body: article?.body ?? '',
        author: article?.author ?? '',
        photos: (article?.photos.map((p, source) => ({ ...p, source })) ??
            []) as Picture[],
        caption: article?.caption ?? '',
        video: article?.video ?? '',
        featured: article?.featured ?? false,
        publish_at:
            article?.status === 'scheduled' ? (article.publish_at ?? '') : '',
    });
    const { data, setData, processing } = form;
    useEffect(() => {
        const files = urls.current;

        return () => files.forEach((url) => URL.revokeObjectURL(url));
    }, []);
    useEffect(() => {
        if (!form.isDirty && schedule === (article?.status === 'scheduled')) {
            return;
        }

        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = true;
        };
        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, [form.isDirty, schedule, article?.status]);
    function go(next: number, error = '') {
        setMessage(error);
        setStep(next);
        requestAnimationFrame(() =>
            top.current?.scrollIntoView({ block: 'start' }),
        );
    }
    function format(prefix: string, suffix: string) {
        const field = textarea.current;

        if (!field) {
            return;
        }

        const start = field.selectionStart,
            end = field.selectionEnd;
        const text = data.body.slice(start, end) || 'Texto';
        const marker =
            !suffix && start > 0 && data.body[start - 1] !== '\n'
                ? '\n' + prefix
                : prefix;
        const offset = start + marker.length;
        setData(
            'body',
            data.body.slice(0, start) +
                marker +
                text +
                suffix +
                data.body.slice(end),
        );
        requestAnimationFrame(() => {
            field.focus();
            field.setSelectionRange(offset, offset + text.length);
        });
    }
    function add(files: File[]) {
        setMessage('');

        if (files.length + data.photos.length > 8) {
            setMessage('Podés incluir hasta 8 fotos.');

            return;
        }

        if (
            files.some(
                (f) =>
                    !['image/png', 'image/jpeg', 'image/webp'].includes(
                        f.type,
                    ) || f.size > 5 * 1024 * 1024,
            )
        ) {
            setMessage('Elegí fotos JPG, PNG o WebP de hasta 5 MB cada una.');

            return;
        }

        if (
            files.reduce((sum, file) => sum + file.size, 0) +
                data.photos.reduce((sum, p) => sum + (p.file?.size ?? 0), 0) >
            20 * 1024 * 1024
        ) {
            setMessage(
                'Podés subir hasta 20 MB por guardado. Guardá el borrador antes de sumar más fotos.',
            );

            return;
        }

        setData('photos', [
            ...data.photos,
            ...files.map((file) => {
                const src = URL.createObjectURL(file);
                urls.current.add(src);

                return { file, src, alt: '' };
            }),
        ]);
    }
    function nextStep() {
        if (step === 0 && !data.title.trim()) {
            go(0, 'Escribí el título para continuar.');

            return;
        }

        if (step === 2 && schedule && !data.publish_at) {
            go(2, 'Elegí la fecha y la hora de publicación.');

            return;
        }

        go(step + 1);
    }
    function save(draft: boolean) {
        if (!data.title.trim()) {
            go(0, 'Escribí el título para guardar.');

            return;
        }

        if (
            draft &&
            article &&
            article.status !== 'draft' &&
            !window.confirm(
                article.status === 'published'
                    ? 'La noticia dejará de estar publicada. ¿Pasarla a borrador?'
                    : 'Se cancelará la programación. ¿Pasarla a borrador?',
            )
        ) {
            return;
        }

        if (
            !draft &&
            article?.status === 'published' &&
            schedule &&
            !window.confirm(
                'La noticia quedará oculta hasta la nueva fecha. ¿Continuar?',
            )
        ) {
            return;
        }

        setMessage('');
        form.transform(({ photos, ...values }) => ({
            ...values,
            photos: photos.map(({ file, source, alt }) =>
                file ? { file, alt } : { source, alt },
            ),
            action: draft ? 'draft' : schedule ? 'schedule' : 'publish',
            _method: article ? 'patch' : 'post',
        }));
        form.post(article ? update.url(article.id) : store.url(), {
            onError: (errors) => {
                const [field, error] = Object.entries(errors)[0];
                go(
                    /^(photos|video|caption)/.test(field)
                        ? 1
                        : field === 'publish_at'
                          ? 2
                          : 0,
                    String(error),
                );
            },
        });
    }
    const draftLabel =
        article && article.status !== 'draft'
            ? 'Pasar a borrador'
            : 'Guardar borrador';
    const submitLabel = schedule
        ? 'Programar'
        : article?.status === 'published'
          ? 'Actualizar noticia'
          : 'Publicar ahora';

    return (
        <div className="mx-auto w-full max-w-3xl bg-background px-3 max-md:fixed max-md:inset-0 max-md:z-40 max-md:scroll-pb-24 max-md:overflow-y-auto max-md:overscroll-contain md:p-6">
            <Head title={article ? 'Editar noticia' : 'Nueva noticia'} />
            <div ref={top} className="scroll-mt-16 space-y-4 pb-3">
                <header className="flex items-center justify-between gap-2 bg-background max-md:sticky max-md:top-0 max-md:z-10 max-md:border-b max-md:py-2">
                    <Link
                        href={index()}
                        className="flex min-h-11 items-center gap-1 text-sm font-medium"
                        onClick={(e) => {
                            if (
                                (form.isDirty ||
                                    schedule !==
                                        (article?.status === 'scheduled')) &&
                                !window.confirm(
                                    '¿Salir sin guardar los cambios?',
                                )
                            ) {
                                e.preventDefault();
                            }
                        }}
                    >
                        <ArrowLeft size={17} />
                        Noticias
                    </Link>
                    <Button
                        type="button"
                        disabled={processing}
                        variant="outline"
                        className="min-h-11"
                        onClick={() => save(true)}
                    >
                        {draftLabel}
                    </Button>
                </header>
                <div>
                    <p className="text-sm text-muted-foreground">
                        Paso {step + 1} de 4 · {steps[step].label}
                    </p>
                    <h1 className="text-2xl font-semibold">
                        {article ? 'Editar noticia' : 'Nueva noticia'}
                    </h1>
                </div>
                <RegistrationSteps
                    steps={steps}
                    step={step}
                    goTo={go}
                    processing={processing}
                    ariaLabel="Pasos de la noticia"
                />
                {message && (
                    <p
                        className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
                        role="alert"
                    >
                        {message}
                    </p>
                )}
                <fieldset
                    disabled={processing}
                    className="grid min-w-0 gap-4 rounded-xl border bg-card p-4 text-sm font-medium sm:p-6"
                >
                    {step === 0 && (
                        <>
                            <label>
                                Título
                                <textarea
                                    className={input}
                                    maxLength={180}
                                    rows={2}
                                    value={data.title}
                                    onChange={(e) =>
                                        setData('title', e.target.value)
                                    }
                                    placeholder="¿Qué querés contar?"
                                />
                            </label>
                            <label>
                                Bajada
                                <textarea
                                    rows={3}
                                    maxLength={500}
                                    className={input}
                                    value={data.summary}
                                    onChange={(e) =>
                                        setData('summary', e.target.value)
                                    }
                                    placeholder="Resumí lo más importante en una o dos frases."
                                />
                            </label>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label>
                                    Categoría
                                    <Input
                                        list="categories"
                                        className={input}
                                        maxLength={80}
                                        placeholder="Elegí o escribí una categoría"
                                        value={data.category}
                                        onChange={(e) =>
                                            setData('category', e.target.value)
                                        }
                                    />
                                </label>
                                <datalist id="categories">
                                    {categories.map((c) => (
                                        <option key={c} value={c} />
                                    ))}
                                </datalist>
                                <label>
                                    Área o autor (opcional)
                                    <Input
                                        className={input}
                                        value={data.author}
                                        maxLength={120}
                                        onChange={(e) =>
                                            setData('author', e.target.value)
                                        }
                                    />
                                </label>
                            </div>
                            <div>
                                <label htmlFor="news-body">
                                    Texto de la noticia
                                </label>
                                <div className="mt-2 flex flex-wrap gap-1 rounded-t-lg border bg-muted p-1">
                                    {formats.map(
                                        ({
                                            label,
                                            icon: Icon,
                                            prefix,
                                            suffix,
                                        }) => (
                                            <Button
                                                key={label}
                                                type="button"
                                                variant="ghost"
                                                className="size-11"
                                                aria-label={label}
                                                title={label}
                                                onMouseDown={(e) =>
                                                    e.preventDefault()
                                                }
                                                onClick={() =>
                                                    format(prefix, suffix)
                                                }
                                            >
                                                <Icon />
                                            </Button>
                                        ),
                                    )}
                                </div>
                                <textarea
                                    id="news-body"
                                    ref={textarea}
                                    className="w-full rounded-b-lg border p-3 text-base leading-relaxed font-normal"
                                    rows={9}
                                    maxLength={40000}
                                    value={data.body}
                                    onChange={(e) =>
                                        setData('body', e.target.value)
                                    }
                                    placeholder="Escribí o pegá el contenido…"
                                />
                                <p className="pt-1 text-xs font-normal text-muted-foreground">
                                    Seleccioná texto y tocá un formato. En la
                                    vista previa vas a ver cómo queda.
                                </p>
                            </div>
                        </>
                    )}
                    {step === 1 && (
                        <>
                            <div>
                                <h2 className="text-lg font-semibold">
                                    Portada y galería
                                </h2>
                                <p className="mt-1 font-normal text-muted-foreground">
                                    La primera imagen es la portada. Podés sumar
                                    hasta 8 fotos JPG, PNG o WebP de hasta 5 MB
                                    cada una.
                                </p>
                            </div>
                            <label className="relative flex min-h-24 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-teal-600 bg-teal-500/5 focus-within:ring-2">
                                <Camera />
                                Elegir fotos o sacar una
                                <input
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                                    onChange={(e) => {
                                        add(Array.from(e.target.files ?? []));
                                        e.target.value = '';
                                    }}
                                />
                            </label>
                            {data.photos.map((photo, i) => (
                                <div
                                    key={photo.src}
                                    className="grid gap-2 rounded-lg border p-3"
                                >
                                    <img
                                        className="max-h-48 w-full rounded-md bg-muted object-contain"
                                        src={photo.src}
                                        alt={photo.alt}
                                    />
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        {i === 0 ? (
                                            <span className="text-teal-700 dark:text-teal-300">
                                                Portada
                                            </span>
                                        ) : (
                                            <Button
                                                type="button"
                                                className="min-h-11"
                                                variant="outline"
                                                onClick={() =>
                                                    setData('photos', [
                                                        photo,
                                                        ...data.photos.filter(
                                                            (p) => p !== photo,
                                                        ),
                                                    ])
                                                }
                                            >
                                                Usar de portada
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            className="min-h-11"
                                            variant="ghost"
                                            onClick={() =>
                                                setData(
                                                    'photos',
                                                    data.photos.filter(
                                                        (_, j) => i !== j,
                                                    ),
                                                )
                                            }
                                        >
                                            <Trash2 />
                                            Quitar
                                        </Button>
                                    </div>
                                    <label>
                                        Descripción de la foto {i + 1}
                                        <Input
                                            className={input}
                                            maxLength={200}
                                            value={photo.alt}
                                            onChange={(e) =>
                                                setData(
                                                    'photos',
                                                    data.photos.map((p, j) =>
                                                        i === j
                                                            ? {
                                                                  ...p,
                                                                  alt: e.target
                                                                      .value,
                                                              }
                                                            : p,
                                                    ),
                                                )
                                            }
                                        />
                                    </label>
                                    {i === 0 && (
                                        <label>
                                            Epígrafe (opcional)
                                            <Input
                                                className={input}
                                                maxLength={300}
                                                value={data.caption}
                                                onChange={(e) =>
                                                    setData(
                                                        'caption',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </label>
                                    )}
                                </div>
                            ))}
                            <label>
                                Video de YouTube (opcional)
                                <Input
                                    className={input}
                                    type="url"
                                    placeholder="https://youtu.be/…"
                                    maxLength={255}
                                    value={data.video}
                                    onChange={(e) =>
                                        setData('video', e.target.value)
                                    }
                                />
                            </label>
                        </>
                    )}
                    {step === 2 && (
                        <>
                            <h2 className="text-lg font-semibold">
                                ¿Cuándo querés publicarla?
                            </h2>
                            {[false, true].map((later) => (
                                <label
                                    key={String(later)}
                                    className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border p-3 has-checked:border-teal-600 has-checked:bg-teal-500/5"
                                >
                                    <input
                                        type="radio"
                                        name="delivery"
                                        checked={later === schedule}
                                        onChange={() => setSchedule(later)}
                                        className="size-5 accent-teal-700"
                                    />
                                    {later
                                        ? 'Programar para más adelante'
                                        : article?.status === 'published'
                                          ? 'Mantener publicada'
                                          : 'Al confirmar'}
                                </label>
                            ))}
                            {schedule && (
                                <label>
                                    Fecha y hora de Argentina
                                    <Input
                                        type="datetime-local"
                                        className={input}
                                        value={data.publish_at}
                                        onChange={(e) =>
                                            setData(
                                                'publish_at',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </label>
                            )}
                            <label className="flex min-h-14 items-center gap-3 rounded-lg border p-3">
                                <input
                                    type="checkbox"
                                    checked={data.featured}
                                    onChange={(e) =>
                                        setData('featured', e.target.checked)
                                    }
                                    className="size-5 accent-teal-700"
                                />
                                <Star size={18} />
                                Destacar en la página de inicio
                            </label>
                            <p className="font-normal text-muted-foreground">
                                El inicio muestra hasta tres noticias
                                destacadas, de la más reciente a la más antigua.
                            </p>
                        </>
                    )}
                    {step === 3 && (
                        <>
                            <p className="rounded-lg bg-teal-500/10 p-3">
                                {schedule
                                    ? 'Programada al confirmar para el ' +
                                      data.publish_at
                                          .split('T')[0]
                                          .split('-')
                                          .reverse()
                                          .join('/') +
                                      ' a las ' +
                                      data.publish_at.slice(11) +
                                      ' h de Argentina.'
                                    : 'Revisá la noticia antes de confirmar.'}
                                {data.featured
                                    ? ' Marcada como destacada.'
                                    : ''}
                            </p>
                            <NewsContent
                                story={{
                                    ...data,
                                    publish_at: schedule
                                        ? data.publish_at
                                        : article?.status === 'published'
                                          ? article.publish_at
                                          : null,
                                }}
                            />
                        </>
                    )}
                </fieldset>
            </div>
            <div className="sticky bottom-0 z-10 mt-3 flex items-center justify-between gap-2 border-t bg-background py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {step > 0 && (
                    <Button
                        variant="outline"
                        type="button"
                        className="min-h-12"
                        disabled={processing}
                        onClick={() => go(step - 1)}
                    >
                        <ArrowLeft />
                        Volver
                    </Button>
                )}
                <Button
                    type="button"
                    key={step}
                    className="min-h-12 flex-1"
                    disabled={processing}
                    onClick={() => (step === 3 ? save(false) : nextStep())}
                >
                    {processing
                        ? 'Guardando…'
                        : step === 3
                          ? submitLabel
                          : step === 2
                            ? 'Vista previa'
                            : 'Continuar'}
                    {step < 3 && <ArrowRight />}
                </Button>
            </div>
        </div>
    );
}
