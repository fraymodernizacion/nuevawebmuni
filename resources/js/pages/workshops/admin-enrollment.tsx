import { Form, Link } from '@inertiajs/react';
import { CircleUserRound, ContactRound, HeartPulse } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { enroll, index } from '@/routes/admin/workshops';
import { Field, inputStyle, Section } from './editor';
import type { Workshop } from './types';

export default function AdminEnrollment({
    workshop,
    today,
}: {
    workshop: Workshop;
    today: string;
}) {
    const [birth, setBirth] = useState('');
    const age = birth
        ? Number(today.slice(0, 4)) -
          Number(birth.slice(0, 4)) -
          Number(today.slice(5) < birth.slice(5))
        : null;
    const minor = age !== null && age >= 0 && age < 18;

    return (
        <Form
            {...enroll.form(workshop.id)}
            options={{ preserveScroll: 'errors' }}
            className="grid min-w-0 gap-4"
        >
            {({ errors, processing }) => (
                <>
                    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(17rem,1fr)]">
                        <div className="grid gap-4">
                            <Section
                                icon={CircleUserRound}
                                title="Participante"
                            >
                                <Field
                                    label="Nombre y apellido"
                                    error={errors.name}
                                >
                                    <Input
                                        name="name"
                                        className={inputStyle}
                                        maxLength={150}
                                        required
                                        autoComplete="off"
                                        aria-invalid={!!errors.name}
                                    />
                                </Field>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field
                                        label="DNI"
                                        hint="Sin puntos ni espacios."
                                        error={errors.dni}
                                    >
                                        <Input
                                            name="dni"
                                            className={inputStyle}
                                            inputMode="numeric"
                                            pattern="[1-9][0-9]{6,7}"
                                            maxLength={8}
                                            required
                                            aria-invalid={!!errors.dni}
                                        />
                                    </Field>
                                    <Field
                                        label="Fecha de nacimiento"
                                        hint={
                                            age !== null && age >= 0
                                                ? age + ' años'
                                                : undefined
                                        }
                                        error={errors.birth}
                                    >
                                        <Input
                                            name="birth"
                                            type="date"
                                            className={inputStyle}
                                            value={birth}
                                            onChange={(e) =>
                                                setBirth(e.target.value)
                                            }
                                            max={today}
                                            required
                                            aria-invalid={!!errors.birth}
                                        />
                                    </Field>
                                </div>
                                <Field
                                    label="Domicilio (opcional)"
                                    error={errors.address}
                                >
                                    <Input
                                        name="address"
                                        className={inputStyle}
                                        maxLength={250}
                                        autoComplete="off"
                                        aria-invalid={!!errors.address}
                                    />
                                </Field>
                            </Section>
                            <Section
                                icon={ContactRound}
                                title={
                                    minor
                                        ? 'Adulto responsable'
                                        : 'Datos de contacto'
                                }
                            >
                                {minor && (
                                    <>
                                        <Field
                                            label="Nombre y apellido del adulto"
                                            error={errors.responsible_name}
                                        >
                                            <Input
                                                name="responsible_name"
                                                className={inputStyle}
                                                maxLength={150}
                                                required
                                                autoComplete="off"
                                                aria-invalid={
                                                    !!errors.responsible_name
                                                }
                                            />
                                        </Field>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Field
                                                label="DNI del adulto"
                                                hint="Vincula la inscripción con su cuenta de Mi Catamarca."
                                                error={errors.responsible_dni}
                                            >
                                                <Input
                                                    name="responsible_dni"
                                                    className={inputStyle}
                                                    inputMode="numeric"
                                                    pattern="[1-9][0-9]{6,7}"
                                                    maxLength={8}
                                                    required
                                                    aria-invalid={
                                                        !!errors.responsible_dni
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                label="Vínculo"
                                                error={errors.relationship}
                                            >
                                                <Input
                                                    name="relationship"
                                                    className={inputStyle}
                                                    maxLength={80}
                                                    placeholder="Ej. Madre, padre o tutor"
                                                    required
                                                    aria-invalid={
                                                        !!errors.relationship
                                                    }
                                                />
                                            </Field>
                                        </div>
                                    </>
                                )}
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field
                                        label="Teléfono de contacto"
                                        error={errors.phone}
                                    >
                                        <Input
                                            name="phone"
                                            type="tel"
                                            className={inputStyle}
                                            maxLength={40}
                                            required
                                            autoComplete="off"
                                            aria-invalid={!!errors.phone}
                                        />
                                    </Field>
                                    <Field
                                        label="Correo electrónico (opcional)"
                                        error={errors.email}
                                    >
                                        <Input
                                            name="email"
                                            type="email"
                                            className={inputStyle}
                                            maxLength={200}
                                            autoComplete="off"
                                            aria-invalid={!!errors.email}
                                        />
                                    </Field>
                                </div>
                            </Section>
                            <details
                                className="rounded-2xl border bg-card p-4 sm:p-5"
                                open={
                                    errors.emergency ||
                                    errors.emergency_phone ||
                                    errors.medical
                                        ? true
                                        : undefined
                                }
                            >
                                <summary className="min-h-8 cursor-pointer text-sm font-semibold">
                                    <HeartPulse
                                        aria-hidden="true"
                                        className="mr-2 inline size-4 text-primary"
                                    />
                                    Emergencia y salud (opcional)
                                </summary>
                                <div className="mt-3 grid gap-3">
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <Field
                                            label="Contacto de emergencia"
                                            error={errors.emergency}
                                        >
                                            <Input
                                                name="emergency"
                                                className={inputStyle}
                                                maxLength={150}
                                                aria-invalid={
                                                    !!errors.emergency
                                                }
                                            />
                                        </Field>
                                        <Field
                                            label="Teléfono de emergencia"
                                            error={errors.emergency_phone}
                                        >
                                            <Input
                                                name="emergency_phone"
                                                type="tel"
                                                className={inputStyle}
                                                maxLength={40}
                                                aria-invalid={
                                                    !!errors.emergency_phone
                                                }
                                            />
                                        </Field>
                                    </div>
                                    <Field
                                        label="Información de salud relevante"
                                        error={errors.medical}
                                    >
                                        <textarea
                                            name="medical"
                                            rows={3}
                                            maxLength={2000}
                                            aria-invalid={!!errors.medical}
                                            className="w-full rounded-md border bg-transparent px-3 py-2 text-base sm:text-sm"
                                        />
                                    </Field>
                                </div>
                            </details>
                        </div>
                        <aside className="grid gap-2 rounded-2xl border bg-muted px-4 py-4 text-sm sm:p-5 lg:sticky lg:top-4">
                            <h2 className="text-base font-semibold">
                                {workshop.name}
                            </h2>
                            <p>
                                {workshop.venue} · {workshop.schedule}
                            </p>
                            <p>
                                {workshop.max_age === null
                                    ? `Desde los ${workshop.min_age} años`
                                    : `De ${workshop.min_age} a ${workshop.max_age} años`}
                            </p>
                            <p className="border-t pt-2 text-muted-foreground">
                                Las altas desde el panel se pueden registrar
                                aunque el taller esté completo o la inscripción
                                en línea esté cerrada.
                            </p>
                        </aside>
                    </div>
                    <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 rounded-xl border bg-card p-3 shadow-sm">
                        {!!Object.keys(errors).length && (
                            <p
                                role="alert"
                                className="basis-full self-center text-sm text-destructive sm:mr-auto sm:basis-auto"
                            >
                                Revisá los campos marcados.
                            </p>
                        )}
                        <Button
                            variant="outline"
                            asChild
                            className="min-h-11 flex-1 sm:flex-none"
                        >
                            <Link href={index(workshop.id)}>Cancelar</Link>
                        </Button>
                        <Button
                            disabled={processing}
                            className="min-h-11 flex-1 sm:flex-none"
                        >
                            {processing
                                ? 'Guardando…'
                                : 'Confirmar inscripción'}
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}
