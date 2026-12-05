import { useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    HeartPulse,
    Info,
    MapPin,
    Plus,
    ShieldCheck,
    UserRound,
    UsersRound,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { ProcedureFields } from '@/components/procedure-fields';
import type { ProcedureForm } from '@/components/procedure-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    store as staffStore,
    update as staffUpdate,
} from '@/routes/admin/colonies';
import { store } from '@/routes/colonies';
import { useColonyDraft } from './use-colony-draft';
import type { SavedColonyDraft } from './use-colony-draft';

const health = [
    ['hasChronicDisease', 'chronicDiseaseDetails', 'Enfermedad crónica'],
    ['isAllergic', 'allergyDetails', 'Alergias'],
    ['takesMedication', 'medicationDetails', 'Medicación'],
    ['hasDietaryRestriction', 'dietaryDetails', 'Restricción alimentaria'],
    ['hasPhysicalLimitation', 'physicalLimitationDetails', 'Limitación física'],
    ['hasInsurance', 'insuranceDetails', 'Obra social'],
] as const;

const emptyChild = {
    childName: '',
    childDni: '',
    childDob: '',
    childAddress: '',
    childAddressNumber: '',
    childNeighborhood: '',
    childGender: '',
    childGenderOther: '',
    bloodType: '',
    hasChronicDisease: false,
    chronicDiseaseDetails: '',
    isAllergic: false,
    allergyDetails: '',
    takesMedication: false,
    medicationDetails: '',
    hasDietaryRestriction: false,
    dietaryDetails: '',
    hasPhysicalLimitation: false,
    physicalLimitationDetails: '',
    hasInsurance: false,
    insuranceDetails: '',
    doctorName: '',
    doctorPhone: '',
    usesLineaFray: false,
};

const emptyFamily = {
    guardianName: '',
    guardianDni: '',
    guardianPhone: '',
    guardianLandline: '',
    guardianEmail: '',
    guardianRelation: '',
    guardianRelationOther: '',
    guardianAddressSame: true,
    guardianAddress: '',
    guardianAddressNumber: '',
    guardianNeighborhood: '',
    emergencyName: '',
    emergencyDni: '',
    emergencyPhone: '',
    emergencyRelation: '',
    emergencyRelationOther: '',
    authMedical: false,
    authActivities: false,
    authImage: null as boolean | null,
    affidavitAccepted: false,
};

export type Child = typeof emptyChild;
export type Family = typeof emptyFamily;
type Imported<T> = { [K in keyof T]?: T[K] | null };
export type ChildProfile = Imported<Child>;
export type FamilyProfile = Imported<Family>;
export type Locations = Record<string, { name: string; remaining?: number }>;
type FormData = Family & {
    selectedLocation: string;
    children: Child[];
    procedureFormVersion?: number;
    renewalRegistration?: number;
    answers: Record<string, string>;
};
type Props = {
    locations: Locations;
    localities: string[];
    emergencyRelationships: string[];
    family?: FamilyProfile | null;
    childrenProfiles?: ChildProfile[];
    selectedLocation?: string;
    staff?: boolean;
    verifiedGuardian?: boolean;
    recordId?: number;
    ageRange?: [number, number];
    startsOn?: string | null;
    procedureForm?: ProcedureForm;
    renewalRegistration?: number;
    draftParticipant?: number;
    savedDraft?: SavedColonyDraft | null;
};

const steps = [
    {
        label: 'Responsable',
        title: 'Sede y datos del responsable',
        description:
            'Elegí la sede y completá tus datos y los de un contacto de emergencia.',
        icon: UserRound,
    },
    {
        label: 'Participantes',
        title: '¿Quiénes van a participar?',
        description:
            'Cargá los datos de cada participante. Si van a la misma sede, podés agregar hasta tres.',
        icon: UsersRound,
    },
    {
        label: 'Salud',
        title: 'Ficha de salud',
        description:
            'Seleccioná el grupo sanguíneo de cada participante. Si marcás una condición, completá el detalle.',
        icon: HeartPulse,
    },
    {
        label: 'Confirmación',
        title: 'Revisá y confirmá',
        description:
            'Revisá la sede y los participantes. Leé las autorizaciones antes de enviar.',
        icon: ShieldCheck,
    },
];

const healthFields = new Set([
    'bloodType',
    'doctorName',
    'doctorPhone',
    ...health.flatMap(([flag, detail]) => [flag, detail]),
]);

function stepForField(name: string): number {
    if (/^(selectedLocation|guardian|emergency)/.test(name)) {
        return 0;
    }

    if (name.startsWith('children')) {
        return healthFields.has(name.split('.')[2]) ? 2 : 1;
    }

    return 3;
}

const dniFormat = {
    min: 7,
    max: 8,
    message: 'Ingresá un DNI de 7 u 8 dígitos.',
};
const phoneFormat = {
    min: 7,
    max: 15,
    message: 'Ingresá entre 7 y 15 números.',
};
const addressNumberFormat = {
    min: 1,
    max: 10,
    message: 'Ingresá solo números, hasta 10 dígitos.',
};
const numericFields: Partial<Record<string, typeof dniFormat>> = {
    guardianDni: dniFormat,
    childDni: dniFormat,
    emergencyDni: dniFormat,
    guardianPhone: phoneFormat,
    guardianLandline: phoneFormat,
    emergencyPhone: phoneFormat,
    doctorPhone: phoneFormat,
    guardianAddressNumber: addressNumberFormat,
    childAddressNumber: addressNumberFormat,
};

function onlyDigits(value: string, max: number): string {
    return value.replace(/[^0-9]/g, '').slice(0, max);
}

type FormField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isFormField(element: EventTarget): element is FormField {
    return (
        element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement
    );
}

function fieldMessage(field: FormField): string {
    const {
        valueMissing,
        typeMismatch,
        patternMismatch,
        rangeOverflow,
        badInput,
    } = field.validity;

    if (valueMissing || (field.required && field.value.trim() === '')) {
        if (field instanceof HTMLSelectElement || field.type === 'radio') {
            return 'Elegí una opción.';
        }

        return field.type === 'checkbox'
            ? 'Marcá esta casilla para continuar.'
            : 'Completá este campo.';
    }

    if (typeMismatch && field.type === 'email') {
        return 'Ingresá un correo electrónico válido.';
    }

    if (patternMismatch) {
        return (
            field.dataset.numericMessage ?? 'Revisá el formato de este dato.'
        );
    }

    if (field.type === 'date' && (rangeOverflow || badInput)) {
        return 'Ingresá una fecha válida, anterior o igual al inicio de la colonia.';
    }

    return 'Revisá este dato.';
}

function mergeProfile<T extends Child | Family>(
    defaults: T,
    profile?: Imported<T> | null,
    publicForm = false,
): T {
    return {
        ...defaults,
        ...Object.fromEntries(
            Object.entries(profile ?? {})
                .filter(([, value]) => value !== null)
                .map(([key, value]) => {
                    const format = publicForm ? numericFields[key] : undefined;

                    return [
                        key,
                        format && typeof value === 'string'
                            ? onlyDigits(value, format.max)
                            : value,
                    ];
                }),
        ),
    };
}

function restoredFields<T extends object>(defaults: T, saved: unknown): T {
    if (typeof saved !== 'object' || saved === null) {
        return defaults;
    }

    return {
        ...defaults,
        ...Object.fromEntries(
            Object.entries(defaults).flatMap(([key, fallback]) => {
                const value: unknown = Reflect.get(saved, key);

                if (value === null && typeof fallback === 'string') {
                    return [[key, '']];
                }

                if (
                    (fallback !== null && typeof value === typeof fallback) ||
                    (fallback === null && typeof value === 'boolean')
                ) {
                    return [[key, value]];
                }

                return [];
            }),
        ),
    };
}

function renewalFields(data: FormData, localities: string[]): string[] {
    const missing: string[] = [];
    const text = (key: string, value: string) => {
        if (!value.trim()) {
            missing.push(key);
        }
    };
    const numeric = (key: string, value: string) => {
        const format = numericFields[key];

        if (
            format &&
            (value.length < format.min || value.length > format.max)
        ) {
            missing.push(key);
        }
    };

    numeric('guardianPhone', data.guardianPhone);

    if (data.guardianLandline) {
        numeric('guardianLandline', data.guardianLandline);
    }

    if (data.guardianEmail && !/^[^\s@]+@[^\s@]+$/.test(data.guardianEmail)) {
        missing.push('guardianEmail');
    }

    text('guardianRelation', data.guardianRelation);

    if (data.guardianRelation === 'Otro') {
        text('guardianRelationOther', data.guardianRelationOther);
    }

    if (!data.guardianAddressSame) {
        text('guardianAddress', data.guardianAddress);

        if (!localities.includes(data.guardianNeighborhood)) {
            missing.push('guardianNeighborhood');
        }
    }

    text('emergencyName', data.emergencyName);
    numeric('emergencyDni', data.emergencyDni);
    numeric('emergencyPhone', data.emergencyPhone);
    text('emergencyRelation', data.emergencyRelation);

    if (data.emergencyRelation === 'Otro') {
        text('emergencyRelationOther', data.emergencyRelationOther);
    }

    data.children.forEach((child, index) => {
        const field = (key: keyof Child) => `children.${index}.${key}`;
        text(field('childName'), child.childName);
        text(field('childDob'), child.childDob);
        text(field('childGender'), child.childGender);

        if (child.childGender === 'Otro') {
            text(field('childGenderOther'), child.childGenderOther);
        }

        text(field('childAddress'), child.childAddress);

        if (!localities.includes(child.childNeighborhood)) {
            missing.push(field('childNeighborhood'));
        }

        text(field('bloodType'), child.bloodType);

        if (child.doctorPhone && child.doctorPhone.length < 7) {
            missing.push(field('doctorPhone'));
        }

        health.forEach(([flag, detail]) => {
            if (child[flag]) {
                text(field(detail), child[detail]);
            }
        });
    });

    return missing;
}

export function Field({
    label,
    children,
    error,
}: {
    label: string;
    children: ReactNode;
    error?: string;
}) {
    return (
        <label className="grid min-w-0 content-start gap-1.5 text-sm font-medium">
            {label}
            {children}
            {error && (
                <span
                    role="alert"
                    className="text-sm text-red-700 dark:text-red-400"
                >
                    {error}
                </span>
            )}
        </label>
    );
}

export const control =
    'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground';

export default function RegistrationForm({
    locations,
    localities,
    emergencyRelationships,
    family,
    childrenProfiles,
    selectedLocation = '',
    staff = false,
    verifiedGuardian = false,
    recordId,
    ageRange,
    startsOn,
    procedureForm,
    renewalRegistration,
    draftParticipant,
    savedDraft,
}: Props) {
    const savedRelation = family?.emergencyRelation;
    const familyData =
        savedRelation && !emergencyRelationships.includes(savedRelation)
            ? {
                  ...family,
                  emergencyRelation: 'Otro',
                  emergencyRelationOther: savedRelation,
              }
            : family;
    const saved = savedDraft?.payload.form;
    const savedChildren = Array.isArray(saved?.children)
        ? saved.children
        : null;
    const restoredFamily = restoredFields(
        mergeProfile(emptyFamily, familyData, !staff),
        saved,
    );
    const form = useForm<FormData>({
        ...restoredFamily,
        ...(verifiedGuardian && family
            ? {
                  guardianName: family.guardianName ?? '',
                  guardianDni: family.guardianDni ?? '',
              }
            : {}),
        selectedLocation:
            typeof saved?.selectedLocation === 'string' &&
            locations[saved.selectedLocation] &&
            locations[saved.selectedLocation].remaining !== 0
                ? saved.selectedLocation
                : selectedLocation,
        procedureFormVersion: procedureForm?.version,
        renewalRegistration,
        answers:
            procedureForm?.version !== undefined &&
            saved?.procedureFormVersion === procedureForm.version &&
            saved.answers !== null &&
            typeof saved.answers === 'object'
                ? Object.fromEntries(
                      Object.entries(saved.answers).filter(
                          (entry): entry is [string, string] =>
                              typeof entry[1] === 'string',
                      ),
                  )
                : {},
        children: (savedChildren?.length
            ? savedChildren.slice(0, renewalRegistration ? 1 : 3)
            : childrenProfiles?.length
              ? childrenProfiles.slice(0, recordId ? 1 : 3)
              : [undefined]
        ).map((child, index) => {
            const value = restoredFields(
                mergeProfile(emptyChild, childrenProfiles?.[index], !staff),
                child,
            );

            return renewalRegistration && childrenProfiles?.[index]?.childDni
                ? {
                      ...value,
                      childDni: childrenProfiles[index].childDni.replace(
                          /\D/g,
                          '',
                      ),
                  }
                : value;
        }),
    });
    const [navigation, setNavigation] = useState<{
        step: number;
        focus?: string;
    }>({
        step:
            renewalRegistration && !savedDraft?.payload.editing
                ? steps.length - 1
                : (savedDraft?.payload.step ?? 0),
        focus:
            savedDraft && (!renewalRegistration || savedDraft.payload.editing)
                ? 'step-heading'
                : undefined,
    });
    const [editingProfile, setEditingProfile] = useState(
        savedDraft?.payload.editing ?? false,
    );
    const quickRenewal = renewalRegistration !== undefined && !editingProfile;
    const { step } = navigation;
    const formRef = useRef<HTMLFormElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const { data, errors, processing, setData } = form;
    const [quickFields, setQuickFields] = useState(() =>
        renewalFields(data, localities),
    );
    const showQuickField = (field: string) =>
        !quickRenewal || quickFields.includes(field);
    const hasFamilyFields = quickFields.some(
        (field) => stepForField(field) === 0 && field !== 'selectedLocation',
    );
    const hasChildFields = quickFields.some((field) =>
        field.startsWith('children.'),
    );
    const draft = useColonyDraft(
        draftParticipant,
        savedDraft,
        { form: data, step, editing: editingProfile },
        processing,
    );
    const hasAvailableLocation =
        staff ||
        Object.values(locations).some((location) => location.remaining !== 0);

    useEffect(() => {
        if (!navigation.focus) {
            return;
        }

        const field = formRef.current?.querySelector<HTMLElement>(
            `[name="${CSS.escape(navigation.focus)}"]:not(:disabled)`,
        );
        const target = field ?? headingRef.current;
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: field ? 'center' : 'start' });
    }, [navigation]);

    const goTo = (next: number, focus = 'step-heading') => {
        setNavigation({ step: next, focus });
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const invalidFields = Array.from(event.currentTarget.elements).filter(
            (field): field is FormField =>
                isFormField(field) &&
                !!field.name &&
                field.willValidate &&
                (!field.validity.valid ||
                    (field.required && field.value.trim() === '')),
        );

        if (invalidFields.length > 0) {
            form.setError(
                Object.fromEntries(
                    invalidFields.map((field) => [
                        field.name,
                        fieldMessage(field),
                    ]),
                ),
            );
            goTo(step, invalidFields[0].name);

            return;
        }

        if (step < steps.length - 1) {
            goTo(step + 1);

            return;
        }

        if (draft.saving()) {
            return;
        }

        const endpoint = recordId
            ? staffUpdate(recordId)
            : staff
              ? staffStore()
              : store();
        form.submit(endpoint.method, endpoint.url, {
            preserveScroll: true,
            onError: (validationErrors) => {
                const [first] = Object.keys(validationErrors).sort(
                    (a, b) => stepForField(a) - stepForField(b),
                );

                if (first) {
                    if (quickRenewal) {
                        setQuickFields((fields) => [
                            ...new Set([
                                ...fields,
                                ...Object.keys(validationErrors),
                            ]),
                        ]);
                        goTo(step, first);

                        return;
                    }

                    if (
                        stepForField(first) < steps.length - 1 &&
                        first !== 'selectedLocation'
                    ) {
                        setEditingProfile(true);
                        goTo(stepForField(first), first);
                    } else if (first !== 'selectedLocation' || !quickRenewal) {
                        goTo(stepForField(first), first);
                    }
                }
            },
        });
    };

    const familyAutocomplete: Partial<Record<keyof Family, string>> = {
        guardianName: 'section-responsable name',
        guardianPhone: 'section-responsable mobile tel',
        guardianLandline: 'section-responsable home tel',
        guardianEmail: 'section-responsable email',
        guardianAddress: 'section-responsable address-line1',
        emergencyName: 'section-emergencia name',
        emergencyPhone: 'section-emergencia tel',
    };
    const touchInput = 'h-11 sm:h-9';
    const touchSelect =
        'h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base text-foreground aria-invalid:border-destructive sm:h-9 sm:text-sm';

    const numericInput = (key: string, value: string) => {
        const rules =
            staff && key !== 'emergencyDni' ? undefined : numericFields[key];

        return rules
            ? {
                  value,
                  inputMode: 'numeric' as const,
                  pattern: '[0-9]{' + rules.min + ',' + rules.max + '}',
                  'data-numeric-message': rules.message,
              }
            : { value };
    };

    const inputValue = (key: string, value: string) => {
        const format =
            staff && key !== 'emergencyDni' ? undefined : numericFields[key];

        return format ? onlyDigits(value, format.max) : value;
    };

    const familyInput = (
        key: keyof Family & keyof FormData,
        label: string,
        type = 'text',
        required = false,
    ) =>
        showQuickField(key) && (
            <Field key={key} label={label} error={errors[key]}>
                <Input
                    className={touchInput + ' read-only:bg-muted'}
                    name={key}
                    type={type}
                    autoComplete={familyAutocomplete[key] ?? 'off'}
                    {...numericInput(key, String(data[key] ?? ''))}
                    required={required}
                    readOnly={
                        verifiedGuardian &&
                        (key === 'guardianName' || key === 'guardianDni')
                    }
                    onChange={(event) => {
                        setData(key, inputValue(key, event.target.value));
                    }}
                    aria-invalid={Boolean(errors[key])}
                />
            </Field>
        );
    const localitySelect = (
        label: string,
        value: string,
        change: (value: string) => void,
        name: string,
        invalid: boolean,
    ) => {
        const existingOption = recordId && value && !localities.includes(value);

        return (
            <select
                aria-label={label}
                aria-invalid={invalid}
                name={name}
                className={touchSelect}
                value={
                    localities.includes(value) || existingOption ? value : ''
                }
                required
                onChange={(event) => change(event.target.value)}
            >
                <option value="">Seleccioná una localidad</option>
                {localities.map((name) => (
                    <option key={name}>{name}</option>
                ))}
                {existingOption && <option>{value}</option>}
            </select>
        );
    };

    return (
        <form
            ref={formRef}
            noValidate
            onSubmit={submit}
            onChange={(event) => {
                if (isFormField(event.target) && event.target.name) {
                    form.clearErrors(event.target.name as keyof typeof errors);
                }
            }}
            className="grid min-w-0 gap-6"
        >
            {!staff && !renewalRegistration && step === 0 && (
                <details className="rounded-xl border bg-muted/35 p-3 text-sm">
                    <summary className="cursor-pointer font-semibold">
                        Qué necesitás antes de empezar
                    </summary>
                    <ul className="mt-2 grid list-disc gap-1 pl-5 text-muted-foreground">
                        <li>
                            DNI, fecha de nacimiento y grupo sanguíneo de cada
                            participante.
                        </li>
                        <li>
                            Nombre, DNI y teléfono de un contacto de emergencia.
                        </li>
                        {draftParticipant !== undefined && (
                            <li>
                                Cuando veas «Borrador guardado», podés cerrar la
                                página y seguir más tarde con la misma cuenta.
                            </li>
                        )}
                    </ul>
                </details>
            )}
            {!quickRenewal && (
                <>
                    <ol
                        aria-label="Pasos de la inscripción"
                        className="grid grid-cols-4 gap-1 sm:gap-3"
                    >
                        {steps.map(({ label, icon: Icon }, index) => {
                            const active = index === step;
                            const complete = index < step;
                            const Marker = complete ? Check : Icon;

                            return (
                                <li
                                    key={label}
                                    aria-current={active ? 'step' : undefined}
                                    className={
                                        'grid min-w-0 justify-items-center gap-1.5 rounded-xl border px-0.5 py-2 text-center text-xs sm:gap-2 sm:p-3 sm:text-sm ' +
                                        (active
                                            ? 'border-teal-600 bg-teal-50 font-semibold text-teal-950 dark:border-teal-500 dark:bg-teal-950 dark:text-teal-100'
                                            : 'border-transparent text-muted-foreground')
                                    }
                                >
                                    <span
                                        className={
                                            'grid size-8 place-items-center rounded-full ' +
                                            (active || complete
                                                ? 'bg-teal-700 text-white'
                                                : 'bg-muted')
                                        }
                                    >
                                        <Marker
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span className="max-w-full break-words">
                                        {label}
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    <div className="grid gap-1">
                        <p className="text-xs font-semibold text-muted-foreground">
                            Paso {step + 1} de {steps.length}
                        </p>
                        <h2
                            ref={headingRef}
                            tabIndex={-1}
                            className="scroll-mt-6 text-2xl font-bold tracking-tight outline-none"
                        >
                            {steps[step].title}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {steps[step].description}
                        </p>
                    </div>
                </>
            )}
            {quickRenewal && (
                <div className="grid gap-3 rounded-xl border border-teal-600/25 bg-teal-50 p-4 dark:bg-teal-950">
                    <p className="font-bold">
                        Reinscripción de{' '}
                        {data.children[0]?.childName || 'participante'}
                    </p>
                    <p className="text-sm">
                        {hasFamilyFields || hasChildFields
                            ? 'Completá los datos pendientes antes de confirmar. Podés revisar los demás datos desde el botón de abajo.'
                            : 'Recuperamos los datos del año pasado. Revisá la sede y las autorizaciones antes de confirmar.'}
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 justify-self-start"
                        onClick={() => {
                            setEditingProfile(true);
                            goTo(0);
                        }}
                    >
                        Revisar y editar todos los datos
                    </Button>
                </div>
            )}
            {errors.renewalRegistration && (
                <p role="alert" className="text-sm text-red-700">
                    {errors.renewalRegistration}
                </p>
            )}
            {Object.keys(errors).some(
                (name) => stepForField(name) === step || quickRenewal,
            ) && (
                <p
                    role="alert"
                    className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900"
                >
                    Revisá los campos marcados para continuar.
                </p>
            )}

            {(step === 0 || quickRenewal) && (
                <fieldset className="grid gap-2">
                    <legend className="mb-2 flex items-center gap-2 font-semibold">
                        <MapPin
                            className="size-4 text-teal-700 dark:text-teal-300"
                            aria-hidden="true"
                        />{' '}
                        Elegí una sede
                    </legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {Object.entries(locations).map(([code, location]) => (
                            <label
                                key={code}
                                className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border p-2.5 hover:border-teal-600 has-checked:border-teal-600 has-checked:bg-teal-50 dark:has-checked:bg-teal-950"
                            >
                                <input
                                    className="size-5 shrink-0 accent-teal-700"
                                    type="radio"
                                    name="selectedLocation"
                                    value={code}
                                    checked={data.selectedLocation === code}
                                    required
                                    aria-invalid={Boolean(
                                        errors.selectedLocation,
                                    )}
                                    disabled={
                                        !staff && location.remaining === 0
                                    }
                                    onChange={() => {
                                        setData('selectedLocation', code);
                                        form.clearErrors('selectedLocation');
                                    }}
                                />
                                <img
                                    className="size-14 shrink-0 rounded-md object-cover sm:size-16"
                                    src={
                                        '/assets/colonias/' +
                                        code.toLowerCase() +
                                        '.jpg'
                                    }
                                    alt=""
                                />
                                <span className="grid gap-0.5 text-sm">
                                    <span className="font-semibold">
                                        {location.name}
                                    </span>
                                    {location.remaining !== undefined && (
                                        <span className="text-muted-foreground">
                                            {location.remaining > 0
                                                ? location.remaining + ' cupos'
                                                : 'Sin cupos'}
                                        </span>
                                    )}
                                </span>
                            </label>
                        ))}
                    </div>
                    {!hasAvailableLocation && (
                        <p className="text-sm text-muted-foreground">
                            Por el momento no hay cupos disponibles.
                        </p>
                    )}
                    {errors.selectedLocation && (
                        <p role="alert" className="text-sm text-destructive">
                            {errors.selectedLocation}
                        </p>
                    )}
                </fieldset>
            )}

            {(step === 0 || (quickRenewal && hasFamilyFields)) && (
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {verifiedGuardian && !quickRenewal && (
                            <p className="flex items-center gap-2 text-sm font-medium text-teal-700 sm:col-span-2 dark:text-teal-300">
                                <ShieldCheck
                                    className="size-4"
                                    aria-hidden="true"
                                />{' '}
                                Tus datos de tutor se completaron con tu sesión.
                            </p>
                        )}
                        {familyInput(
                            'guardianName',
                            'Nombre y apellido',
                            'text',
                            true,
                        )}
                        {familyInput(
                            'guardianDni',
                            'DNI del responsable',
                            'text',
                            true,
                        )}
                        {familyInput('guardianPhone', 'Celular', 'tel', true)}
                        {familyInput(
                            'guardianLandline',
                            'Teléfono alternativo (opcional)',
                            'tel',
                        )}
                        {familyInput(
                            'guardianEmail',
                            'Correo electrónico (opcional)',
                            'email',
                        )}
                        {showQuickField('guardianRelation') && (
                            <Field
                                label="Vínculo con el participante"
                                error={errors.guardianRelation}
                            >
                                <select
                                    className={touchSelect}
                                    required
                                    name="guardianRelation"
                                    aria-label="Vínculo con el participante"
                                    aria-invalid={Boolean(
                                        errors.guardianRelation,
                                    )}
                                    value={data.guardianRelation}
                                    onChange={(event) =>
                                        setData(
                                            'guardianRelation',
                                            event.target.value,
                                        )
                                    }
                                >
                                    <option value="">
                                        Seleccioná una opción
                                    </option>
                                    {Array.from(
                                        new Set(
                                            [
                                                'Padre',
                                                'Madre',
                                                'Tutor Legal',
                                                'Abuelo/a',
                                                'Tío/a',
                                                'Otro',
                                                data.guardianRelation,
                                            ].filter(Boolean),
                                        ),
                                    ).map((option) => (
                                        <option key={option}>{option}</option>
                                    ))}
                                </select>
                            </Field>
                        )}
                        {data.guardianRelation === 'Otro' &&
                            familyInput(
                                'guardianRelationOther',
                                'Indicá el vínculo',
                                'text',
                                true,
                            )}
                    </div>
                    {!quickRenewal && (
                        <label className="flex min-h-11 items-center gap-3 text-sm">
                            <input
                                className="size-5 shrink-0"
                                type="checkbox"
                                checked={data.guardianAddressSame}
                                onChange={(event) =>
                                    setData(
                                        'guardianAddressSame',
                                        event.target.checked,
                                    )
                                }
                            />{' '}
                            Comparto el domicilio del participante
                        </label>
                    )}
                    {!data.guardianAddressSame &&
                        (!quickRenewal ||
                            quickFields.some(
                                (field) =>
                                    field.startsWith('guardianAddress') ||
                                    field === 'guardianNeighborhood',
                            )) && (
                            <div className="grid gap-4 sm:grid-cols-3">
                                {familyInput(
                                    'guardianAddress',
                                    'Domicilio del responsable',
                                    'text',
                                    true,
                                )}
                                {familyInput(
                                    'guardianAddressNumber',
                                    'Número (opcional)',
                                )}
                                {showQuickField('guardianNeighborhood') && (
                                    <Field
                                        label="Localidad del responsable"
                                        error={errors.guardianNeighborhood}
                                    >
                                        {localitySelect(
                                            'Localidad del responsable',
                                            data.guardianNeighborhood,
                                            (value) =>
                                                setData(
                                                    'guardianNeighborhood',
                                                    value,
                                                ),
                                            'guardianNeighborhood',
                                            Boolean(
                                                errors.guardianNeighborhood,
                                            ),
                                        )}
                                    </Field>
                                )}
                            </div>
                        )}
                    {(!quickRenewal ||
                        quickFields.some((field) =>
                            field.startsWith('emergency'),
                        )) && (
                        <fieldset className="grid min-w-0 gap-4 rounded-xl border bg-muted/35 p-4 sm:grid-cols-3">
                            <legend className="px-2 font-semibold">
                                Contacto de emergencia
                            </legend>
                            {familyInput(
                                'emergencyName',
                                'Nombre y apellido',
                                'text',
                                true,
                            )}
                            {familyInput(
                                'emergencyDni',
                                recordId && !family?.emergencyDni
                                    ? 'DNI del contacto (opcional en fichas anteriores)'
                                    : 'DNI del contacto',
                                'text',
                                !recordId || Boolean(family?.emergencyDni),
                            )}
                            {familyInput(
                                'emergencyPhone',
                                'Teléfono',
                                'tel',
                                true,
                            )}
                            {showQuickField('emergencyRelation') && (
                                <Field
                                    label="Vínculo con el participante"
                                    error={errors.emergencyRelation}
                                >
                                    <select
                                        className={touchSelect}
                                        name="emergencyRelation"
                                        required
                                        value={data.emergencyRelation}
                                        aria-invalid={Boolean(
                                            errors.emergencyRelation,
                                        )}
                                        onChange={(event) => {
                                            setData(
                                                'emergencyRelation',
                                                event.target.value,
                                            );
                                            form.clearErrors(
                                                'emergencyRelationOther',
                                            );
                                        }}
                                    >
                                        <option value="">
                                            Seleccioná una opción
                                        </option>
                                        {emergencyRelationships.map(
                                            (relation) => (
                                                <option key={relation}>
                                                    {relation}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </Field>
                            )}
                            {data.emergencyRelation === 'Otro' &&
                                familyInput(
                                    'emergencyRelationOther',
                                    'Indicá el vínculo del contacto',
                                    'text',
                                    true,
                                )}
                        </fieldset>
                    )}
                </>
            )}

            {(step === 1 || step === 2 || (quickRenewal && hasChildFields)) && (
                <>
                    {step === 1 && ageRange && (
                        <p className="text-sm text-muted-foreground">
                            Para participantes de {ageRange[0]} a {ageRange[1]}{' '}
                            años al inicio de la colonia.
                        </p>
                    )}
                    {data.children.map((child, index) => {
                        const update = <K extends keyof Child>(
                            key: K,
                            value: Child[K],
                        ) =>
                            setData(
                                'children',
                                data.children.map((item, current) =>
                                    current === index
                                        ? { ...item, [key]: value }
                                        : item,
                                ),
                            );
                        const error = (key: keyof Child) =>
                            errors[
                                `children.${index}.${key}` as keyof typeof errors
                            ];
                        const input = (
                            key: keyof Child,
                            label: string,
                            type = 'text',
                            required = false,
                        ) =>
                            showQuickField(`children.${index}.${key}`) && (
                                <Field
                                    key={key}
                                    label={label}
                                    error={error(key)}
                                >
                                    <Input
                                        className={touchInput}
                                        name={`children.${index}.${key}`}
                                        readOnly={Boolean(
                                            renewalRegistration &&
                                            key === 'childDni',
                                        )}
                                        autoComplete={
                                            key === 'childName'
                                                ? `section-participante-${index} name`
                                                : key === 'childDob'
                                                  ? `section-participante-${index} bday`
                                                  : 'off'
                                        }
                                        type={type}
                                        {...numericInput(
                                            key,
                                            String(child[key] ?? ''),
                                        )}
                                        required={required}
                                        max={
                                            type === 'date'
                                                ? (startsOn ?? undefined)
                                                : undefined
                                        }
                                        onChange={(event) =>
                                            update(
                                                key,
                                                inputValue(
                                                    key,
                                                    event.target.value,
                                                ),
                                            )
                                        }
                                        aria-invalid={Boolean(error(key))}
                                    />
                                </Field>
                            );
                        const select = (
                            key: 'childGender' | 'bloodType',
                            label: string,
                            options: string[],
                        ) =>
                            showQuickField(`children.${index}.${key}`) && (
                                <Field label={label} error={error(key)}>
                                    <select
                                        className={touchSelect}
                                        aria-label={label}
                                        aria-invalid={Boolean(error(key))}
                                        name={`children.${index}.${key}`}
                                        value={child[key]}
                                        required
                                        onChange={(event) =>
                                            update(key, event.target.value)
                                        }
                                    >
                                        <option value="">
                                            Seleccioná una opción
                                        </option>
                                        {options.map((option) => (
                                            <option key={option}>
                                                {option}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                            );

                        return (
                            <fieldset
                                key={index}
                                className="grid min-w-0 gap-4 rounded-xl border bg-muted/25 p-4 sm:p-5"
                            >
                                <legend className="rounded-md bg-card px-2 font-semibold">
                                    {child.childName.trim() ||
                                        'Participante ' + (index + 1)}
                                </legend>
                                {step === 1 && data.children.length > 1 && (
                                    <Button
                                        className="h-11 justify-self-end sm:h-8"
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setData(
                                                'children',
                                                data.children.filter(
                                                    (_, current) =>
                                                        current !== index,
                                                ),
                                            )
                                        }
                                    >
                                        Quitar participante
                                    </Button>
                                )}
                                {(step === 1 ||
                                    (quickRenewal &&
                                        quickFields.some(
                                            (field) =>
                                                field.startsWith(
                                                    `children.${index}.`,
                                                ) && stepForField(field) === 1,
                                        ))) && (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        {input(
                                            'childName',
                                            'Nombre y apellido',
                                            'text',
                                            true,
                                        )}
                                        {input('childDni', 'DNI', 'text', true)}
                                        {input(
                                            'childDob',
                                            'Fecha de nacimiento',
                                            'date',
                                            true,
                                        )}
                                        {select('childGender', 'Género', [
                                            'Femenino',
                                            'Masculino',
                                            'Otro',
                                            'Prefiero no decirlo',
                                        ])}
                                        {child.childGender === 'Otro' &&
                                            input(
                                                'childGenderOther',
                                                'Indicá el género',
                                                'text',
                                                true,
                                            )}
                                        {input(
                                            'childAddress',
                                            'Domicilio',
                                            'text',
                                            true,
                                        )}
                                        {input(
                                            'childAddressNumber',
                                            'Número (opcional)',
                                        )}
                                        {step === 1 &&
                                            index > 0 &&
                                            data.children[0].childAddress && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="min-h-11 w-fit whitespace-normal"
                                                    onClick={() => {
                                                        const first =
                                                            data.children[0];
                                                        setData(
                                                            'children',
                                                            data.children.map(
                                                                (
                                                                    item,
                                                                    current,
                                                                ) =>
                                                                    current ===
                                                                    index
                                                                        ? {
                                                                              ...item,
                                                                              childAddress:
                                                                                  first.childAddress,
                                                                              childAddressNumber:
                                                                                  first.childAddressNumber,
                                                                              childNeighborhood:
                                                                                  first.childNeighborhood,
                                                                          }
                                                                        : item,
                                                            ),
                                                        );
                                                        form.clearErrors(
                                                            `children.${index}.childAddress`,
                                                            `children.${index}.childAddressNumber`,
                                                            `children.${index}.childNeighborhood`,
                                                        );
                                                    }}
                                                >
                                                    Copiar domicilio del primer
                                                    participante
                                                </Button>
                                            )}
                                        {showQuickField(
                                            `children.${index}.childNeighborhood`,
                                        ) && (
                                            <Field
                                                label="Localidad"
                                                error={error(
                                                    'childNeighborhood',
                                                )}
                                            >
                                                {localitySelect(
                                                    'Localidad',
                                                    child.childNeighborhood,
                                                    (value) =>
                                                        update(
                                                            'childNeighborhood',
                                                            value,
                                                        ),
                                                    `children.${index}.childNeighborhood`,
                                                    Boolean(
                                                        error(
                                                            'childNeighborhood',
                                                        ),
                                                    ),
                                                )}
                                            </Field>
                                        )}
                                    </div>
                                )}
                                {step === 1 && (
                                    <label className="flex min-h-11 items-center gap-3 text-sm">
                                        <input
                                            className="size-5 shrink-0"
                                            type="checkbox"
                                            name={
                                                'children.' +
                                                index +
                                                '.usesLineaFray'
                                            }
                                            checked={child.usesLineaFray}
                                            onChange={(event) =>
                                                update(
                                                    'usesLineaFray',
                                                    event.target.checked,
                                                )
                                            }
                                        />{' '}
                                        Utilizará Línea Fray
                                    </label>
                                )}
                                {(step === 2 ||
                                    (quickRenewal &&
                                        quickFields.some(
                                            (field) =>
                                                field.startsWith(
                                                    `children.${index}.`,
                                                ) && stepForField(field) === 2,
                                        ))) && (
                                    <>
                                        {select(
                                            'bloodType',
                                            'Grupo sanguíneo',
                                            [
                                                'A+',
                                                'A-',
                                                'B+',
                                                'B-',
                                                'AB+',
                                                'AB-',
                                                'O+',
                                                'O-',
                                            ],
                                        )}
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {health.map(
                                                ([key, details, label]) =>
                                                    showQuickField(
                                                        `children.${index}.${details}`,
                                                    ) && (
                                                        <div
                                                            key={key}
                                                            className="grid content-start gap-2 rounded-lg border bg-card px-3 py-1 has-checked:border-teal-600"
                                                        >
                                                            <label className="flex min-h-11 items-center gap-3 text-sm">
                                                                <input
                                                                    className="size-5 shrink-0"
                                                                    type="checkbox"
                                                                    checked={
                                                                        child[
                                                                            key
                                                                        ]
                                                                    }
                                                                    onChange={(
                                                                        event,
                                                                    ) =>
                                                                        update(
                                                                            key,
                                                                            event
                                                                                .target
                                                                                .checked,
                                                                        )
                                                                    }
                                                                />{' '}
                                                                {label}
                                                            </label>
                                                            {child[key] &&
                                                                input(
                                                                    details,
                                                                    'Detalle',
                                                                    'text',
                                                                    true,
                                                                )}
                                                        </div>
                                                    ),
                                            )}
                                            {input(
                                                'doctorName',
                                                'Profesional de cabecera (opcional)',
                                            )}
                                            {input(
                                                'doctorPhone',
                                                'Teléfono del profesional (opcional)',
                                                'tel',
                                            )}
                                        </div>
                                    </>
                                )}
                            </fieldset>
                        );
                    })}
                    {step === 1 &&
                        !recordId &&
                        !renewalRegistration &&
                        data.children.length < 3 && (
                            <Button
                                type="button"
                                variant="outline"
                                className="h-11 justify-self-start sm:h-9"
                                onClick={() => {
                                    setData('children', [
                                        ...data.children,
                                        { ...emptyChild },
                                    ]);
                                    goTo(
                                        1,
                                        `children.${data.children.length}.childName`,
                                    );
                                }}
                            >
                                <Plus className="size-4" aria-hidden="true" />{' '}
                                Agregar otro participante
                            </Button>
                        )}
                </>
            )}

            {step === 3 && (
                <div className="grid gap-4">
                    {procedureForm && (
                        <ProcedureFields
                            form={procedureForm}
                            errors={errors}
                            answers={data.answers}
                            onChange={(id, value) =>
                                setData('answers', {
                                    ...data.answers,
                                    [id]: value,
                                })
                            }
                        />
                    )}
                    <div className="grid gap-3 rounded-xl border bg-muted/35 p-4 sm:grid-cols-2">
                        <div className="grid content-start gap-1">
                            <span className="text-xs font-semibold text-muted-foreground">
                                Sede
                            </span>
                            <span className="font-semibold">
                                {locations[data.selectedLocation]?.name}
                            </span>
                        </div>
                        <div className="grid gap-1">
                            <span className="text-xs font-semibold text-muted-foreground">
                                Participantes
                            </span>
                            <ul className="grid gap-1 text-sm font-medium">
                                {data.children.map((child, index) => (
                                    <li key={index}>{child.childName}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                    {(
                        [
                            [
                                'authMedical',
                                'Atención médica de urgencia',
                                'Autorizo a los responsables de la colonia a tomar decisiones médico-quirúrgicas en caso de urgencia y a trasladar a los participantes a un centro asistencial si fuera necesario.',
                            ],
                            [
                                'authActivities',
                                'Participación en actividades',
                                'Autorizo la participación en las actividades deportivas, recreativas y culturales organizadas por la colonia. Eximo de responsabilidad a la Municipalidad y sus agentes por los accidentes que pudieran ocurrir, salvo dolo o culpa grave.',
                            ],
                            [
                                'affidavitAccepted',
                                'Declaración responsable',
                                'Declaro que los datos son correctos y que soy responsable de los participantes incluidos en esta inscripción.',
                            ],
                        ] as const
                    ).map(([key, title, label]) => (
                        <Field key={key} label="" error={errors[key]}>
                            <span className="flex items-start gap-3 rounded-xl border p-4 has-checked:border-teal-600">
                                <input
                                    className="mt-0.5 size-5 shrink-0"
                                    name={key}
                                    aria-invalid={Boolean(errors[key])}
                                    type="checkbox"
                                    checked={data[key]}
                                    required
                                    onChange={(event) =>
                                        setData(key, event.target.checked)
                                    }
                                />
                                <span className="grid gap-1">
                                    <span className="font-semibold">
                                        {title}
                                    </span>
                                    <span className="font-normal text-muted-foreground">
                                        {label}
                                    </span>
                                </span>
                            </span>
                        </Field>
                    ))}
                    {staff ? (
                        <fieldset className="grid gap-2 rounded-md border p-3">
                            <legend className="px-1 text-sm font-semibold">
                                Autorización de uso de imagen
                            </legend>
                            <p className="text-sm">
                                La autorización permite a la Municipalidad
                                utilizar fotos y videos de la colonia para
                                difusión institucional y promoción de futuras
                                actividades, sin fines comerciales.
                            </p>
                            {[true, false].map((value) => (
                                <label
                                    key={String(value)}
                                    className="flex min-h-11 items-center gap-3 text-sm"
                                >
                                    <input
                                        className="size-5 shrink-0"
                                        type="radio"
                                        aria-invalid={Boolean(errors.authImage)}
                                        name="authImage"
                                        checked={data.authImage === value}
                                        required
                                        onChange={() =>
                                            setData('authImage', value)
                                        }
                                    />{' '}
                                    {value ? 'Sí, autorizo' : 'No autorizo'}
                                </label>
                            ))}
                            {errors.authImage && (
                                <p
                                    role="alert"
                                    className="text-sm text-red-700"
                                >
                                    {errors.authImage}
                                </p>
                            )}
                        </fieldset>
                    ) : (
                        <aside
                            aria-label="Uso de imagen"
                            className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-800 dark:bg-teal-950"
                        >
                            <Info
                                className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300"
                                aria-hidden="true"
                            />
                            <div className="grid gap-1">
                                <h3 className="text-sm font-semibold">
                                    Uso de imagen
                                </h3>
                                <p className="text-sm">
                                    Al enviar la preinscripción, autorizás a la
                                    Municipalidad a utilizar fotos y videos de
                                    la colonia para difusión institucional y
                                    promoción de futuras actividades, sin fines
                                    comerciales.
                                </p>
                            </div>
                        </aside>
                    )}
                </div>
            )}

            <div
                className={
                    staff
                        ? 'flex flex-wrap gap-2 border-t pt-4 sm:gap-3'
                        : 'sticky bottom-0 z-20 -mx-2 flex flex-wrap items-center gap-2 rounded-t-xl border-t bg-card px-2 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-[0_-5px_16px_-10px_rgb(0_0_0/.45)] sm:static sm:mx-0 sm:gap-3 sm:rounded-none sm:px-0 sm:pt-4 sm:pb-0 sm:shadow-none'
                }
            >
                {((!staff && !quickRenewal) ||
                    draftParticipant !== undefined) && (
                    <div className="flex w-full flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
                        {draftParticipant !== undefined && (
                            <p role="status">
                                {draft.status === 'saving'
                                    ? 'Guardando borrador…'
                                    : draft.status === 'saved'
                                      ? 'Borrador guardado en tu cuenta.'
                                      : draft.status === 'error'
                                        ? draft.error
                                        : 'El avance se guarda en tu cuenta.'}
                            </p>
                        )}
                        {!staff && !quickRenewal && (
                            <span className="ml-auto shrink-0 font-semibold sm:hidden">
                                Paso {step + 1} de {steps.length}
                            </span>
                        )}
                        {draft.status === 'error' && (
                            <button
                                className="min-h-8 font-semibold underline"
                                type="button"
                                onClick={draft.retry}
                            >
                                Reintentar
                            </button>
                        )}
                    </div>
                )}
                {renewalRegistration && editingProfile && (
                    <button
                        type="button"
                        className="min-h-9 w-full text-left text-xs font-semibold underline"
                        onClick={() => {
                            setQuickFields(renewalFields(data, localities));
                            setEditingProfile(false);
                            goTo(steps.length - 1);
                        }}
                    >
                        Volver al resumen de reinscripción
                    </button>
                )}
                {step > 0 && !quickRenewal && (
                    <Button
                        type="button"
                        variant="outline"
                        className="h-11 sm:h-9"
                        onClick={() => goTo(step - 1)}
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />{' '}
                        Volver
                    </Button>
                )}
                <Button
                    className="h-11 flex-1 sm:ml-auto sm:h-9 sm:flex-none"
                    type="submit"
                    disabled={
                        processing ||
                        (step === steps.length - 1 &&
                            draft.status === 'saving') ||
                        ((step === 0 || quickRenewal) && !hasAvailableLocation)
                    }
                >
                    {processing
                        ? 'Guardando…'
                        : step < steps.length - 1
                          ? 'Ir a ' + steps[step + 1].label.toLowerCase()
                          : recordId
                            ? 'Guardar cambios'
                            : renewalRegistration
                              ? 'Confirmar reinscripción'
                              : 'Enviar preinscripción'}
                    {!processing && step < steps.length - 1 && (
                        <ArrowRight className="size-4" aria-hidden="true" />
                    )}
                </Button>
            </div>
        </form>
    );
}
