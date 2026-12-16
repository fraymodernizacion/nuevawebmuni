export type ProcedureField = {
    id: string;
    label: string;
    help: string | null;
    kind: 'text' | 'textarea';
    required: boolean;
};

export type ProcedureForm = {
    version: number;
    fields: ProcedureField[];
};

export type ProcedureSubmission = ProcedureForm & {
    answers: Record<string, string | null>;
};

export function ProcedureFields({
    form,
    errors = {},
    answers,
    onChange,
}: {
    form: ProcedureForm;
    errors?: Partial<Record<string, string>>;
    answers?: Record<string, string>;
    onChange?: (id: string, value: string) => void;
}) {
    return (
        <div className="grid gap-4">
            <input
                type="hidden"
                name="procedureFormVersion"
                value={form.version}
            />
            {errors.procedureFormVersion && (
                <p
                    role="alert"
                    className="text-sm font-semibold text-red-700 dark:text-red-300"
                >
                    {errors.procedureFormVersion}
                </p>
            )}
            {form.fields.map((field) => {
                const error = errors['answers.' + field.id];
                const attributes = {
                    name: 'answers[' + field.id + ']',
                    required: field.required,
                    className:
                        'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground',
                    'aria-invalid': Boolean(error),
                    ...(onChange && {
                        value: answers?.[field.id] ?? '',
                        onChange: (
                            event: React.ChangeEvent<
                                HTMLInputElement | HTMLTextAreaElement
                            >,
                        ) => onChange(field.id, event.target.value),
                    }),
                };

                return (
                    <label className="grid gap-1.5 text-sm" key={field.id}>
                        <span className="font-semibold">
                            {field.label}
                            {field.required && ' *'}
                        </span>
                        {field.help && (
                            <span className="text-muted-foreground">
                                {field.help}
                            </span>
                        )}
                        {field.kind === 'textarea' ? (
                            <textarea
                                {...attributes}
                                rows={3}
                                maxLength={2000}
                            />
                        ) : (
                            <input {...attributes} maxLength={250} />
                        )}
                        {error && (
                            <span
                                role="alert"
                                className="text-red-700 dark:text-red-300"
                            >
                                {error}
                            </span>
                        )}
                    </label>
                );
            })}
        </div>
    );
}

export function ProcedureAnswers({
    submission,
}: {
    submission?: ProcedureSubmission | null;
}) {
    if (!submission?.fields.length) {
        return null;
    }

    return (
        <details className="rounded-lg border p-4">
            <summary className="cursor-pointer font-semibold">
                Respuestas complementarias · Versión {submission.version}
            </summary>
            <dl className="mt-3 grid gap-3">
                {submission.fields.map((field) => (
                    <div key={field.id}>
                        <dt className="text-sm font-semibold">{field.label}</dt>
                        <dd className="text-sm break-words whitespace-pre-wrap">
                            {submission.answers[field.id] ?? 'Sin respuesta'}
                        </dd>
                    </div>
                ))}
            </dl>
        </details>
    );
}
