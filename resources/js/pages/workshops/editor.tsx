import { Form, Link } from '@inertiajs/react';
import {
    CalendarDays,
    ClipboardList,
    Globe,
    MapPin,
    Image,
    SlidersHorizontal,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CoverEditor } from '@/components/workshops/cover';
import { index, store, update } from '@/routes/admin/workshops';
import ScheduleEditor, {
    initialSchedule,
    scheduleError,
    scheduleText,
} from './schedule-editor';
import type { Workshop } from './types';

export function Section({
    icon: Icon,
    title,
    children,
}: {
    icon: LucideIcon;
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-5">
            <h3 className="flex items-center gap-2 text-base font-semibold">
                <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Icon aria-hidden="true" className="size-4" />
                </span>
                {title}
            </h3>
            {children}
        </section>
    );
}

export function Field({
    label,
    error,
    hint,
    children,
}: {
    label: string;
    error?: string;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <label className="grid min-w-0 content-start gap-1.5 text-sm font-medium">
            {label}
            {children}
            {hint && (
                <span className="text-xs font-normal text-muted-foreground">
                    {hint}
                </span>
            )}
            {error && (
                <span className="text-sm font-normal text-destructive">
                    {error}
                </span>
            )}
        </label>
    );
}

function Setting({
    name,
    title,
    children,
    checked,
    onChange,
    error,
}: {
    name: string;
    title: string;
    children: ReactNode;
    checked: boolean;
    onChange: (checked: boolean) => void;
    error?: string;
}) {
    return (
        <div className="grid gap-1 rounded-xl border p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
                <span>
                    <span className="block text-sm font-semibold">{title}</span>
                    <span className="block text-xs leading-5 text-muted-foreground">
                        {children}
                    </span>
                </span>
                <input type="hidden" name={name} value={checked ? '1' : '0'} />
                <span className="relative grid min-h-11 shrink-0 place-items-center">
                    <input
                        type="checkbox"
                        role="switch"
                        aria-label={title}
                        checked={checked}
                        onChange={(e) => onChange(e.target.checked)}
                        className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
                    />
                    <span
                        aria-hidden="true"
                        className="grid h-6 w-11 items-center rounded-full border bg-muted px-0.5 peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-checked:[&>span]:translate-x-5"
                    >
                        <span className="size-[18px] rounded-full border bg-background shadow-sm transition-transform motion-reduce:transition-none" />
                    </span>
                </span>
            </label>
            {error && <span className="text-sm text-destructive">{error}</span>}
        </div>
    );
}

export const inputStyle = 'h-11 text-base sm:text-sm';

export default function WorkshopEditor({ workshop }: { workshop?: Workshop }) {
    const [name, setName] = useState(workshop?.name ?? '');
    const [venue, setVenue] = useState(workshop?.venue ?? '');
    const [schedule, setSchedule] = useState(() =>
        initialSchedule(workshop?.schedule ?? ''),
    );
    const [attempted, setAttempted] = useState(false);
    const scheduleIssue = scheduleError(schedule);
    const [capacity, setCapacity] = useState(String(workshop?.capacity ?? ''));
    const [visible, setVisible] = useState(workshop?.visible ?? true);
    const [open, setOpen] = useState(workshop?.open ?? false);
    const [full, setFull] = useState(workshop?.forced_full ?? false);
    const enrolled = workshop?.registrations_count ?? 0;
    const remaining = capacity
        ? Math.max(0, Number(capacity) - enrolled)
        : null;
    const publicStatus = !visible
        ? 'Oculto del catálogo'
        : !open
          ? 'Inscripción cerrada'
          : full || remaining === 0
            ? 'Sin vacantes'
            : 'Inscripción abierta';

    return (
        <Form
            {...(workshop ? update.form(workshop.id) : store.form())}
            className="grid min-w-0 gap-4"
            options={{ preserveScroll: 'errors' }}
            onBefore={() => {
                setAttempted(true);

                return scheduleIssue === null;
            }}
        >
            {({ errors, processing }) => (
                <>
                    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(17rem,1fr)]">
                        <div className="grid min-w-0 gap-4">
                            <Section
                                icon={ClipboardList}
                                title="Información del taller"
                            >
                                <Field
                                    label="Nombre del taller"
                                    error={errors.name}
                                >
                                    <Input
                                        className={inputStyle}
                                        required
                                        name="name"
                                        maxLength={150}
                                        autoComplete="off"
                                        placeholder="Ej. Cerámica para principiantes"
                                        value={name}
                                        onChange={(e) =>
                                            setName(e.target.value)
                                        }
                                        aria-invalid={!!errors.name}
                                    />
                                </Field>
                                <Field
                                    label="Sede y dirección"
                                    error={errors.venue}
                                >
                                    <Input
                                        className={inputStyle}
                                        required
                                        maxLength={255}
                                        name="venue"
                                        placeholder="Ej. Polideportivo Evita"
                                        value={venue}
                                        onChange={(e) =>
                                            setVenue(e.target.value)
                                        }
                                        aria-invalid={!!errors.venue}
                                    />
                                </Field>
                                <Field
                                    label="Docente o responsable (opcional)"
                                    error={errors.instructor}
                                >
                                    <Input
                                        className={inputStyle}
                                        name="instructor"
                                        maxLength={150}
                                        defaultValue={
                                            workshop?.instructor ?? ''
                                        }
                                        aria-invalid={!!errors.instructor}
                                    />
                                </Field>
                                <Field
                                    label="Descripción (opcional)"
                                    error={errors.description}
                                >
                                    <textarea
                                        name="description"
                                        rows={3}
                                        maxLength={1500}
                                        defaultValue={
                                            workshop?.description ?? ''
                                        }
                                        placeholder="Contá qué se hace y qué materiales hay que llevar."
                                        aria-invalid={!!errors.description}
                                        className="min-h-24 w-full resize-y rounded-md border bg-transparent px-3 py-2 text-base placeholder:text-muted-foreground sm:text-sm"
                                    />
                                </Field>
                            </Section>
                            <Section
                                icon={CalendarDays}
                                title="Días y horarios"
                            >
                                <ScheduleEditor
                                    schedule={schedule}
                                    onChange={setSchedule}
                                    error={
                                        (attempted && scheduleIssue) ||
                                        errors.schedule
                                    }
                                />
                            </Section>
                            <Section
                                icon={SlidersHorizontal}
                                title="Edades y cupo"
                            >
                                <div className="grid grid-cols-2 gap-3">
                                    <Field
                                        label="Edad mínima"
                                        error={errors.min_age}
                                    >
                                        <Input
                                            className={inputStyle}
                                            type="number"
                                            inputMode="numeric"
                                            name="min_age"
                                            min={0}
                                            max={120}
                                            required
                                            defaultValue={
                                                workshop?.min_age ?? 0
                                            }
                                            aria-invalid={!!errors.min_age}
                                        />
                                    </Field>
                                    <Field
                                        label="Edad máxima"
                                        error={errors.max_age}
                                    >
                                        <Input
                                            className={inputStyle}
                                            type="number"
                                            inputMode="numeric"
                                            name="max_age"
                                            min={0}
                                            max={120}
                                            placeholder="Sin máximo"
                                            defaultValue={
                                                workshop?.max_age ?? ''
                                            }
                                            aria-invalid={!!errors.max_age}
                                        />
                                    </Field>
                                </div>
                                <Field
                                    label="Cupo para inscripciones en línea"
                                    hint="Dejalo vacío para ofrecer cupo ilimitado."
                                    error={errors.capacity}
                                >
                                    <Input
                                        className={inputStyle + ' max-w-56'}
                                        name="capacity"
                                        type="number"
                                        inputMode="numeric"
                                        min={1}
                                        max={100000}
                                        placeholder="Sin límite"
                                        value={capacity}
                                        onChange={(e) =>
                                            setCapacity(e.target.value)
                                        }
                                        aria-invalid={!!errors.capacity}
                                    />
                                </Field>
                                {workshop && (
                                    <p
                                        className="rounded-lg bg-muted px-3 py-2 text-sm"
                                        aria-live="polite"
                                    >
                                        {enrolled} inscriptos vigentes{' '}
                                        {remaining !== null && (
                                            <>
                                                · {remaining} vacantes en línea
                                                por cupo
                                            </>
                                        )}
                                        {capacity &&
                                            enrolled > Number(capacity) && (
                                                <>
                                                    {' '}
                                                    ·{' '}
                                                    {enrolled -
                                                        Number(capacity)}{' '}
                                                    por encima del cupo
                                                </>
                                            )}
                                    </p>
                                )}
                            </Section>
                            <Section icon={Image} title="Portada e ícono">
                                <CoverEditor
                                    key={workshop?.cover_hash ?? 'empty'}
                                    workshop={workshop}
                                    previewDetails={
                                        <div className="grid gap-1 bg-muted p-3 text-sm wrap-anywhere">
                                            <strong>
                                                {name || 'Nombre del taller'}
                                            </strong>
                                            <span className="flex items-baseline gap-1.5 text-muted-foreground">
                                                <MapPin
                                                    aria-hidden="true"
                                                    className="size-3.5 shrink-0 self-center"
                                                />
                                                {venue || 'Sede y dirección'}
                                            </span>
                                            <span className="flex items-baseline gap-1.5 text-muted-foreground">
                                                <CalendarDays
                                                    aria-hidden="true"
                                                    className="size-3.5 shrink-0 self-center"
                                                />
                                                {scheduleText(schedule) ||
                                                    'Días y horarios'}
                                            </span>
                                        </div>
                                    }
                                />
                                {(errors.cover ||
                                    errors.icon ||
                                    errors.remove_cover) && (
                                    <p className="text-sm text-destructive">
                                        {errors.cover ||
                                            errors.icon ||
                                            errors.remove_cover}
                                    </p>
                                )}
                            </Section>
                        </div>
                        <div className="lg:sticky lg:top-4">
                            <Section
                                icon={Globe}
                                title="Publicación e inscripción"
                            >
                                <p
                                    className="rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary"
                                    aria-live="polite"
                                >
                                    {publicStatus}
                                </p>
                                <Setting
                                    name="visible"
                                    title="Mostrar en el catálogo"
                                    checked={visible}
                                    onChange={setVisible}
                                    error={errors.visible}
                                >
                                    El taller aparece en la página de Talleres
                                    Municipales.
                                </Setting>
                                <Setting
                                    name="open"
                                    title="Abrir inscripciones en línea"
                                    checked={open}
                                    onChange={setOpen}
                                    error={errors.open}
                                >
                                    Permite inscribirse cuando el taller sea
                                    visible y tenga vacantes.
                                </Setting>
                                <Setting
                                    name="forced_full"
                                    title="Marcar como completo"
                                    checked={full}
                                    onChange={setFull}
                                    error={errors.forced_full}
                                >
                                    Pausa el alta en línea aun cuando queden
                                    vacantes.
                                </Setting>
                            </Section>
                        </div>
                    </div>
                    <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 rounded-xl border bg-card p-3 shadow-sm">
                        {(!!Object.keys(errors).length ||
                            (attempted && scheduleIssue)) && (
                            <p
                                role="alert"
                                className="basis-full text-sm text-destructive sm:mr-auto sm:basis-auto"
                            >
                                Revisá los campos marcados.
                            </p>
                        )}
                        <Button
                            variant="outline"
                            className="min-h-11 flex-1 sm:flex-none"
                            asChild
                        >
                            <Link href={index(workshop?.id)}>Cancelar</Link>
                        </Button>
                        <Button
                            className="min-h-11 flex-1 sm:flex-none"
                            disabled={processing}
                        >
                            {processing
                                ? 'Guardando…'
                                : workshop
                                  ? 'Guardar cambios'
                                  : 'Crear taller'}
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}
