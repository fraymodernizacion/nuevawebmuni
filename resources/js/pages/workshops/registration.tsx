import { Form } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    UserRound,
    HeartPulse,
    Palette,
    ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { ProcedureFields } from '@/components/procedure-fields';
import type { ProcedureForm } from '@/components/procedure-fields';
import {
    RegistrationSteps,
    ImageUseNotice,
} from '@/components/registration-steps';
import { WorkshopCover } from '@/components/workshops/cover';
import { review, enroll, reuse } from '@/routes/workshops';
import {
    acceptsAge,
    matchesWorkshop,
    availabilityOrder,
    unavailable,
} from './catalog';
import type { Workshop, Profile, Selection } from './types';
const steps = [
    { label: 'Participante', short: 'Datos', icon: UserRound },
    { label: 'Salud', short: 'Salud', icon: HeartPulse },
    { label: 'Talleres', short: 'Talleres', icon: Palette },
    { label: 'Confirmación', short: 'Envío', icon: ShieldCheck },
];
type Props = {
    preferred?: Workshop;
    identity: { name: string; dni: string };
    profiles: Profile[];
    form: ProcedureForm;
    today: string;
    close: () => void;
    workshops: Workshop[];
    selection: Selection | null;
};
export default function Registration({
    preferred,
    identity,
    profiles,
    form,
    today,
    close,
    workshops,
    selection,
}: Props) {
    const [participant, setParticipant] = useState(identity.dni);
    const [choices, setChoices] = useState<{
        dni: string;
        ids: number[];
    } | null>(null);
    const [choosing, setChoosing] = useState(false);
    const profile: Profile =
        profiles.find((p) => p.dni === participant) ??
        (participant === identity.dni ? identity : {});
    const minor = participant !== identity.dni;
    const [editing, setEditing] = useState(false);
    const [health, setHealth] = useState(false);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const saved = profile.saved;
    function moveToHealth(value: boolean) {
        setHealth(value);
        window.scrollTo(0, 0);
    }
    function chooseWorkshops() {
        setChoosing(true);
        setEditing(false);
        moveToHealth(false);
        setAnswers({});
    }

    if (choosing && selection) {
        return (
            <WorkshopPicker
                preferred={preferred}
                selection={selection}
                workshops={workshops}
                initialChoices={
                    choices?.dni === selection.dni ? choices.ids : undefined
                }
                back={(step, ids) => {
                    setChoices({ dni: selection.dni, ids });
                    setHealth(step === 1);
                    setEditing(step === 1);
                    const values =
                        profiles.find((p) => p.dni === selection.dni)?.saved
                            ?.answers ?? {};
                    setAnswers(
                        Object.fromEntries(
                            Object.entries(values).map(([k, v]) => [
                                k,
                                v ?? '',
                            ]),
                        ),
                    );
                    setParticipant(selection.dni);
                    setChoosing(false);
                    window.scrollTo(0, 0);
                }}
                close={close}
            />
        );
    }

    return (
        <section className="panel grid min-w-0 grid-cols-1 gap-5 wrap-anywhere">
            <button className="button-outline w-fit" onClick={close}>
                <ArrowLeft size={16} /> Volver al catálogo
            </button>
            <RegistrationSteps
                steps={steps}
                step={health ? 1 : 0}
                goTo={() => moveToHealth(false)}
            />
            <p
                className="text-xs font-semibold text-muted-foreground"
                aria-live="polite"
            >
                {health
                    ? 'Paso 2 de 4 · Salud'
                    : saved && !editing
                      ? 'Ficha única de Talleres'
                      : 'Paso 1 de 4 · Participante'}
            </p>
            <div className={health ? 'hidden' : 'grid gap-4'}>
                <h2 className="text-2xl font-extrabold">
                    ¿A quién vas a inscribir?
                </h2>
                {preferred && (
                    <p className="rounded-xl bg-paper p-3 text-sm wrap-anywhere">
                        Taller elegido · <strong>{preferred.name}</strong>
                        <br />
                        Vamos a verificar la edad y el cupo antes de confirmar.
                    </p>
                )}
                <div className="flex flex-wrap gap-2">
                    {[
                        { dni: identity.dni, name: 'Para mí' },
                        ...profiles.filter((p) => p.dni !== identity.dni),
                        { dni: 'new', name: 'Agregar menor a cargo' },
                    ].map((p) => (
                        <button
                            key={p.dni ?? 'new'}
                            aria-pressed={participant === p.dni}
                            className={
                                participant === p.dni
                                    ? 'button'
                                    : 'button-outline'
                            }
                            onClick={() => {
                                setParticipant(p.dni ?? 'new');
                                setAnswers({});
                                setEditing(false);
                            }}
                        >
                            {participant === p.dni && <Check size={16} />}
                            {p.name}
                        </button>
                    ))}
                </div>
            </div>
            {saved && !editing ? (
                <Form
                    key={'saved-' + saved.id}
                    {...reuse.form(saved.id)}
                    onSuccess={chooseWorkshops}
                    className="grid gap-4 rounded-2xl bg-paper p-4 sm:p-6"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="flex items-center gap-2 text-sm font-bold text-leaf">
                                <Check size={18} />
                                Ficha lista para usar
                            </div>
                            <h3 className="text-xl font-bold">
                                {profile.name}
                            </h3>
                            <p>
                                Vamos a usar los datos personales y de salud
                                guardados. Si algo cambió, actualizá la ficha
                                antes de inscribirte.
                            </p>
                            {errors.profile && (
                                <p role="alert" className="text-red-800">
                                    {errors.profile}
                                </p>
                            )}
                            <div className="grid gap-2 sm:grid-cols-2">
                                <button
                                    className="button"
                                    disabled={processing}
                                >
                                    {processing
                                        ? 'Abriendo…'
                                        : 'Elegir talleres'}
                                </button>
                                <button
                                    type="button"
                                    className="button-outline"
                                    disabled={processing}
                                    onClick={() => {
                                        setEditing(true);
                                        setAnswers(
                                            Object.fromEntries(
                                                Object.entries(
                                                    saved.answers,
                                                ).map(([k, v]) => [k, v ?? '']),
                                            ),
                                        );
                                    }}
                                >
                                    Ver o actualizar ficha
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            ) : (
                <Form
                    key={participant}
                    {...review.form()}
                    className="grid gap-5"
                    onBefore={() => health}
                    onError={(errors) => {
                        const key = Object.keys(errors)[0];
                        const name = key.replace(
                            /^answers\.(.+)$/,
                            'answers[$1]',
                        );
                        const field = document.getElementsByName(name)[0];

                        if (field?.closest('[data-personal]')) {
                            setHealth(false);
                        }

                        requestAnimationFrame(() => {
                            field?.focus();
                            field?.scrollIntoView({ block: 'center' });
                        });
                    }}
                    onSuccess={chooseWorkshops}
                >
                    {({ processing, errors }) => (
                        <>
                            <div
                                data-personal
                                className={health ? 'hidden' : 'grid gap-4'}
                            >
                                <p>
                                    {profile.birth
                                        ? 'Recuperamos los datos registrados. Completá lo que falte o corregí lo que cambió.'
                                        : 'Completá la ficha una vez y podrás usarla en otros talleres.'}
                                </p>
                                {minor && (
                                    <p>
                                        Responsable · {identity.name} · DNI{' '}
                                        {identity.dni}
                                    </p>
                                )}
                                <div className="grid gap-5">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <label>
                                            Nombre y apellido del participante
                                            <input
                                                className="field"
                                                name="name"
                                                required
                                                defaultValue={
                                                    profile.name ?? ''
                                                }
                                            />
                                        </label>
                                        <label>
                                            DNI del participante
                                            <input
                                                className="field"
                                                inputMode="numeric"
                                                name="dni"
                                                pattern="[1-9][0-9]{6,7}"
                                                title="Ingresá 7 u 8 números sin puntos ni espacios"
                                                maxLength={8}
                                                required
                                                readOnly={!!profile.dni}
                                                defaultValue={profile.dni ?? ''}
                                            />
                                        </label>
                                        <label>
                                            Fecha de nacimiento
                                            <input
                                                className="field"
                                                type="date"
                                                max={today}
                                                name="birth"
                                                readOnly={Boolean(
                                                    profile.birth,
                                                )}
                                                defaultValue={
                                                    profile.birth ?? ''
                                                }
                                                required
                                            />
                                        </label>
                                        {minor && (
                                            <label>
                                                Tu vínculo con el menor
                                                <input
                                                    className="field"
                                                    name="relationship"
                                                    defaultValue={
                                                        profile.relationship ??
                                                        ''
                                                    }
                                                    required
                                                />
                                            </label>
                                        )}
                                        <label>
                                            Domicilio y localidad
                                            <input
                                                className="field"
                                                name="address"
                                                defaultValue={
                                                    profile.address ?? ''
                                                }
                                                required
                                            />
                                        </label>
                                        <label>
                                            Teléfono de contacto
                                            <input
                                                className="field"
                                                type="tel"
                                                name="phone"
                                                defaultValue={
                                                    profile.phone ?? ''
                                                }
                                                required
                                            />
                                        </label>
                                        <label>
                                            Correo electrónico (opcional)
                                            <input
                                                className="field"
                                                name="email"
                                                defaultValue={
                                                    profile.email ?? ''
                                                }
                                                type="email"
                                            />
                                        </label>
                                    </div>
                                    <h3 className="text-lg font-bold">
                                        Contacto de emergencia
                                    </h3>
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <label>
                                            Nombre y apellido
                                            <input
                                                className="field"
                                                name="emergency"
                                                defaultValue={
                                                    profile.emergency ?? ''
                                                }
                                                required
                                            />
                                        </label>
                                        <label>
                                            Vínculo
                                            <input
                                                className="field"
                                                name="emergency_relationship"
                                                defaultValue={
                                                    profile.emergency_relationship ??
                                                    ''
                                                }
                                                required
                                            />
                                        </label>
                                        <label>
                                            Teléfono
                                            <input
                                                className="field"
                                                name="emergency_phone"
                                                defaultValue={
                                                    profile.emergency_phone ??
                                                    ''
                                                }
                                                type="tel"
                                                required
                                            />
                                        </label>
                                    </div>
                                    <p className="text-sm">
                                        Para corregir un DNI o una fecha de
                                        nacimiento ya registrada, comunicate con
                                        el municipio.
                                    </p>
                                </div>
                                <button
                                    className="button sm:justify-self-end"
                                    type="button"
                                    onClick={(event) => {
                                        if (
                                            event.currentTarget.form?.reportValidity()
                                        ) {
                                            moveToHealth(true);
                                        }
                                    }}
                                >
                                    Continuar a salud
                                </button>
                            </div>
                            <fieldset
                                disabled={!health}
                                className={
                                    health ? 'grid min-w-0 gap-4' : 'hidden'
                                }
                            >
                                <button
                                    type="button"
                                    className="button-outline w-fit"
                                    onClick={() => moveToHealth(false)}
                                >
                                    <ArrowLeft size={16} />
                                    Volver a datos personales
                                </button>
                                <h2 className="text-xl font-bold">
                                    Ficha médica
                                    {profile.name ? ' · ' + profile.name : ''}
                                </h2>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label>
                                        Grupo sanguíneo (opcional)
                                        <input
                                            className="field"
                                            name="blood_type"
                                            defaultValue={
                                                profile.blood_type ?? ''
                                            }
                                        />
                                    </label>
                                    <label>
                                        Obra social (opcional)
                                        <input
                                            className="field"
                                            name="insurance"
                                            defaultValue={
                                                profile.insurance ?? ''
                                            }
                                        />
                                    </label>
                                </div>
                                <label>
                                    Enfermedades crónicas, alergias, medicación
                                    o limitaciones físicas
                                    <textarea
                                        className="field"
                                        name="medical"
                                        defaultValue={profile.medical ?? ''}
                                        maxLength={2000}
                                        required
                                        placeholder="Si no hay antecedentes, escribí «Ninguno»."
                                    />
                                </label>
                                <ProcedureFields
                                    form={form}
                                    errors={errors}
                                    answers={answers}
                                    onChange={(key, value) =>
                                        setAnswers((prev) => ({
                                            ...prev,
                                            [key]: value,
                                        }))
                                    }
                                />
                                <label>
                                    <input
                                        type="checkbox"
                                        className="size-5 align-middle accent-leaf"
                                        required
                                        name="declaration"
                                        value="1"
                                    />{' '}
                                    Revisé los datos personales y de salud y
                                    confirmo que están actualizados.
                                </label>
                                <label className="flex items-start gap-3 rounded-xl bg-paper p-4">
                                    <input
                                        type="checkbox"
                                        className="mt-1 size-5 shrink-0 accent-leaf"
                                        name="reuse_profile"
                                        value="1"
                                        defaultChecked={!!saved}
                                    />
                                    <span>
                                        <strong className="block">
                                            Usar esta ficha en próximos talleres
                                        </strong>
                                        <span className="text-sm">
                                            Es opcional. Podrás pasar directo a
                                            elegir talleres con los datos de
                                            esta ficha. Para dejar de usarla,
                                            desmarcá esta casilla y guardá la
                                            ficha.
                                        </span>
                                    </span>
                                </label>
                            </fieldset>
                            {Object.keys(errors).length > 0 && (
                                <div role="alert" className="text-red-800">
                                    {Object.entries(errors).map(
                                        ([field, error]) => (
                                            <p key={field}>{error}</p>
                                        ),
                                    )}
                                </div>
                            )}
                            {health && (
                                <button
                                    className="button"
                                    disabled={processing}
                                >
                                    {processing
                                        ? 'Guardando…'
                                        : 'Guardar ficha y elegir talleres'}
                                </button>
                            )}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}
function WorkshopPicker({
    initialChoices,
    preferred,
    selection,
    workshops,
    back,
    close,
}: {
    preferred?: Workshop;
    selection: Selection;
    workshops: Workshop[];
    initialChoices?: number[];
    back: (step: number, ids: number[]) => void;
    close: () => void;
}) {
    const reason = !preferred
        ? null
        : !acceptsAge(preferred, selection.age)
          ? 'La edad del participante no corresponde a este taller'
          : unavailable(preferred, selection.registered);
    const [confirming, setConfirming] = useState(false);
    const [chosen, setChosen] = useState<number[]>(() =>
        initialChoices
            ? workshops
                  .filter(
                      (w) =>
                          initialChoices.includes(w.id) &&
                          acceptsAge(w, selection.age) &&
                          !unavailable(w, selection.registered),
                  )
                  .map((w) => w.id)
            : preferred && !reason
              ? [preferred.id]
              : [],
    );
    function reviewSelection(value: boolean) {
        setConfirming(value);
        window.scrollTo(0, 0);
    }
    const [search, setSearch] = useState('');
    const eligible = workshops
        .filter((w) => acceptsAge(w, selection.age))
        .sort(
            (a, b) =>
                Number(b.id === preferred?.id) -
                    Number(a.id === preferred?.id) ||
                Number(!!unavailable(a, selection.registered)) -
                    Number(!!unavailable(b, selection.registered)) ||
                availabilityOrder(a, b),
        );
    const visible = eligible.filter((w) => matchesWorkshop(w, search));

    return (
        <section className="panel grid min-w-0 grid-cols-1 gap-5 wrap-anywhere">
            <button
                className="button-outline w-fit"
                onClick={() =>
                    confirming ? reviewSelection(false) : back(0, chosen)
                }
            >
                <ArrowLeft size={16} />
                {confirming ? 'Volver a talleres' : 'Revisar ficha'}
            </button>
            <RegistrationSteps
                steps={steps}
                step={confirming ? 3 : 2}
                goTo={(i) =>
                    i === 2 ? reviewSelection(false) : back(i, chosen)
                }
            />
            <div className="grid gap-1" aria-live="polite">
                <p className="text-xs font-semibold text-muted-foreground">
                    Paso {confirming ? 4 : 3} de 4 · Ficha guardada
                </p>
                <h2 className="text-2xl font-bold">
                    {confirming
                        ? 'Revisá y confirmá'
                        : 'Elegí uno o más talleres'}
                </h2>
                <p className="text-sm">
                    {selection.name} · {selection.age} años
                </p>
                {!confirming && (
                    <p className="text-sm text-muted-foreground">
                        Solo ves talleres para su edad. Podés marcar varios.
                    </p>
                )}
            </div>
            {!confirming && (
                <>
                    {preferred && reason && (
                        <p
                            role="status"
                            className="rounded-xl bg-amber-50 p-4 wrap-anywhere"
                        >
                            <strong>{preferred.name}</strong> · {reason}. Podés
                            revisar la ficha o elegir otra actividad.
                        </p>
                    )}
                    <label>
                        Buscar por actividad, sede o día
                        <input
                            className="field"
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </label>
                    {!visible.length && (
                        <p className="panel">
                            {eligible.length
                                ? 'No hay coincidencias.'
                                : 'No hay talleres para esta edad.'}
                        </p>
                    )}
                </>
            )}
            <Form
                {...enroll.form()}
                onBefore={() => confirming && chosen.length > 0}
                className="grid gap-4"
                onSuccess={close}
            >
                {({ processing, errors }) => (
                    <>
                        <input
                            type="hidden"
                            name="token"
                            value={selection.token}
                        />
                        {chosen.map((id) => (
                            <input
                                key={id}
                                type="hidden"
                                name="workshops[]"
                                value={id}
                            />
                        ))}
                        {confirming ? (
                            <>
                                <input
                                    type="hidden"
                                    name="image_notice"
                                    value="workshops-v1"
                                />
                                <ul className="grid gap-3 rounded-xl border bg-muted/35 p-4 sm:grid-cols-2">
                                    {eligible
                                        .filter((w) => chosen.includes(w.id))
                                        .map((w) => (
                                            <li
                                                className="flex items-start gap-3"
                                                key={w.id}
                                            >
                                                <WorkshopCover
                                                    workshop={w}
                                                    compact
                                                />
                                                <div>
                                                    <strong>{w.name}</strong>
                                                    <p className="text-sm">
                                                        {w.venue}
                                                    </p>
                                                    <p className="text-sm">
                                                        {w.schedule}
                                                    </p>
                                                </div>
                                            </li>
                                        ))}
                                </ul>
                                <ImageUseNotice program="talleres" />
                            </>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {visible.map((w) => {
                                    const blocked = unavailable(
                                        w,
                                        selection.registered,
                                    );
                                    const checked = chosen.includes(w.id);

                                    return (
                                        <label
                                            key={w.id}
                                            className={
                                                'grid content-start gap-2 overflow-hidden rounded-2xl border px-5 pb-5 wrap-anywhere ' +
                                                (blocked
                                                    ? 'border-pine/10 bg-white/50'
                                                    : checked
                                                      ? 'cursor-pointer border-leaf bg-green-50 ring-1 ring-leaf'
                                                      : 'cursor-pointer border-pine/20 bg-white hover:border-leaf')
                                            }
                                        >
                                            <div className="-mx-5 mb-1">
                                                <WorkshopCover workshop={w} />
                                            </div>
                                            <span className="flex items-start justify-between gap-3 font-bold">
                                                {w.name}
                                                <input
                                                    className="size-5 shrink-0 accent-leaf"
                                                    type="checkbox"
                                                    disabled={!!blocked}
                                                    checked={checked}
                                                    onChange={() =>
                                                        setChosen(
                                                            checked
                                                                ? chosen.filter(
                                                                      (id) =>
                                                                          id !==
                                                                          w.id,
                                                                  )
                                                                : [
                                                                      ...chosen,
                                                                      w.id,
                                                                  ],
                                                        )
                                                    }
                                                />
                                            </span>
                                            <span className="text-sm">
                                                {w.venue} · {w.schedule}
                                            </span>
                                            <span className="text-sm font-semibold">
                                                {blocked ??
                                                    (w.capacity === null
                                                        ? 'Inscripción abierta'
                                                        : w.capacity -
                                                          w.registrations_count +
                                                          ' vacantes')}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                        <div className="sticky bottom-0 grid gap-2 rounded-xl border border-pine/15 bg-white p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] shadow-lg">
                            {Object.values(errors).map((error) => (
                                <p
                                    role="alert"
                                    className="text-red-800"
                                    key={error}
                                >
                                    {error}
                                </p>
                            ))}
                            {!confirming && chosen.length > 0 && (
                                <div
                                    className="flex max-h-24 flex-wrap gap-2 overflow-auto"
                                    aria-label="Talleres elegidos"
                                >
                                    {eligible
                                        .filter((w) => chosen.includes(w.id))
                                        .map((w) => (
                                            <button
                                                type="button"
                                                key={w.id}
                                                aria-label={'Quitar ' + w.name}
                                                className="flex min-h-11 items-center gap-2 rounded-lg bg-paper px-3 text-left text-sm font-semibold wrap-anywhere"
                                                onClick={() =>
                                                    setChosen(
                                                        chosen.filter(
                                                            (id) => id !== w.id,
                                                        ),
                                                    )
                                                }
                                            >
                                                {w.name}
                                                <span aria-hidden="true">
                                                    ×
                                                </span>
                                            </button>
                                        ))}
                                </div>
                            )}
                            <div className="flex flex-col gap-1 sm:flex-row-reverse sm:items-center sm:justify-between">
                                {confirming ? (
                                    <button
                                        key="confirm"
                                        type="submit"
                                        className="button"
                                        disabled={processing || !chosen.length}
                                    >
                                        {processing
                                            ? 'Inscribiendo…'
                                            : 'Confirmar inscripción (' +
                                              chosen.length +
                                              ')'}
                                    </button>
                                ) : (
                                    <button
                                        key="review"
                                        type="button"
                                        className="button"
                                        disabled={!chosen.length}
                                        onClick={() => reviewSelection(true)}
                                    >
                                        Revisar inscripción ({chosen.length})
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="min-h-11 text-sm font-semibold underline underline-offset-4"
                                    onClick={close}
                                >
                                    Salir sin inscribirme
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </Form>
        </section>
    );
}
