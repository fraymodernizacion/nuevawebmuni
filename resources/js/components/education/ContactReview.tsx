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

export const contactGroups: {
    key: ContactGroup;
    label: string;
    fields: ContactField[];
}[] = [
    {
        key: 'student',
        label: 'Alumno/a',
        fields: ['name', 'birth_date', 'address'],
    },
    { key: 'guardian', label: 'Tutor/a principal', fields: guardianFields },
    { key: 'alternate_guardian', label: 'Tutor/a 2', fields: guardianFields },
];

export const contactFields: Record<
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
            {contactGroups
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
                            {keys.map((field) => (
                                <ContactInput
                                    key={field}
                                    group={key}
                                    field={field}
                                    value={profile[key]?.[field]}
                                />
                            ))}
                        </div>
                    </details>
                ))}
            <label className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 border-amber-500 bg-amber-100 p-4 text-amber-950 transition focus-within:ring-2 focus-within:ring-pine focus-within:ring-offset-2 hover:bg-amber-200 has-checked:border-emerald-600 has-checked:bg-emerald-100 has-checked:text-emerald-950 has-checked:hover:bg-emerald-200">
                <input
                    type="checkbox"
                    name="contact_reviewed"
                    value="1"
                    className="size-6 shrink-0 cursor-pointer accent-leaf"
                    required
                />
                <span>
                    <span className="block text-xs font-bold">
                        Confirmación obligatoria
                    </span>
                    <span className="block text-base font-extrabold">
                        Revisé los datos y confirmé que están al día.
                    </span>
                </span>
            </label>
        </section>
    );
}

export type ContactReviewStatus = 'pending' | 'reviewed' | null;

export function ContactInput({
    group,
    field,
    value,
}: {
    group: ContactGroup;
    field: ContactField;
    value?: string | null;
}) {
    const { label, type, length } = contactFields[field];

    return (
        <label className="text-sm font-bold">
            {label}
            <input
                name={`contact[${group}][${field}]`}
                type={type}
                className="field"
                defaultValue={value ?? ''}
                maxLength={length}
            />
        </label>
    );
}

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
                {contactGroups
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
                                                {
                                                    contactFields[field].label
                                                }{' '}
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
