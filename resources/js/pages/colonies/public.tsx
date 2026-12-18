import { Form, Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarDays,
    CheckCircle2,
    Copy,
    MapPin,
    Printer,
    Sun,
    UsersRound,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { CitizenHeader } from '@/components/citizen-navigation';
import RegistrationForm, {
    Field,
} from '@/components/colonies/registration-form';
import type {
    ChildProfile,
    FamilyProfile,
    Locations,
} from '@/components/colonies/registration-form';
import type { SavedColonyDraft } from '@/components/colonies/use-colony-draft';
import type { ProcedureForm } from '@/components/procedure-fields';
import {
    TutorAccessPanel,
    tutorActionClassName,
} from '@/components/tutor-access-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SiteFooter, Notices } from '@/components/website';
import { index as adminIndex } from '@/routes/admin/colonies';

import {
    clearRenewal,
    credential,
    family,
    index,
    localLogin as loginLocally,
    verifyRenewal,
} from '@/routes/colonies';

type Participant = {
    id: number;
    status: 'confirmed' | 'waiting' | 'cancelled';
    position: number | null;
    hours: string | null;
    emergencyName: string;
    emergencyPhone: string;
};
function statusLabel(item: Participant) {
    return item.status === 'confirmed'
        ? 'Inscripto'
        : item.status === 'cancelled'
          ? 'Baja registrada'
          : 'Lista de espera · Puesto ' + item.position;
}
function FamilyControls({ item, name }: { item: Participant; name: string }) {
    const contact = useForm({
        action: 'contact',
        emergencyDni: '',
        emergencyRelation: '',
        emergencyName: item.emergencyName,
        emergencyPhone: item.emergencyPhone,
    });
    const cancel = useForm({ action: 'cancel', reason: '' });

    if (item.status === 'cancelled') {
        return null;
    }

    return (
        <div className="grid gap-3 rounded-xl border p-4 print:hidden">
            <strong>{name}</strong>
            {item.status === 'confirmed' && (
                <Button asChild>
                    <a href={credential.url(item.id)} download>
                        Descargar credencial QR
                    </a>
                </Button>
            )}
            <details>
                <summary className="cursor-pointer py-2 font-semibold">
                    Contacto de emergencia
                </summary>
                <form
                    className="grid gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        contact.patch(family.url(item.id), {
                            preserveScroll: true,
                        });
                    }}
                >
                    <label>
                        Nombre y apellido
                        <Input
                            required
                            maxLength={120}
                            value={contact.data.emergencyName}
                            onChange={(e) =>
                                contact.setData('emergencyName', e.target.value)
                            }
                        />
                    </label>
                    {contact.data.emergencyName !== item.emergencyName && (
                        <>
                            <label>
                                DNI del nuevo contacto
                                <Input
                                    inputMode="numeric"
                                    required
                                    pattern="[0-9]{7,8}"
                                    maxLength={8}
                                    value={contact.data.emergencyDni}
                                    onChange={(e) =>
                                        contact.setData(
                                            'emergencyDni',
                                            e.target.value,
                                        )
                                    }
                                />
                            </label>
                            <label>
                                Vínculo con el participante
                                <Input
                                    required
                                    maxLength={60}
                                    value={contact.data.emergencyRelation}
                                    onChange={(e) =>
                                        contact.setData(
                                            'emergencyRelation',
                                            e.target.value,
                                        )
                                    }
                                />
                            </label>
                        </>
                    )}
                    <label>
                        Teléfono
                        <Input
                            required
                            type="tel"
                            pattern="[0-9]{7,15}"
                            value={contact.data.emergencyPhone}
                            onChange={(e) =>
                                contact.setData(
                                    'emergencyPhone',
                                    e.target.value,
                                )
                            }
                        />
                    </label>
                    <Button disabled={contact.processing}>
                        Guardar contacto
                    </Button>
                    {contact.hasErrors && (
                        <p role="alert">{Object.values(contact.errors)[0]}</p>
                    )}
                    {contact.recentlySuccessful && (
                        <p role="status">Contacto actualizado</p>
                    )}
                </form>
            </details>
            <details>
                <summary className="cursor-pointer py-2 text-sm text-destructive">
                    Cancelar participación
                </summary>
                <form
                    className="grid gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();

                        if (
                            window.confirm(
                                '¿Dar de baja a ' +
                                    name +
                                    '? Para volver a inscribirlo tendrás que contactar al municipio.',
                            )
                        ) {
                            cancel.patch(family.url(item.id));
                        }
                    }}
                >
                    <Input
                        required
                        maxLength={250}
                        placeholder="Motivo de la baja"
                        value={cancel.data.reason}
                        onChange={(e) =>
                            cancel.setData('reason', e.target.value)
                        }
                    />
                    <Button variant="destructive" disabled={cancel.processing}>
                        Confirmar baja
                    </Button>
                    {cancel.hasErrors && (
                        <p role="alert">{Object.values(cancel.errors)[0]}</p>
                    )}
                </form>
            </details>
        </div>
    );
}
type Receipt = {
    participants: Participant[];
    reference: string;
    location: string;
    children: string[];
    days?: (string | null)[];
};

type Props = {
    year: number;
    previousYear: number;
    open: boolean;
    dates: {
        registration_opens: string | null;
        registration_closes: string | null;
        starts_on: string | null;
        ends_on: string | null;
    };
    ageRange: [number, number];
    locations: Locations;
    localities: string[];
    emergencyRelationships: string[];
    canRenew: boolean;
    canRegister: boolean;
    signedIn: boolean;
    procedureForm: ProcedureForm;
    miCatamarcaLogin: boolean;
    localLogin: boolean;
    verifiedTutor: Pick<FamilyProfile, 'guardianName' | 'guardianDni'> | null;
    previousParticipants: { id: number; name: string; registered: boolean }[];
    renewalDraft: {
        id: number;
        family: FamilyProfile;
        child: ChildProfile;
    } | null;
    savedNewDraft: SavedColonyDraft | null;
    savedRenewalDraft: SavedColonyDraft | null;
    savedRenewalParticipants: number[];
    receipt: Receipt | null;
    currentReceipts: Receipt[];
};

export function formatDate(date: string) {
    return new Intl.DateTimeFormat('es-AR', {
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));
}

type RenewalDnis = { guardianDni: string; participantDni: string };

const dniLabels: Record<keyof RenewalDnis, string> = {
    guardianDni: 'DNI del responsable',
    participantDni: 'DNI del participante',
};

function RenewalStart({
    onContinue,
}: {
    onContinue: (dnis: RenewalDnis) => void;
}) {
    const form = useForm<RenewalDnis & { pair?: string }>({
        guardianDni: '',
        participantDni: '',
    });
    const [first, setFirst] = useState<keyof RenewalDnis>('guardianDni');
    const second = first === 'guardianDni' ? 'participantDni' : 'guardianDni';
    const fields: (keyof RenewalDnis)[] = [first, second];
    const normalized = (dni: string) => dni.replace(/[.\s-]/g, '');

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(verifyRenewal.url(), { preserveScroll: true });
    }

    function continueManually() {
        const transferable = (dni: string) =>
            /^\d{7,8}$/.test(normalized(dni)) ? normalized(dni) : '';
        onContinue({
            guardianDni: transferable(form.data.guardianDni),
            participantDni: transferable(form.data.participantDni),
        });
    }

    return (
        <form onSubmit={submit} className="grid max-w-md gap-4">
            <h2 className="text-xl font-bold">Reinscripción con DNI</h2>
            <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">
                    ¿Con qué DNI querés empezar?
                </legend>
                <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                        className="size-5 shrink-0"
                        type="radio"
                        name="renewal-identity"
                        checked={first === 'guardianDni'}
                        onChange={() => setFirst('guardianDni')}
                    />
                    Del responsable
                </label>
                <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                        className="size-5 shrink-0"
                        type="radio"
                        name="renewal-identity"
                        checked={first === 'participantDni'}
                        onChange={() => setFirst('participantDni')}
                    />
                    Del participante
                </label>
            </fieldset>
            {fields.map((name) => (
                <Field
                    key={name}
                    label={dniLabels[name]}
                    error={form.errors[name]}
                >
                    <Input
                        className="h-11 sm:h-9"
                        required
                        name={name}
                        autoComplete="off"
                        inputMode="numeric"
                        enterKeyHint={name === first ? 'next' : 'search'}
                        aria-invalid={Boolean(
                            form.errors[name] || form.errors.pair,
                        )}
                        value={form.data[name]}
                        onChange={(event) => {
                            form.setData(name, event.target.value);
                            form.clearErrors(name, 'pair');
                        }}
                    />
                </Field>
            ))}
            {form.errors.pair && (
                <p
                    role="alert"
                    className="text-sm text-red-700 dark:text-red-400"
                >
                    {form.errors.pair}
                </p>
            )}
            <div className="grid gap-2 sm:flex sm:flex-wrap">
                <Button
                    className="h-11 sm:h-9"
                    type="submit"
                    disabled={form.processing}
                >
                    Buscar ficha
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-11 whitespace-normal sm:min-h-9"
                    disabled={form.processing}
                    onClick={continueManually}
                >
                    Completar ficha manualmente
                </Button>
            </div>
        </form>
    );
}

function ReceiptPanel({
    verified,
    receipt,
    year,
    onBack,
}: {
    receipt: NonNullable<Props['receipt']>;
    verified: boolean;
    year: number;
    onBack: () => void;
}) {
    const title = useRef<HTMLHeadingElement>(null);
    const [copyStatus, setCopyStatus] = useState('');

    useEffect(() => {
        title.current?.focus({ preventScroll: true });
        title.current?.scrollIntoView({ block: 'start' });
    }, []);

    async function copyReceipt() {
        try {
            await navigator.clipboard.writeText(receipt.reference);
            setCopyStatus('Número de comprobante copiado.');
        } catch {
            setCopyStatus('Seleccioná el número de comprobante para copiarlo.');
        }
    }

    return (
        <div className="mx-auto grid w-full max-w-2xl min-w-0 gap-5 rounded-2xl border bg-card p-5 sm:p-8 print:border-0">
            <header className="grid gap-2">
                <span className="mb-1 grid size-12 place-items-center rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200">
                    <CheckCircle2 className="size-6" aria-hidden="true" />
                </span>
                <h1
                    ref={title}
                    tabIndex={-1}
                    className="scroll-mt-6 text-3xl font-bold tracking-tight outline-none"
                >
                    Estado de inscripción
                </h1>
                <p className="text-sm text-muted-foreground">
                    Guardá el número de comprobante y revisá el estado de cada
                    participante.
                </p>
            </header>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-800 dark:bg-teal-950 print:bg-white">
                <div className="grid min-w-0 gap-1">
                    <p className="text-sm font-medium">Número de comprobante</p>
                    <strong className="text-3xl font-bold tracking-wider break-all tabular-nums select-all sm:text-4xl">
                        {receipt.reference}
                    </strong>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={copyReceipt}
                    className="min-h-11 print:hidden"
                >
                    <Copy className="size-4" aria-hidden="true" /> Copiar número
                </Button>
            </div>
            <dl className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
                <div className="grid content-start gap-1">
                    <dt className="text-sm text-muted-foreground">
                        Sede · Colonias {year}
                    </dt>
                    <dd className="font-medium">{receipt.location}</dd>
                </div>
                <div className="grid gap-1">
                    <dt className="text-sm text-muted-foreground">
                        Participantes
                    </dt>
                    <dd>
                        <ul className="grid gap-1 font-medium">
                            {receipt.children.map((name, position) => (
                                <li key={position}>
                                    {name}
                                    <strong className="block text-sm">
                                        {statusLabel(
                                            receipt.participants[position],
                                        )}
                                    </strong>
                                    {receipt.days?.[position] && (
                                        <span className="block text-sm font-normal text-muted-foreground">
                                            {receipt.days[position]}{' '}
                                            {
                                                receipt.participants[position]
                                                    .hours
                                            }
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </dd>
                </div>
            </dl>
            {verified &&
                receipt.participants.map((item, i) => (
                    <FamilyControls
                        key={item.id}
                        item={item}
                        name={receipt.children[i]}
                    />
                ))}
            <div className="grid gap-3 sm:flex sm:flex-wrap print:hidden">
                <Button
                    className="h-auto min-h-11 whitespace-normal sm:min-h-9"
                    variant="outline"
                    type="button"
                    onClick={() => window.print()}
                >
                    <Printer className="size-4" aria-hidden="true" />
                    Imprimir o guardar como PDF
                </Button>
                <Button className="h-11 sm:h-9" variant="outline" asChild>
                    <Link href={index()} onClick={onBack}>
                        Volver al inicio
                    </Link>
                </Button>
                {copyStatus && (
                    <p
                        role="status"
                        className="w-full text-sm text-muted-foreground"
                    >
                        {copyStatus}
                    </p>
                )}
            </div>
        </div>
    );
}

export default function ColonyPublic({
    year,
    previousYear,
    open,
    dates,
    ageRange,
    locations,
    localities,
    emergencyRelationships,
    canRenew,
    canRegister,
    signedIn,
    procedureForm,
    miCatamarcaLogin,
    localLogin,
    verifiedTutor,
    previousParticipants,
    renewalDraft,
    savedNewDraft,
    savedRenewalDraft,
    savedRenewalParticipants,
    receipt: submittedReceipt,
    currentReceipts = [],
}: Props) {
    const [selected, setSelected] = useState<string | null>(null);
    const receipt =
        submittedReceipt ??
        currentReceipts.find(
            (item) => item.reference + item.location === selected,
        );
    const [mode, setMode] = useState<'new' | 'renew' | null>(null);
    const [renewalDnis, setRenewalDnis] = useState<RenewalDnis | null>(null);
    const renewalHeading = useRef<HTMLHeadingElement>(null);
    const renewalId = renewalDraft?.id;
    const returning = previousParticipants.filter(
        (participant) => !participant.registered,
    );
    const singleReturning = returning.length === 1 ? returning[0] : undefined;
    const newActionLabel = savedNewDraft
        ? 'Retomar inscripción'
        : returning.length > 0 || currentReceipts.length > 0
          ? 'Inscribir a otro participante'
          : 'Empezar inscripción';

    useEffect(() => {
        if (
            !open ||
            !canRegister ||
            renewalId ||
            currentReceipts.length > 0 ||
            window.location.hash !== '#formulario-inscripcion'
        ) {
            return;
        }

        const frame = window.requestAnimationFrame(() => setMode('new'));

        return () => window.cancelAnimationFrame(frame);
    }, [open, renewalId, canRegister, currentReceipts.length]);

    useEffect(() => {
        if (!renewalId) {
            return;
        }

        const frame = window.requestAnimationFrame(() => {
            renewalHeading.current?.focus({ preventScroll: true });
            renewalHeading.current?.scrollIntoView({ block: 'start' });
        });

        return () => window.cancelAnimationFrame(frame);
    }, [renewalId]);

    function startNewRegistration() {
        setRenewalDnis(null);
        setMode('new');
        requestAnimationFrame(() => {
            const target = document.getElementById('formulario-inscripcion');
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: 'start' });
        });
    }

    const registrationList = currentReceipts.length > 0 && (
        <section
            className="grid min-w-0 gap-3"
            aria-label="Mis preinscripciones"
        >
            <h3 className="font-bold">Mis preinscripciones · {year}</h3>
            {currentReceipts.map((item) => (
                <article
                    key={item.reference + item.location}
                    className="grid min-w-0 gap-2 rounded-2xl bg-white p-4 text-municipal-navy"
                >
                    <p className="flex items-center gap-2 text-sm font-semibold text-teal-800">
                        <CheckCircle2 size={18} aria-hidden="true" />
                        Estado de inscripción
                    </p>
                    <ul className="grid gap-2">
                        {item.children.map((name, i) => (
                            <li key={i} className="font-bold wrap-anywhere">
                                {name}
                                <span className="block text-sm">
                                    {statusLabel(item.participants[i])}
                                </span>
                                {item.days?.[i] && (
                                    <span className="block text-sm font-normal">
                                        {item.days[i]}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                    <p className="text-sm">{item.location}</p>
                    <button
                        type="button"
                        className="flex min-h-11 items-center justify-between gap-2 rounded-lg bg-blue-50 px-3 text-left text-sm font-bold hover:bg-blue-100"
                        onClick={() =>
                            setSelected(item.reference + item.location)
                        }
                    >
                        Ver ficha y comprobante N.º {item.reference}
                        <ArrowRight size={18} aria-hidden="true" />
                    </button>
                </article>
            ))}
        </section>
    );

    const openLabel = open
        ? 'Inscripción abierta'
        : dates.registration_opens
          ? 'Inscripción cerrada'
          : 'Fechas por confirmar';
    let registrationDates = `Las fechas de inscripción para la temporada ${year} se publicarán acá.`;

    if (dates.registration_opens) {
        const opening = formatDate(dates.registration_opens);
        registrationDates = dates.registration_closes
            ? `Inscripción del ${opening} al ${formatDate(dates.registration_closes)}.`
            : `Inscripción desde el ${opening}.`;
    }

    return (
        <div className="min-h-screen bg-[#f5f8fb] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
            <Head title={`Colonias de Verano ${year}`} />
            <div className="print:hidden">
                <CitizenHeader />
                <Notices />
            </div>
            <main>
                {!receipt && (
                    <div className="mx-auto max-w-6xl px-5 pt-7 sm:px-8 sm:pt-10 print:hidden">
                        <section className="relative isolate grid overflow-hidden rounded-3xl bg-pine text-white lg:grid-cols-[1.5fr_1fr]">
                            <img
                                src="/assets/colonias/portada.jpg"
                                alt=""
                                fetchPriority="high"
                                className="absolute inset-0 -z-20 size-full object-cover object-center"
                            />
                            <div
                                className="absolute inset-0 -z-10 bg-linear-to-r from-[#092e30]/95 via-[#092e30]/90 to-[#092e30]/65"
                                aria-hidden="true"
                            />
                            <div className="px-6 pt-10 sm:px-10 lg:py-13">
                                <p className="flex items-center gap-2 text-sm font-bold text-gold">
                                    <Sun size={21} aria-hidden="true" />{' '}
                                    Temporada {year}
                                </p>
                                <h1 className="mt-4 max-w-xl text-4xl leading-[.98] font-extrabold tracking-tight sm:text-6xl">
                                    Colonias
                                    <br />
                                    de Verano
                                </h1>
                                <p className="mt-6 max-w-md text-lg leading-relaxed text-white/85">
                                    Juegos, deportes y actividades acuáticas en
                                    las sedes municipales para chicos y chicas
                                    de Fray Mamerto Esquiú.
                                </p>
                            </div>
                            <TutorAccessPanel
                                procedure="colonias"
                                returnUrl={index.url()}
                                signedIn={signedIn}
                                miCatamarcaLogin={miCatamarcaLogin}
                                description={
                                    !canRegister &&
                                    !signedIn &&
                                    miCatamarcaLogin
                                        ? open
                                            ? 'Ingresá con Mi Catamarca para consultar tus preinscripciones o inscribir a un participante.'
                                            : 'Ingresá con Mi Catamarca para consultar tus preinscripciones.'
                                        : undefined
                                }
                                instructions={
                                    open &&
                                    !canRegister &&
                                    !signedIn &&
                                    miCatamarcaLogin ? (
                                        <details className="mt-3 text-sm text-white/85">
                                            <summary className="cursor-pointer font-semibold">
                                                Qué pasa después de ingresar
                                            </summary>
                                            <ol className="mt-2 grid list-decimal gap-1 pl-5">
                                                <li>
                                                    Reinscribí a un participante
                                                    del año pasado o empezá una
                                                    inscripción nueva.
                                                </li>
                                                <li>
                                                    Completá los datos y revisá
                                                    las autorizaciones.
                                                </li>
                                                <li>
                                                    Enviá la preinscripción y
                                                    guardá el número de
                                                    comprobante.
                                                </li>
                                            </ol>
                                        </details>
                                    ) : undefined
                                }
                                localLogin={
                                    localLogin ? loginLocally.form() : undefined
                                }
                            >
                                {!open && canRegister ? (
                                    <div className="grid gap-3">
                                        {registrationList}

                                        <p className="text-sm text-white/85">
                                            {openLabel}
                                        </p>
                                        <a
                                            href="#fechas-inscripcion"
                                            className={tutorActionClassName}
                                        >
                                            Consultar fechas
                                            <ArrowRight
                                                size={19}
                                                aria-hidden="true"
                                            />
                                        </a>
                                    </div>
                                ) : canRegister ? (
                                    <div className="grid gap-3">
                                        {registrationList}
                                        {!renewalDraft && singleReturning && (
                                            <Form
                                                {...verifyRenewal.form()}
                                                options={{
                                                    preserveScroll: true,
                                                }}
                                            >
                                                {({ processing }) => (
                                                    <>
                                                        <input
                                                            type="hidden"
                                                            name="registration"
                                                            value={
                                                                singleReturning.id
                                                            }
                                                        />
                                                        <button
                                                            type="submit"
                                                            disabled={
                                                                processing
                                                            }
                                                            className={
                                                                tutorActionClassName
                                                            }
                                                        >
                                                            {savedRenewalParticipants.includes(
                                                                singleReturning.id,
                                                            )
                                                                ? 'Retomar reinscripción de'
                                                                : 'Reinscribir a'}{' '}
                                                            {
                                                                singleReturning.name
                                                            }
                                                            <ArrowRight
                                                                size={19}
                                                                aria-hidden="true"
                                                            />
                                                        </button>
                                                    </>
                                                )}
                                            </Form>
                                        )}
                                        {!renewalDraft &&
                                            returning.length > 1 && (
                                                <a
                                                    href="#inscripcion"
                                                    className={
                                                        tutorActionClassName
                                                    }
                                                >
                                                    Elegir participante para
                                                    reinscribir
                                                    <ArrowRight
                                                        size={19}
                                                        aria-hidden="true"
                                                    />
                                                </a>
                                            )}
                                        <a
                                            href={
                                                renewalDraft
                                                    ? '#inscripcion'
                                                    : '#formulario-inscripcion'
                                            }
                                            className={
                                                renewalDraft ||
                                                returning.length === 0
                                                    ? tutorActionClassName
                                                    : 'inline-flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-sm font-bold text-white underline underline-offset-4 hover:text-gold'
                                            }
                                            onClick={
                                                renewalDraft
                                                    ? undefined
                                                    : startNewRegistration
                                            }
                                        >
                                            {renewalDraft
                                                ? 'Continuar reinscripción'
                                                : newActionLabel}
                                            <ArrowRight
                                                size={19}
                                                aria-hidden="true"
                                            />
                                        </a>
                                    </div>
                                ) : null}
                            </TutorAccessPanel>
                        </section>
                    </div>
                )}

                <section className="mx-auto grid max-w-6xl scroll-mt-4 gap-6 px-5 py-8 sm:px-8 sm:py-12 print:block print:p-0">
                    {receipt ? (
                        <ReceiptPanel
                            receipt={receipt}
                            verified={!!verifiedTutor}
                            year={year}
                            onBack={() => {
                                setSelected(null);
                                setMode(null);
                            }}
                        />
                    ) : (
                        <>
                            {verifiedTutor && (
                                <h2 className="text-xl font-bold">
                                    Hola, {verifiedTutor.guardianName}
                                </h2>
                            )}
                            <div
                                id="fechas-inscripcion"
                                tabIndex={-1}
                                className="grid scroll-mt-4 gap-4 outline-none md:grid-cols-[.95fr_1.05fr]"
                            >
                                <div className="rounded-xl border border-[#e2ded3] bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex gap-3">
                                        <CalendarDays className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300" />
                                        <div>
                                            <h2 className="text-lg font-bold">
                                                {openLabel}
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                                {registrationDates}
                                            </p>
                                            {!open && !canRegister && (
                                                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                                                    Para inscribirte o
                                                    reinscribirte, vas a
                                                    necesitar tu cuenta de Mi
                                                    Catamarca.
                                                </p>
                                            )}
                                            {dates.starts_on &&
                                                dates.ends_on && (
                                                    <p className="mt-1 text-sm">
                                                        Colonia del{' '}
                                                        {formatDate(
                                                            dates.starts_on,
                                                        )}{' '}
                                                        al{' '}
                                                        {formatDate(
                                                            dates.ends_on,
                                                        )}
                                                        .
                                                    </p>
                                                )}
                                        </div>
                                    </div>
                                </div>
                                <div className="rounded-xl border border-[#e2ded3] bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex gap-3">
                                        <UsersRound className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300" />
                                        <div>
                                            <h2 className="text-lg font-bold">
                                                Quiénes pueden participar
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                                De {ageRange[0]} a {ageRange[1]}{' '}
                                                años cumplidos al inicio. Cada
                                                responsable puede inscribir
                                                hasta tres participantes. La
                                                sede y los días se asignan según
                                                la localidad de cada
                                                participante.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {open && renewalDraft && (
                                <section
                                    id="inscripcion"
                                    tabIndex={-1}
                                    className="grid scroll-mt-4 gap-5 rounded-xl border bg-card p-5 text-card-foreground outline-none sm:p-7"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2
                                                ref={renewalHeading}
                                                tabIndex={-1}
                                                className="scroll-mt-4 text-xl font-bold outline-none"
                                            >
                                                Revisá tu ficha de reinscripción
                                            </h2>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                Actualizá los datos si hace
                                                falta.
                                            </p>
                                        </div>
                                        <Button
                                            variant="outline"
                                            type="button"
                                            onClick={() =>
                                                router.post(clearRenewal.url())
                                            }
                                        >
                                            Cerrar ficha
                                        </Button>
                                    </div>
                                    <RegistrationForm
                                        procedureForm={procedureForm}
                                        key={renewalDraft.child.childDni}
                                        renewalRegistration={
                                            verifiedTutor
                                                ? renewalDraft.id
                                                : undefined
                                        }
                                        draftParticipant={
                                            verifiedTutor
                                                ? renewalDraft.id
                                                : undefined
                                        }
                                        savedDraft={savedRenewalDraft}
                                        locations={locations}
                                        localities={localities}
                                        emergencyRelationships={
                                            emergencyRelationships
                                        }
                                        family={{
                                            ...renewalDraft.family,
                                            ...verifiedTutor,
                                        }}
                                        verifiedGuardian={
                                            verifiedTutor !== null
                                        }
                                        childrenProfiles={[renewalDraft.child]}
                                        startsOn={dates.starts_on}
                                        ageRange={ageRange}
                                    />
                                </section>
                            )}
                            {open && canRegister && !renewalDraft && (
                                <div
                                    id="inscripcion"
                                    tabIndex={-1}
                                    className="scroll-mt-4 rounded-xl border bg-card p-5 text-card-foreground outline-none sm:p-7"
                                >
                                    {verifiedTutor &&
                                        (currentReceipts.length === 0 ||
                                            returning.length > 0) && (
                                            <div className="mb-5 grid gap-3">
                                                <h2 className="text-xl font-bold">
                                                    Participantes de{' '}
                                                    {previousYear}
                                                </h2>
                                                {previousParticipants.length ===
                                                0 ? (
                                                    <p className="text-sm text-muted-foreground">
                                                        Esta cuenta no tiene
                                                        fichas del año anterior.
                                                        Si esperabas encontrar
                                                        una, consultá con la
                                                        Municipalidad para
                                                        verificar la cuenta
                                                        vinculada.
                                                    </p>
                                                ) : (
                                                    <ul className="grid gap-2">
                                                        {previousParticipants.map(
                                                            (participant) => (
                                                                <li
                                                                    key={
                                                                        participant.id
                                                                    }
                                                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                                                                >
                                                                    <span className="font-medium">
                                                                        {
                                                                            participant.name
                                                                        }
                                                                    </span>
                                                                    {participant.registered ? (
                                                                        <span className="text-sm text-muted-foreground">
                                                                            Ya
                                                                            inscripto
                                                                            en{' '}
                                                                            {
                                                                                year
                                                                            }
                                                                        </span>
                                                                    ) : (
                                                                        <Form
                                                                            {...verifyRenewal.form()}
                                                                            options={{
                                                                                preserveScroll: true,
                                                                            }}
                                                                        >
                                                                            {({
                                                                                processing,
                                                                            }) => (
                                                                                <>
                                                                                    <input
                                                                                        type="hidden"
                                                                                        name="registration"
                                                                                        value={
                                                                                            participant.id
                                                                                        }
                                                                                    />
                                                                                    <Button
                                                                                        type="submit"
                                                                                        variant="outline"
                                                                                        disabled={
                                                                                            processing
                                                                                        }
                                                                                    >
                                                                                        {savedRenewalParticipants.includes(
                                                                                            participant.id,
                                                                                        )
                                                                                            ? 'Retomar reinscripción de'
                                                                                            : 'Reinscribir a'}{' '}
                                                                                        {
                                                                                            participant.name
                                                                                        }
                                                                                    </Button>
                                                                                </>
                                                                            )}
                                                                        </Form>
                                                                    )}
                                                                </li>
                                                            ),
                                                        )}
                                                    </ul>
                                                )}
                                            </div>
                                        )}
                                    <div className="mb-5 grid gap-2 sm:flex sm:flex-wrap sm:gap-3">
                                        <Button
                                            className="h-11 sm:h-9"
                                            type="button"
                                            variant={
                                                mode === 'new' || !canRenew
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            onClick={startNewRegistration}
                                        >
                                            {savedNewDraft
                                                ? 'Retomar inscripción'
                                                : 'Nueva inscripción'}
                                        </Button>
                                        {canRenew && !verifiedTutor && (
                                            <Button
                                                className="h-11 sm:h-9"
                                                type="button"
                                                variant={
                                                    mode === 'renew'
                                                        ? 'default'
                                                        : 'outline'
                                                }
                                                onClick={() => setMode('renew')}
                                            >
                                                Ya participé en {previousYear}
                                            </Button>
                                        )}
                                    </div>
                                    <div
                                        id="formulario-inscripcion"
                                        tabIndex={-1}
                                        className="scroll-mt-4 outline-none"
                                    >
                                        {mode === 'renew' && !renewalDnis && (
                                            <RenewalStart
                                                onContinue={setRenewalDnis}
                                            />
                                        )}
                                        {(mode === 'new' ||
                                            (mode === 'renew' &&
                                                renewalDnis)) && (
                                            <RegistrationForm
                                                procedureForm={procedureForm}
                                                key={mode}
                                                draftParticipant={
                                                    verifiedTutor &&
                                                    mode === 'new'
                                                        ? 0
                                                        : undefined
                                                }
                                                savedDraft={
                                                    mode === 'new'
                                                        ? savedNewDraft
                                                        : null
                                                }
                                                locations={locations}
                                                localities={localities}
                                                emergencyRelationships={
                                                    emergencyRelationships
                                                }
                                                family={
                                                    verifiedTutor ??
                                                    (renewalDnis?.guardianDni
                                                        ? {
                                                              guardianDni:
                                                                  renewalDnis.guardianDni,
                                                          }
                                                        : undefined)
                                                }
                                                verifiedGuardian={
                                                    verifiedTutor !== null
                                                }
                                                childrenProfiles={
                                                    renewalDnis?.participantDni
                                                        ? [
                                                              {
                                                                  childDni:
                                                                      renewalDnis.participantDni,
                                                              },
                                                          ]
                                                        : undefined
                                                }
                                                startsOn={dates.starts_on}
                                                ageRange={ageRange}
                                            />
                                        )}
                                    </div>
                                </div>
                            )}
                            <div className="grid gap-4">
                                <h2 className="text-2xl font-bold tracking-tight">
                                    Sedes y días por localidad
                                </h2>
                                {Object.entries(locations).map(
                                    ([code, location]) => (
                                        <article
                                            key={code}
                                            className="overflow-hidden rounded-xl border border-[#e2ded3] bg-white dark:border-slate-800 dark:bg-slate-900"
                                        >
                                            <img
                                                src={`/assets/colonias/${code.toLowerCase()}.jpg`}
                                                alt=""
                                                loading="lazy"
                                                className="aspect-[3/1] w-full object-cover"
                                            />
                                            <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                                                <h3 className="flex items-center gap-2 font-bold">
                                                    <MapPin className="size-4 text-teal-700 dark:text-teal-300" />{' '}
                                                    {location.name}
                                                </h3>
                                                <span>{location.hours}</span>
                                            </div>
                                            <dl className="grid gap-2 px-4 pb-4 text-sm">
                                                {Object.entries(
                                                    location.schedules,
                                                ).map(([name, days]) => (
                                                    <div
                                                        key={name}
                                                        className="flex flex-wrap justify-between gap-x-2 border-t pt-2"
                                                    >
                                                        <dt className="font-semibold">
                                                            {name}
                                                        </dt>
                                                        <dd>
                                                            {days}{' '}
                                                            {open &&
                                                                location.availability && (
                                                                    <span className="block text-xs">
                                                                        {location
                                                                            .availability[
                                                                            name
                                                                        ]
                                                                            ? location
                                                                                  .availability[
                                                                                  name
                                                                              ] +
                                                                              ' lugares disponibles'
                                                                            : 'Lista de espera'}
                                                                    </span>
                                                                )}
                                                        </dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        </article>
                                    ),
                                )}
                            </div>
                        </>
                    )}
                </section>
            </main>
            <div className="print:hidden">
                <Link
                    className="mx-auto block max-w-6xl px-5 py-3 text-sm underline"
                    href={adminIndex()}
                >
                    Acceso municipal
                </Link>
                <SiteFooter />
            </div>
        </div>
    );
}
