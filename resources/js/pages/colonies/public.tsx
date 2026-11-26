import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CalendarDays,
    CheckCircle2,
    MapPin,
    Sun,
    UsersRound,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import RegistrationForm, {
    Field,
} from '@/components/colonies/registration-form';
import type {
    ChildProfile,
    FamilyProfile,
    Locations,
} from '@/components/colonies/registration-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { index as adminIndex } from '@/routes/admin/colonies';
import { clearRenewal, index, verifyRenewal } from '@/routes/colonies';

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
    canRenew: boolean;
    renewalDraft: {
        family: FamilyProfile;
        child: ChildProfile;
        location: string;
    } | null;
    receipt: { reference: string; location: string; children: string[] } | null;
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
    receipt,
    year,
    onBack,
}: {
    receipt: NonNullable<Props['receipt']>;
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
        <div className="mx-auto grid w-full max-w-2xl min-w-0 gap-5 rounded-xl border bg-card p-6 sm:p-9 print:border-0">
            <CheckCircle2 className="size-9 text-teal-700" />
            <h1
                ref={title}
                tabIndex={-1}
                className="scroll-mt-6 text-3xl font-bold outline-none"
            >
                Preinscripción registrada
            </h1>
            <p>
                Colonias de Verano {year} · {receipt.location}
            </p>
            <p className="text-sm text-muted-foreground">
                El municipio se pondrá en contacto para confirmar la
                inscripción.
            </p>
            <p className="rounded-md border p-4">
                Número de comprobante
                <strong className="block text-xl tracking-wider select-all">
                    {receipt.reference}
                </strong>
            </p>
            <ul className="list-inside list-disc">
                {receipt.children.map((name, position) => (
                    <li key={position}>{name}</li>
                ))}
            </ul>
            <div className="grid gap-3 sm:flex sm:flex-wrap print:hidden">
                <Button
                    className="h-11 sm:h-9"
                    type="button"
                    onClick={copyReceipt}
                >
                    Copiar número
                </Button>
                <Button
                    className="h-auto min-h-11 whitespace-normal sm:min-h-9"
                    variant="outline"
                    type="button"
                    onClick={() => window.print()}
                >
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
    canRenew,
    renewalDraft,
    receipt,
}: Props) {
    const [mode, setMode] = useState<'new' | 'renew' | null>(null);
    const [renewalDnis, setRenewalDnis] = useState<RenewalDnis | null>(null);
    const openLabel = open
        ? 'Inscripción abierta'
        : dates.registration_opens
          ? 'Inscripción cerrada'
          : 'Fechas por confirmar';

    return (
        <div className="min-h-screen bg-[#f9f7f0] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
            <Head title={`Colonias de Verano ${year}`} />
            <header className="border-b border-[#dedbd1] bg-[#f9f7f0] dark:border-slate-800 dark:bg-slate-950 print:hidden">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
                    <Link
                        href={index()}
                        className="flex items-center gap-3 font-semibold"
                    >
                        <img
                            src="/assets/colonias/logo.png"
                            alt=""
                            className="size-11 rounded-md object-contain dark:bg-white"
                        />
                        <span className="leading-tight">
                            Municipalidad de
                            <br />
                            Fray Mamerto Esquiú
                        </span>
                    </Link>
                    <a
                        href="#inscripcion"
                        className="text-sm font-semibold text-teal-800 underline-offset-4 hover:underline dark:text-teal-300"
                    >
                        Inscripción
                    </a>
                </div>
            </header>
            <main>
                {!receipt && (
                    <section className="relative isolate overflow-hidden bg-[#0b3938] text-white print:hidden">
                        <img
                            src="/assets/colonias/portada.jpg"
                            alt=""
                            fetchPriority="high"
                            className="absolute inset-0 -z-20 size-full object-cover object-center"
                        />
                        <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#092e30] via-[#092e30]/85 to-[#092e30]/20" />
                        <div className="mx-auto grid min-h-[24rem] max-w-6xl content-center gap-5 px-5 py-12 sm:px-8 sm:py-16">
                            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#f5d76c] px-4 py-1.5 text-sm font-semibold text-[#183436]">
                                <Sun size={16} /> Temporada {year}
                            </span>
                            <h1 className="max-w-2xl text-5xl leading-[.94] font-bold tracking-tight sm:text-7xl">
                                Colonias
                                <br />
                                de Verano
                            </h1>
                            <p className="max-w-sm text-base text-white/90 sm:text-lg">
                                Juegos, deportes y actividades acuáticas para
                                chicos y chicas de Fray Mamerto Esquiú.
                            </p>
                            <a
                                href="#inscripcion"
                                className="mt-1 w-fit rounded-lg bg-white px-5 py-3 text-sm font-bold text-[#173c3c] hover:bg-teal-50"
                            >
                                {open
                                    ? 'Empezar inscripción'
                                    : 'Consultar inscripción'}
                            </a>
                        </div>
                    </section>
                )}

                <section
                    id={open && !receipt ? undefined : 'inscripcion'}
                    className="mx-auto grid max-w-6xl scroll-mt-4 gap-6 px-5 py-8 sm:px-8 sm:py-12 print:block print:p-0"
                >
                    {receipt ? (
                        <ReceiptPanel
                            receipt={receipt}
                            year={year}
                            onBack={() => setMode(null)}
                        />
                    ) : (
                        <>
                            <div className="grid gap-4 md:grid-cols-[.95fr_1.05fr]">
                                <div className="rounded-xl border border-[#e2ded3] bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex gap-3">
                                        <CalendarDays className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300" />
                                        <div>
                                            <h2 className="text-lg font-bold">
                                                {openLabel}
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                                {dates.registration_opens &&
                                                dates.registration_closes
                                                    ? `Inscripción del ${formatDate(dates.registration_opens)} al ${formatDate(dates.registration_closes)}.`
                                                    : `Las fechas de inscripción para la temporada ${year} se publicarán acá.`}
                                            </p>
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
                                                hasta tres participantes en la
                                                misma sede.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {open && renewalDraft && (
                                <section
                                    id="inscripcion"
                                    className="grid scroll-mt-4 gap-5 rounded-xl border bg-card p-5 text-card-foreground sm:p-7"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-xl font-bold">
                                                Revisá tu ficha de reinscripción
                                            </h2>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                Verificá los datos precargados y
                                                completá los campos que falten
                                                para la temporada {year}.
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
                                        key="verified"
                                        locations={locations}
                                        localities={localities}
                                        family={renewalDraft.family}
                                        childrenProfiles={[renewalDraft.child]}
                                        selectedLocation={
                                            locations[renewalDraft.location]
                                                ?.remaining
                                                ? renewalDraft.location
                                                : undefined
                                        }
                                        startsOn={dates.starts_on}
                                        ageRange={ageRange}
                                    />
                                </section>
                            )}
                            {open && !renewalDraft && (
                                <div
                                    id="inscripcion"
                                    className="scroll-mt-4 rounded-xl border bg-card p-5 text-card-foreground sm:p-7"
                                >
                                    <div className="mb-5 grid gap-2 sm:flex sm:flex-wrap sm:gap-3">
                                        <Button
                                            className="h-11 sm:h-9"
                                            type="button"
                                            variant={
                                                mode === 'new' || !canRenew
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            onClick={() => {
                                                setRenewalDnis(null);
                                                setMode('new');
                                            }}
                                        >
                                            Nueva inscripción
                                        </Button>
                                        {canRenew && (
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
                                    {mode === 'renew' && !renewalDnis && (
                                        <RenewalStart
                                            onContinue={setRenewalDnis}
                                        />
                                    )}
                                    {(mode === 'new' ||
                                        (mode === 'renew' && renewalDnis)) && (
                                        <RegistrationForm
                                            key={mode}
                                            locations={locations}
                                            localities={localities}
                                            family={
                                                renewalDnis?.guardianDni
                                                    ? {
                                                          guardianDni:
                                                              renewalDnis.guardianDni,
                                                      }
                                                    : undefined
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
                            )}
                            <div className="grid gap-4 sm:grid-cols-2">
                                <h2 className="text-2xl font-bold tracking-tight sm:col-span-2">
                                    Sedes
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
                                                {open && (
                                                    <span className="text-sm text-slate-600 dark:text-slate-300">
                                                        {location.remaining
                                                            ? `${location.remaining} cupos disponibles`
                                                            : 'Sin cupos'}
                                                    </span>
                                                )}
                                            </div>
                                        </article>
                                    ),
                                )}
                            </div>
                        </>
                    )}
                </section>
            </main>
            <footer className="border-t border-[#e2ded3] dark:border-slate-800 print:hidden">
                <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-5 text-sm text-slate-600 sm:px-8 dark:text-slate-300">
                    <span>Municipalidad de Fray Mamerto Esquiú</span>
                    <Link href={adminIndex()} className="hover:underline">
                        Acceso municipal
                    </Link>
                </div>
            </footer>
        </div>
    );
}
