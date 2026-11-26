import { useForm } from '@inertiajs/react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    store as staffStore,
    update as staffUpdate,
} from '@/routes/admin/colonies';
import { store } from '@/routes/colonies';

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
    emergencyPhone: '',
    emergencyRelation: '',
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
type FormData = Family & { selectedLocation: string; children: Child[] };
type Props = {
    locations: Locations;
    localities: string[];
    family?: FamilyProfile | null;
    childrenProfiles?: ChildProfile[];
    selectedLocation?: string;
    staff?: boolean;
    recordId?: number;
    ageRange?: [number, number];
    startsOn?: string | null;
};

const steps = [
    'Datos del responsable',
    'Participantes y salud',
    'Autorizaciones',
];

function mergeProfile<T extends Child | Family>(
    defaults: T,
    profile?: Imported<T> | null,
): T {
    return {
        ...defaults,
        ...Object.fromEntries(
            Object.entries(profile ?? {}).filter(([, value]) => value !== null),
        ),
    };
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
    family,
    childrenProfiles,
    selectedLocation = '',
    staff = false,
    recordId,
    ageRange,
    startsOn,
}: Props) {
    const form = useForm<FormData>({
        ...mergeProfile(emptyFamily, family),
        selectedLocation,
        children: (childrenProfiles?.length
            ? childrenProfiles.slice(0, recordId ? 1 : 3)
            : [undefined]
        ).map((child) => mergeProfile(emptyChild, child)),
    });
    const [navigation, setNavigation] = useState<{
        step: number;
        focus?: string;
    }>({ step: 0 });
    const { step } = navigation;
    const formRef = useRef<HTMLFormElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const { data, errors, processing, setData } = form;

    useEffect(() => {
        if (!navigation.focus) {
            return;
        }

        const field = formRef.current?.querySelector<HTMLElement>(
            `[name="${CSS.escape(navigation.focus)}"]`,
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

        if (step < 2) {
            goTo(step + 1);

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
                const fields = Object.keys(validationErrors);
                const familyField = fields.find((key) =>
                    /^(selectedLocation|guardian|emergency)/.test(key),
                );
                const childField = fields.find((key) =>
                    key.startsWith('children'),
                );
                const next = familyField ? 0 : childField ? 1 : 2;
                goTo(next, familyField ?? childField ?? fields[0]);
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
        'h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base text-foreground sm:h-9 sm:text-sm';

    const familyInput = (
        key: keyof Family & keyof FormData,
        label: string,
        type = 'text',
        required = false,
    ) => (
        <Field key={key} label={label} error={errors[key]}>
            <Input
                className={touchInput}
                name={key}
                type={type}
                autoComplete={familyAutocomplete[key] ?? 'off'}
                value={String(data[key] ?? '')}
                required={required}
                inputMode={key === 'guardianDni' ? 'numeric' : undefined}
                onChange={(event) => {
                    setData(key, event.target.value);
                    form.clearErrors(key);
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
        <form ref={formRef} onSubmit={submit} className="grid min-w-0 gap-6">
            <p className="text-sm font-medium text-muted-foreground sm:hidden">
                Paso {step + 1} de {steps.length}
            </p>
            <ol
                aria-label="Pasos de la inscripción"
                className="hidden grid-cols-3 gap-2 sm:grid sm:text-sm"
            >
                {steps.map((label, index) => (
                    <li
                        key={label}
                        aria-current={index === step ? 'step' : undefined}
                        className={
                            index === step
                                ? 'border-b-2 border-teal-600 pb-2 font-semibold'
                                : 'border-b pb-2 text-muted-foreground'
                        }
                    >
                        {index + 1}. {label}
                    </li>
                ))}
            </ol>
            <h2
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-6 text-xl font-bold outline-none"
            >
                {steps[step]}
            </h2>
            {Object.keys(errors).length > 0 && (
                <p
                    role="alert"
                    className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900"
                >
                    Revisá los campos marcados para continuar.
                </p>
            )}

            {step === 0 && (
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Sede" error={errors.selectedLocation}>
                            <select
                                className={touchSelect}
                                name="selectedLocation"
                                aria-label="Sede"
                                aria-invalid={Boolean(errors.selectedLocation)}
                                value={data.selectedLocation}
                                required
                                onChange={(event) =>
                                    setData(
                                        'selectedLocation',
                                        event.target.value,
                                    )
                                }
                            >
                                <option value="">Seleccioná una sede</option>
                                {Object.entries(locations).map(
                                    ([code, location]) => (
                                        <option
                                            key={code}
                                            value={code}
                                            disabled={location.remaining === 0}
                                        >
                                            {location.name}
                                            {location.remaining !== undefined
                                                ? ` · ${location.remaining} cupos`
                                                : ''}
                                        </option>
                                    ),
                                )}
                            </select>
                        </Field>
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
                        <Field
                            label="Vínculo con el participante"
                            error={errors.guardianRelation}
                        >
                            <select
                                className={touchSelect}
                                required
                                name="guardianRelation"
                                aria-label="Vínculo con el participante"
                                aria-invalid={Boolean(errors.guardianRelation)}
                                value={data.guardianRelation}
                                onChange={(event) =>
                                    setData(
                                        'guardianRelation',
                                        event.target.value,
                                    )
                                }
                            >
                                <option value="">Seleccioná una opción</option>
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
                        {data.guardianRelation === 'Otro' &&
                            familyInput(
                                'guardianRelationOther',
                                'Indicá el vínculo',
                                'text',
                                true,
                            )}
                    </div>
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
                    {!data.guardianAddressSame && (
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
                            <Field
                                label="Localidad del responsable"
                                error={errors.guardianNeighborhood}
                            >
                                {localitySelect(
                                    'Localidad del responsable',
                                    data.guardianNeighborhood,
                                    (value) =>
                                        setData('guardianNeighborhood', value),
                                    'guardianNeighborhood',
                                    Boolean(errors.guardianNeighborhood),
                                )}
                            </Field>
                        </div>
                    )}
                    <fieldset className="grid min-w-0 gap-4 rounded-lg border p-3 sm:grid-cols-3 sm:p-4">
                        <legend className="px-2 font-semibold">
                            Contacto de emergencia
                        </legend>
                        {familyInput(
                            'emergencyName',
                            'Nombre y apellido',
                            'text',
                            true,
                        )}
                        {familyInput('emergencyPhone', 'Teléfono', 'tel', true)}
                        {familyInput(
                            'emergencyRelation',
                            'Vínculo',
                            'text',
                            true,
                        )}
                    </fieldset>
                </>
            )}

            {step === 1 && (
                <>
                    {ageRange && (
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
                        ) => (
                            <Field key={key} label={label} error={error(key)}>
                                <Input
                                    className={touchInput}
                                    name={`children.${index}.${key}`}
                                    autoComplete={
                                        key === 'childName'
                                            ? `section-participante-${index} name`
                                            : key === 'childDob'
                                              ? `section-participante-${index} bday`
                                              : 'off'
                                    }
                                    type={type}
                                    value={String(child[key] ?? '')}
                                    required={required}
                                    inputMode={
                                        key === 'childDni'
                                            ? 'numeric'
                                            : undefined
                                    }
                                    max={
                                        type === 'date'
                                            ? (startsOn ?? undefined)
                                            : undefined
                                    }
                                    onChange={(event) =>
                                        update(key, event.target.value)
                                    }
                                    aria-invalid={Boolean(error(key))}
                                />
                            </Field>
                        );
                        const select = (
                            key: 'childGender' | 'bloodType',
                            label: string,
                            options: string[],
                        ) => (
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
                                        <option key={option}>{option}</option>
                                    ))}
                                </select>
                            </Field>
                        );

                        return (
                            <fieldset
                                key={index}
                                className="grid min-w-0 gap-4 rounded-lg border p-3 sm:p-4"
                            >
                                <legend className="px-2 font-semibold">
                                    Participante {index + 1}
                                </legend>
                                {data.children.length > 1 && (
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
                                    <Field
                                        label="Localidad"
                                        error={error('childNeighborhood')}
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
                                            Boolean(error('childNeighborhood')),
                                        )}
                                    </Field>
                                </div>
                                <h3 className="mt-2 font-semibold">
                                    Ficha de salud
                                </h3>
                                {select('bloodType', 'Grupo sanguíneo', [
                                    'A+',
                                    'A-',
                                    'B+',
                                    'B-',
                                    'AB+',
                                    'AB-',
                                    'O+',
                                    'O-',
                                ])}
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {health.map(([key, details, label]) => (
                                        <div
                                            key={key}
                                            className="grid content-start gap-2 rounded-md border px-3 py-1"
                                        >
                                            <label className="flex min-h-11 items-center gap-3 text-sm">
                                                <input
                                                    className="size-5 shrink-0"
                                                    type="checkbox"
                                                    checked={child[key]}
                                                    onChange={(event) =>
                                                        update(
                                                            key,
                                                            event.target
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
                                    ))}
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
                                <label className="flex min-h-11 items-center gap-3 text-sm">
                                    <input
                                        className="size-5 shrink-0"
                                        type="checkbox"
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
                            </fieldset>
                        );
                    })}
                    {!recordId && data.children.length < 3 && (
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
                            Agregar otro participante
                        </Button>
                    )}
                </>
            )}

            {step === 2 && (
                <div className="grid gap-4">
                    {(
                        [
                            [
                                'authMedical',
                                'Autorizo a los responsables de la colonia a tomar decisiones médico-quirúrgicas en caso de urgencia y a trasladar a los participantes a un centro asistencial si fuera necesario.',
                            ],
                            [
                                'authActivities',
                                'Autorizo la participación en las actividades deportivas, recreativas y culturales organizadas por la colonia. Eximo de responsabilidad a la Municipalidad y sus agentes por los accidentes que pudieran ocurrir, salvo dolo o culpa grave.',
                            ],
                            [
                                'affidavitAccepted',
                                'Declaro que los datos son correctos y que soy responsable de los participantes incluidos en esta inscripción.',
                            ],
                        ] as const
                    ).map(([key, label]) => (
                        <Field key={key} label="" error={errors[key]}>
                            <span className="flex items-start gap-2 rounded-md border p-3">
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
                                />{' '}
                                {label}
                            </span>
                        </Field>
                    ))}
                    <fieldset className="grid gap-2 rounded-md border p-3">
                        <legend className="px-1 text-sm font-semibold">
                            Autorización de uso de imagen
                        </legend>
                        <p className="text-sm">
                            La autorización permite a la Municipalidad utilizar
                            fotos y videos de la colonia para difusión
                            institucional y promoción de futuras actividades,
                            sin fines comerciales.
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
                                    onChange={() => setData('authImage', value)}
                                />{' '}
                                {value ? 'Sí, autorizo' : 'No autorizo'}
                            </label>
                        ))}
                        {errors.authImage && (
                            <p role="alert" className="text-sm text-red-700">
                                {errors.authImage}
                            </p>
                        )}
                    </fieldset>
                </div>
            )}

            <div className="flex flex-wrap gap-2 sm:gap-3">
                {step > 0 && (
                    <Button
                        type="button"
                        variant="outline"
                        className="h-11 sm:h-9"
                        onClick={() => goTo(step - 1)}
                    >
                        Volver
                    </Button>
                )}
                <Button
                    className="h-11 flex-1 sm:ml-auto sm:h-9 sm:flex-none"
                    type="submit"
                    disabled={processing}
                >
                    {processing
                        ? 'Guardando…'
                        : step < 2
                          ? 'Continuar'
                          : recordId
                            ? 'Guardar cambios'
                            : 'Enviar preinscripción'}
                </Button>
            </div>
        </form>
    );
}
