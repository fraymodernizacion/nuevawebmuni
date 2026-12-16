import { useForm } from '@inertiajs/react';
import { ArrowUp, Trash2, Plus } from 'lucide-react';
import {
    PublicationPanel,
    PublishActions,
} from '@/components/publication-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cabinet } from '@/routes';
import { store, update } from '@/routes/admin/organization';

type Person = { name: string; position: string; email: string | null };
export type Area = {
    id: number;
    name: string;
    sort_order: number;
    description: string | null;
    people: Person[];
    photo: string | null;
    featured: boolean;
    published: boolean;
};
const emptyPerson = () => ({ name: '', position: '', email: '' });
export default function Organization({ areas }: { areas: Area[] }) {
    return (
        <PublicationPanel
            title="Organigrama municipal"
            url={cabinet.url() + '#organigrama'}
            add="Nueva área"
            edit="Editar área"
            items={areas}
            describe={(a) => ({
                name: a.name,
                detail:
                    a.people[0].name +
                    ' · ' +
                    a.people.length +
                    (a.people.length === 1 ? ' cargo' : ' cargos'),
                photo: a.photo,
                search: a.people
                    .map((p) => p.name + ' ' + p.position)
                    .join(' '),
            })}
            editor={(area, close) => <Editor area={area} close={close} />}
        />
    );
}
function Editor({ area, close }: { area: Area | null; close: () => void }) {
    const form = useForm({
        name: area?.name ?? '',
        sort_order: String(area?.sort_order ?? 100),
        description: area?.description ?? '',
        people: area?.people ?? [emptyPerson()],
        image: null as File | null,
        remove_photo: false,
        published: area?.published ?? false,
    });
    const { people } = form.data;
    const errors: Record<string, string | undefined> = form.errors;

    return (
        <form
            className="grid gap-4 text-sm"
            onSubmit={(e) => {
                e.preventDefault();
                form.transform((data) => ({
                    ...data,
                    _method: area ? 'patch' : 'post',
                }));
                form.post(area ? update.url(area.id) : store.url(), {
                    preserveScroll: true,
                    onSuccess: close,
                });
            }}
        >
            <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
                <label>
                    Nombre del área
                    <Input
                        required
                        maxLength={180}
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                    />
                </label>
                <label>
                    Orden
                    <Input
                        type="number"
                        min={0}
                        max={9999}
                        required
                        value={form.data.sort_order}
                        onChange={(e) =>
                            form.setData('sort_order', e.target.value)
                        }
                    />
                </label>
            </div>
            <label>
                Descripción opcional
                <Input
                    maxLength={800}
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                />
            </label>
            {area?.photo && (
                <label className="flex items-center gap-2">
                    <img
                        className="size-14 rounded-lg object-cover object-top"
                        src={area.photo}
                        alt="Autoridad actual"
                    />
                    <input
                        type="checkbox"
                        checked={form.data.remove_photo}
                        onChange={(e) =>
                            form.setData('remove_photo', e.target.checked)
                        }
                    />
                    Quitar foto actual
                </label>
            )}
            <label>
                Foto de la autoridad · JPG, PNG o WebP de hasta 5 MB
                <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                        form.setData('image', e.target.files?.[0] ?? null)
                    }
                />
            </label>
            <p className="text-muted-foreground">
                El primer cargo es la autoridad principal. Su foto también se
                muestra en el gabinete.
            </p>
            {people.map((person, i) => (
                <section key={i} className="grid gap-2 rounded-lg border p-3">
                    <div className="flex items-center justify-between">
                        <h3 className="font-semibold">
                            {i ? 'Cargo ' + (i + 1) : 'Autoridad principal'}
                        </h3>
                        <div>
                            {i > 0 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                        const next = [...people];
                                        next.splice(i, 1);
                                        next.splice(i - 1, 0, person);
                                        form.setData('people', next);
                                    }}
                                >
                                    <ArrowUp />
                                    Subir
                                </Button>
                            )}
                            {people.length > 1 && (
                                <Button
                                    type="button"
                                    aria-label={'Quitar cargo ' + (i + 1)}
                                    variant="ghost"
                                    onClick={() => {
                                        if (
                                            window.confirm(
                                                '¿Quitar este cargo del área al guardar?',
                                            )
                                        ) {
                                            form.setData(
                                                'people',
                                                people.filter(
                                                    (_, j) => i !== j,
                                                ),
                                            );
                                        }
                                    }}
                                >
                                    <Trash2 />
                                </Button>
                            )}
                        </div>
                    </div>
                    {(['name', 'position', 'email'] as const).map((field) => (
                        <label key={field}>
                            {
                                {
                                    name: 'Nombre y apellido',
                                    position: 'Cargo',
                                    email: 'Correo institucional opcional',
                                }[field]
                            }
                            <Input
                                type={field === 'email' ? 'email' : 'text'}
                                required={field !== 'email'}
                                maxLength={
                                    field === 'name'
                                        ? 150
                                        : field === 'position'
                                          ? 180
                                          : 200
                                }
                                value={person[field] ?? ''}
                                onChange={(e) =>
                                    form.setData(
                                        'people',
                                        people.map((p, j) =>
                                            j === i
                                                ? {
                                                      ...p,
                                                      [field]: e.target.value,
                                                  }
                                                : p,
                                        ),
                                    )
                                }
                            />
                            <span className="text-destructive">
                                {errors['people.' + i + '.' + field]}
                            </span>
                        </label>
                    ))}
                </section>
            ))}
            <Button
                type="button"
                variant="outline"
                onClick={() =>
                    form.setData('people', [...people, emptyPerson()])
                }
            >
                <Plus />
                Agregar cargo
            </Button>
            <PublishActions
                active={form.data.published}
                change={(v) => form.setData('published', v)}
                errors={form.errors}
                busy={form.processing}
                close={close}
            />
        </form>
    );
}
