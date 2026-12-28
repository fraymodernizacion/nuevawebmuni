import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { Field } from '@/components/colonies/registration-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { store } from '@/routes/admin/colonies/attendance-users';

const modules = [
    { key: 'colonies', label: 'Colonias de verano' },
    { key: 'workshops', label: 'Talleres municipales' },
] as const;

export default function AttendanceUserForm() {
    const form = useForm({
        first_name: '',
        last_name: '',
        dni: '',
        colonies: false,
        workshops: false,
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <section className="grid max-w-3xl gap-5 rounded-xl border bg-card p-4 shadow-xs sm:p-6 print:hidden">
            <div className="grid gap-1">
                <h2 className="text-xl font-bold">
                    Habilitar acceso de asistencia
                </h2>
                <p className="text-sm text-muted-foreground">
                    La persona ingresará con Mi Catamarca usando el DNI que
                    cargues acá. Si ya tiene acceso municipal, conservará sus
                    permisos actuales.
                </p>
            </div>
            <form className="grid gap-5" onSubmit={submit}>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Nombre" error={form.errors.first_name}>
                        <Input
                            autoComplete="off"
                            maxLength={120}
                            required
                            value={form.data.first_name}
                            onChange={(event) =>
                                form.setData('first_name', event.target.value)
                            }
                        />
                    </Field>
                    <Field label="Apellido" error={form.errors.last_name}>
                        <Input
                            autoComplete="off"
                            maxLength={120}
                            required
                            value={form.data.last_name}
                            onChange={(event) =>
                                form.setData('last_name', event.target.value)
                            }
                        />
                    </Field>
                    <Field label="DNI sin puntos" error={form.errors.dni}>
                        <Input
                            autoComplete="off"
                            inputMode="numeric"
                            minLength={7}
                            pattern="[0-9]{7,8}"
                            required
                            value={form.data.dni}
                            onChange={(event) =>
                                form.setData(
                                    'dni',
                                    event.target.value.replace(/\D/g, ''),
                                )
                            }
                        />
                    </Field>
                </div>
                <fieldset className="grid gap-2">
                    <legend className="mb-2 text-sm font-semibold">
                        Puede marcar asistencia en
                    </legend>
                    {modules.map(({ key, label }) => (
                        <label
                            className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm font-medium"
                            key={key}
                        >
                            {label}
                            <input
                                type="checkbox"
                                role="switch"
                                checked={form.data[key]}
                                disabled={form.processing}
                                onChange={(event) =>
                                    form.setData(key, event.target.checked)
                                }
                                className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-zinc-400 p-0.5 transition-colors before:block before:size-5 before:rounded-full before:bg-white before:shadow-sm before:transition-transform checked:bg-teal-700 checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60"
                            />
                        </label>
                    ))}
                    {(form.errors.colonies || form.errors.workshops) && (
                        <p
                            role="alert"
                            className="text-sm text-red-700 dark:text-red-400"
                        >
                            {form.errors.colonies || form.errors.workshops}
                        </p>
                    )}
                </fieldset>
                <Button
                    className="min-h-11 sm:w-fit"
                    disabled={form.processing}
                >
                    {form.processing ? 'Guardando…' : 'Habilitar acceso'}
                </Button>
            </form>
        </section>
    );
}
