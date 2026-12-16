import { Check, Info } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type Step = { label: string; short: string; icon: LucideIcon };

export function RegistrationSteps({
    steps,
    step,
    goTo,
    processing = false,
    ariaLabel = 'Pasos de la inscripción',
}: {
    steps: readonly Step[];
    step: number;
    goTo: (index: number) => void;
    processing?: boolean;
    ariaLabel?: string;
}) {
    return (
        <div className="grid gap-4">
            <ol
                aria-label={ariaLabel}
                className="grid grid-cols-4 gap-1 sm:gap-3"
            >
                {steps.map(({ label, short, icon: Icon }, index) => {
                    const active = index === step;
                    const complete = index < step;
                    const Marker = complete ? Check : Icon;

                    return (
                        <li
                            key={label}
                            aria-current={active ? 'step' : undefined}
                            className="min-w-0"
                        >
                            <button
                                type="button"
                                disabled={!complete || processing}
                                aria-label={
                                    complete ? 'Volver a ' + label : label
                                }
                                onClick={() => goTo(index)}
                                className={
                                    'grid w-full min-w-0 justify-items-center gap-1.5 rounded-xl border px-0.5 py-2 text-center text-xs sm:gap-2 sm:p-3 sm:text-sm ' +
                                    (active
                                        ? 'border-teal-600 bg-teal-50 font-semibold text-teal-950 dark:bg-teal-950 dark:text-teal-100'
                                        : complete
                                          ? 'cursor-pointer border-transparent text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-950'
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
                                <span className="sm:hidden">{short}</span>
                                <span className="hidden sm:inline">
                                    {label}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
            <div aria-hidden="true" className="grid grid-cols-4 gap-1">
                {steps.map((item, i) => (
                    <span
                        key={item.label}
                        className={
                            'h-1.5 rounded-full ' +
                            (i <= step ? 'bg-teal-700' : 'bg-muted')
                        }
                    />
                ))}
            </div>
        </div>
    );
}

export function ImageUseNotice({
    program,
}: {
    program: 'colonias' | 'talleres';
}) {
    return (
        <aside
            aria-label="Uso de imagen"
            className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-800 dark:bg-teal-950"
        >
            <Info
                className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300"
                aria-hidden="true"
            />
            <div className="grid gap-1">
                <h3 className="text-sm font-semibold">Uso de imagen</h3>
                <p className="text-sm">
                    Al{' '}
                    {program === 'colonias'
                        ? 'enviar la preinscripción'
                        : 'confirmar la inscripción'}
                    , autorizás a la Municipalidad a utilizar fotos y videos de{' '}
                    {program === 'colonias'
                        ? 'la colonia'
                        : 'los talleres seleccionados'}{' '}
                    para difusión institucional y promoción de futuras
                    actividades, sin fines comerciales.
                </p>
            </div>
        </aside>
    );
}
