import { Form, Link } from '@inertiajs/react';
import {
    CalendarDays,
    CircleCheck,
    ClipboardList,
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
import type { Workshop } from './types';

function Section({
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

function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <label className="grid min-w-0 content-start gap-1.5 text-sm font-medium">
            {label}
            {children}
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
    initial,
    error,
}: {
    name: string;
    title: string;
    children: ReactNode;
    initial: boolean;
    error?: string;
}) {
    const [checked, setChecked] = useState(initial);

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
                        onChange={(e) => setChecked(e.target.checked)}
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

const inputStyle = 'h-11 text-base sm:text-sm';

export default function WorkshopEditor({
    workshop: w,
}: {
    workshop?: Workshop;
}) {
    return (
        <Form
            {...(w ? update.form(w.id) : store.form())}
            className="grid min-w-0 gap-4"
            options={{ preserveScroll: 'errors' }}
        >
            {({ errors, processing, recentlySuccessful }) => (
                <>
                    <Section icon={ClipboardList} title="Datos del taller">
                        <Field label="Nombre del taller" error={errors.name}>
                            <Input
                                className={inputStyle}
                                required
                                name="name"
                                maxLength={150}
                                autoComplete="off"
                                placeholder="Ej. Cerámica para principiantes"
                                defaultValue={w?.name}
                                aria-invalid={!!errors.name}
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
                                defaultValue={w?.description ?? ''}
                                placeholder="Contá qué se hace y si hay que llevar materiales."
                                aria-invalid={!!errors.description}
                                className="min-h-24 w-full resize-y rounded-md border bg-background px-3 py-2 text-base placeholder:text-muted-foreground sm:text-sm"
                            />
                        </Field>
                    </Section>
                    <Section icon={CalendarDays} title="Lugar y horario">
                        <div className="grid gap-3 sm:grid-cols-2">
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
                                    defaultValue={w?.venue}
                                    aria-invalid={!!errors.venue}
                                />
                            </Field>
                            <Field
                                label="Días y horarios"
                                error={errors.schedule}
                            >
                                <Input
                                    className={inputStyle}
                                    required
                                    maxLength={255}
                                    name="schedule"
                                    placeholder="Ej. Martes y jueves, 18 a 19 h"
                                    defaultValue={w?.schedule}
                                    aria-invalid={!!errors.schedule}
                                />
                            </Field>
                        </div>
                        <Field
                            label="Docente (opcional)"
                            error={errors.instructor}
                        >
                            <Input
                                className={inputStyle}
                                name="instructor"
                                maxLength={150}
                                defaultValue={w?.instructor ?? ''}
                                aria-invalid={!!errors.instructor}
                            />
                        </Field>
                    </Section>
                    <Section
                        icon={SlidersHorizontal}
                        title="Edades, cupos y publicación"
                    >
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            <Field label="Edad mínima" error={errors.min_age}>
                                <Input
                                    className={inputStyle}
                                    type="number"
                                    inputMode="numeric"
                                    name="min_age"
                                    min={0}
                                    max={120}
                                    required
                                    defaultValue={w?.min_age ?? 0}
                                    aria-invalid={!!errors.min_age}
                                />
                            </Field>
                            <Field label="Edad máxima" error={errors.max_age}>
                                <Input
                                    className={inputStyle}
                                    type="number"
                                    inputMode="numeric"
                                    name="max_age"
                                    min={0}
                                    max={120}
                                    placeholder="Sin máximo"
                                    defaultValue={w?.max_age ?? ''}
                                    aria-invalid={!!errors.max_age}
                                />
                            </Field>
                            <div className="col-span-2 sm:col-span-1">
                                <Field
                                    label="Cupo total"
                                    error={errors.capacity}
                                >
                                    <Input
                                        className={inputStyle}
                                        name="capacity"
                                        type="number"
                                        inputMode="numeric"
                                        min={1}
                                        max={100000}
                                        placeholder="Sin límite"
                                        defaultValue={w?.capacity ?? ''}
                                        aria-invalid={!!errors.capacity}
                                    />
                                </Field>
                            </div>
                        </div>
                        {w &&
                            w.capacity !== null &&
                            w.registrations_count > w.capacity && (
                                <p className="text-sm text-destructive">
                                    El cupo actual es menor que la cantidad de
                                    inscriptos. Podés conservarlo o ampliarlo.
                                </p>
                            )}
                        <div className="grid gap-2 sm:grid-cols-2">
                            <Setting
                                name="open"
                                title="Abrir inscripciones"
                                initial={w?.open ?? false}
                                error={errors.open}
                            >
                                Permite inscribirse si hay vacantes y el taller
                                está visible.
                            </Setting>
                            <Setting
                                name="visible"
                                title="Mostrar en el catálogo"
                                initial={w?.visible ?? true}
                                error={errors.visible}
                            >
                                Define si el taller aparece en la página
                                pública.
                            </Setting>
                            {(w || errors.forced_full) && (
                                <Setting
                                    name="forced_full"
                                    title="Marcar como completo"
                                    initial={w?.forced_full ?? false}
                                    error={errors.forced_full}
                                >
                                    Bloquea el ingreso aunque todavía queden
                                    cupos.
                                </Setting>
                            )}
                        </div>
                    </Section>
                    <details
                        className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5"
                        open={
                            errors.icon || errors.cover || errors.remove_cover
                                ? true
                                : undefined
                        }
                    >
                        <summary className="cursor-pointer font-semibold">
                            <Image
                                aria-hidden="true"
                                className="mr-2 inline size-4"
                            />
                            Portada e ícono{' '}
                            <span className="text-sm font-normal text-muted-foreground">
                                (opcional)
                            </span>
                        </summary>
                        <div className="mt-4">
                            <CoverEditor
                                key={w?.cover_hash ?? 'empty'}
                                workshop={w}
                            />
                            {(errors.cover ||
                                errors.icon ||
                                errors.remove_cover) && (
                                <p className="mt-2 text-sm text-destructive">
                                    {errors.cover ||
                                        errors.icon ||
                                        errors.remove_cover}
                                </p>
                            )}
                        </div>
                    </details>
                    <div className="sticky bottom-0 z-10 grid gap-2 rounded-xl border bg-card p-3 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:justify-end">
                        {!!Object.keys(errors).length && (
                            <p
                                role="alert"
                                className="mr-auto text-sm font-medium text-destructive"
                            >
                                Revisá los campos marcados.
                            </p>
                        )}
                        {recentlySuccessful && (
                            <p
                                role="status"
                                className="flex items-center gap-2 text-sm"
                            >
                                <CircleCheck
                                    className="size-4"
                                    aria-hidden="true"
                                />{' '}
                                Cambios guardados
                            </p>
                        )}
                        {!w && (
                            <Button
                                className="order-2 min-h-11 sm:order-none"
                                variant="outline"
                                asChild
                            >
                                <Link href={index()}>Cancelar</Link>
                            </Button>
                        )}
                        <Button className="min-h-11" disabled={processing}>
                            {processing
                                ? 'Guardando…'
                                : w
                                  ? 'Guardar cambios'
                                  : 'Crear taller'}
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}
