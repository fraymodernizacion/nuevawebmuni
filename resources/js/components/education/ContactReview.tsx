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
    student = false,
}: {
    profile: ContactProfile;
    student?: boolean;
}) {
    return (
        <div className="grid gap-4">
            <p className="text-sm text-pine/80">
                {student
                    ? 'Completá los datos que faltan y corregí los que hayan cambiado. Para modificar el DNI, consultá con Secretaría.'
                    : 'Revisá y completá los datos de los tutores vinculados. Para agregar un tutor, consultá con Secretaría.'}
            </p>
            {contactGroups
                .filter(
                    ({ key }) =>
                        profile[key] !== undefined &&
                        (key === 'student') === student,
                )
                .map(({ key, label, fields }) => (
                    <fieldset
                        key={key}
                        className="grid min-w-0 gap-4 rounded-xl border border-pine/15 bg-paper p-4 sm:grid-cols-2"
                    >
                        <legend className="px-1 font-bold">{label}</legend>
                        {fields.map((field) => (
                            <ContactInput
                                key={field}
                                group={key}
                                field={field}
                                value={profile[key]?.[field]}
                                required={
                                    (key === 'student' &&
                                        field === 'birth_date') ||
                                    (key === 'guardian' && field === 'phone')
                                }
                            />
                        ))}
                    </fieldset>
                ))}
        </div>
    );
}
export function ReviewConfirmation() {
    return (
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
    );
}

export type ContactReviewStatus = 'pending' | 'reviewed' | null;

export function ContactInput({
    group,
    field,
    value,
    required = false,
}: {
    required?: boolean;
    group: ContactGroup;
    field: ContactField;
    value?: string | null;
}) {
    const { label, type, length } = contactFields[field];

    return (
        <label className="text-sm font-bold">
            {label}
            {required && (
                <span className="ml-2 text-xs text-amber-900">Obligatorio</span>
            )}
            <input
                name={`contact[${group}][${field}]`}
                type={type}
                className="field"
                defaultValue={value ?? ''}
                required={required || (group === 'student' && field === 'name')}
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
