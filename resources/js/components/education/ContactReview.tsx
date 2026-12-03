type ContactField =
    | 'name'
    | 'birth_date'
    | 'relationship'
    | 'phone'
    | 'alternate_phone'
    | 'email'
    | 'address';

type ContactGroup = 'student' | 'guardian' | 'alternate_guardian';

export type ContactProfile = {
    student: Partial<Record<ContactField, string | null>>;
    guardian: Partial<Record<ContactField, string | null>>;
    alternate_guardian?: Partial<Record<ContactField, string | null>>;
};

const guardianFields: ContactField[] = [
    'name',
    'relationship',
    'phone',
    'alternate_phone',
    'email',
    'address',
];

const groups: { key: ContactGroup; label: string; fields: ContactField[] }[] = [
    {
        key: 'student',
        label: 'Alumno/a',
        fields: ['name', 'birth_date', 'address'],
    },
    { key: 'guardian', label: 'Tutor/a principal', fields: guardianFields },
    { key: 'alternate_guardian', label: 'Tutor/a 2', fields: guardianFields },
];

const fields: Record<
    ContactField,
    { label: string; type: string; length?: number }
> = {
    name: { label: 'Nombre y apellido', type: 'text', length: 160 },
    birth_date: { label: 'Fecha de nacimiento', type: 'date' },
    relationship: { label: 'Parentesco', type: 'text', length: 80 },
    phone: { label: 'Teléfono', type: 'tel', length: 35 },
    alternate_phone: { label: 'Teléfono alternativo', type: 'tel', length: 35 },
    email: { label: 'Correo electrónico', type: 'email', length: 254 },
    address: { label: 'Domicilio', type: 'text', length: 255 },
};

export function ContactReview({
    profile,
    id,
}: {
    profile: ContactProfile;
    id: string;
}) {
    return (
        <section className="grid gap-3" aria-labelledby={`contact-${id}`}>
            <div>
                <h3 id={`contact-${id}`} className="text-lg font-bold">
                    Revisá los datos de la ficha
                </h3>
                <p className="mt-1 text-sm text-pine/80">
                    Abrí cada sección y corregí los datos que hayan cambiado.
                    Para cambiar un DNI o agregar un tutor, consultá con
                    Secretaría.
                </p>
            </div>
            {groups
                .filter(({ key }) => profile[key] !== undefined)
                .map(({ key, label, fields: keys }) => (
                    <details
                        key={key}
                        className="rounded-xl border border-pine/15 bg-paper px-4 py-3"
                    >
                        <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-leaf lg:min-h-0 lg:py-1">
                            {label}
                        </summary>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            {keys.map((field) => {
                                const input = fields[field];

                                return (
                                    <label
                                        key={field}
                                        className="text-sm font-bold"
                                    >
                                        {input.label}
                                        <input
                                            name={`contact[${key}][${field}]`}
                                            type={input.type}
                                            className="field"
                                            defaultValue={
                                                profile[key]?.[field] ?? ''
                                            }
                                            maxLength={input.length}
                                        />
                                    </label>
                                );
                            })}
                        </div>
                    </details>
                ))}
            <label className="flex items-start gap-2 text-sm font-bold">
                <input
                    type="checkbox"
                    name="contact_reviewed"
                    value="1"
                    className="mt-0.5 size-4 accent-leaf"
                    required
                />
                Revisé los datos y confirmé que están al día.
            </label>
        </section>
    );
}

export type ContactReviewStatus = 'pending' | 'reviewed' | null;

export function ContactReviewDetails({
    profile,
    changes,
    status,
}: {
    profile: ContactProfile;
    changes: string[];
    status: ContactReviewStatus;
}) {
    const summary =
        status === 'reviewed'
            ? changes.length
                ? `Datos revisados · ${changes.length} ${changes.length === 1 ? 'cambio' : 'cambios'}`
                : 'Datos revisados · Sin cambios'
            : 'Datos de la ficha';

    return (
        <details className="mt-2">
            <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-leaf lg:min-h-0 lg:py-1">
                {summary}
                {status === 'pending' && (
                    <span className="ml-2 inline-block rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-950">
                        Pendientes de revisión
                    </span>
                )}
            </summary>
            <div className="mt-2 grid gap-3">
                {groups
                    .filter(({ key }) => profile[key] !== undefined)
                    .map(({ key, label, fields: keys }) => (
                        <div key={key}>
                            <h3 className="font-bold">{label}</h3>
                            <dl className="mt-1 space-y-1">
                                {keys.map((field) => {
                                    const value = profile[key]?.[field];
                                    const changed =
                                        status === 'reviewed' &&
                                        changes.includes(`${key}.${field}`);

                                    if (!value && !changed) {
                                        return null;
                                    }

                                    return (
                                        <div
                                            className="break-words"
                                            key={field}
                                        >
                                            <dt className="inline font-semibold">
                                                {fields[field].label}{' '}
                                            </dt>
                                            <dd className="inline">
                                                {value ?? 'Sin dato'}
                                                {changed && (
                                                    <span className="ml-1 rounded bg-amber-100 px-1 text-amber-950">
                                                        Actualizado
                                                    </span>
                                                )}
                                            </dd>
                                        </div>
                                    );
                                })}
                            </dl>
                        </div>
                    ))}
            </div>
        </details>
    );
}
