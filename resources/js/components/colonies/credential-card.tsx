type CredentialCardProps = {
    year: number;
    venue: string;
    record: {
        name: string;
        dni: string;
        age: number;
        location: string;
        days: string | null;
        dayLabel?: string | null;
        blood_type: string;
        transport: boolean;
        special: boolean;
        guardian: string;
        phone: string;
        emergency: string;
        emergencyPhone: string;
        qr: string;
    };
};

export function ageGroup(age: number, campo: boolean) {
    if (age < 6 || age > 11) {
        return null;
    }

    if (campo) {
        return age <= 8
            ? { label: '6–8 años', color: 'bg-blue-100 text-blue-900' }
            : { label: '9–11 años', color: 'bg-violet-100 text-violet-900' };
    }

    if (age <= 7) {
        return { label: '6–7 años', color: 'bg-green-100 text-green-900' };
    }

    return age <= 9
        ? { label: '8–9 años', color: 'bg-orange-100 text-orange-900' }
        : { label: '10–11 años', color: 'bg-red-100 text-red-900' };
}

export default function CredentialCard({
    year,
    venue,
    record,
}: CredentialCardProps) {
    const campo = record.location === 'CAMPO';
    const group = ageGroup(record.age, campo);
    const jornada =
        record.days === 'MIE-VIE'
            ? { label: 'Miércoles y viernes', color: 'bg-blue-800' }
            : record.days === 'MAR-JUE'
              ? { label: 'Martes y jueves', color: 'bg-emerald-800' }
              : {
                    label: record.dayLabel ?? 'Sin jornada asignada',
                    color: 'bg-slate-700',
                };
    const color = campo ? 'bg-orange-800' : jornada.color;

    return (
        <article className="grid min-w-0 break-inside-avoid grid-rows-[auto_1fr_auto] overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-950 print:h-[60mm] print:w-[90mm] print:rounded-md print:[print-color-adjust:exact]">
            <header
                className={
                    'flex items-center justify-between gap-2 px-3 py-2 text-white print:px-2.5 print:py-1.5 ' +
                    color
                }
            >
                <div className="min-w-0">
                    <p className="text-[0.65rem] font-semibold">
                        Municipalidad de Fray Mamerto Esquiú
                    </p>
                    <p className="text-sm font-bold">
                        Colonias de Verano {year}
                    </p>
                </div>
                <img
                    src="/assets/optimized/fme-04.png"
                    alt=""
                    className="size-9 shrink-0 rounded-md bg-white object-contain p-1 print:size-8"
                />
            </header>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 px-3 py-2 print:px-2.5 print:py-1.5">
                <div className="grid min-w-0 gap-1.5">
                    <div>
                        <p className="text-xs font-bold print:text-[0.65rem]">
                            {venue}
                        </p>
                        {(!campo || record.days) && (
                            <p className="text-xs text-slate-700 print:text-[0.65rem]">
                                {jornada.label}
                            </p>
                        )}
                    </div>
                    <h2 className="text-base leading-tight font-bold wrap-anywhere print:text-xs">
                        {record.name}
                    </h2>
                    <p className="text-xs text-slate-700 tabular-nums print:text-[0.65rem]">
                        DNI {record.dni} · {record.age} años ·{' '}
                        {record.blood_type}
                    </p>
                    <div className="flex flex-wrap gap-1 text-[0.625rem] leading-tight font-semibold">
                        {group && (
                            <span
                                className={
                                    'rounded px-1.5 py-0.5 ' + group.color
                                }
                            >
                                Grupo {group.label}
                            </span>
                        )}
                        {record.transport && (
                            <span className="rounded bg-violet-100 px-1.5 py-0.5 text-violet-900">
                                Línea Fray
                            </span>
                        )}
                        {record.special && (
                            <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-900">
                                Atención especial
                            </span>
                        )}
                    </div>
                </div>
                <div className="grid place-items-center">
                    <img
                        src={record.qr}
                        alt="QR de asistencia"
                        className="size-[4.5rem] sm:size-20 print:size-[23mm]"
                    />
                    <p className="text-[0.625rem] font-semibold text-slate-700">
                        Asistencia
                    </p>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-tight print:px-2.5 print:py-1.5 print:text-[0.6rem]">
                <div className="min-w-0 wrap-anywhere">
                    <p className="font-bold">Responsable</p>
                    <p>{record.guardian}</p>
                    <p className="tabular-nums">{record.phone}</p>
                </div>
                <div className="min-w-0 wrap-anywhere">
                    <p className="font-bold">Emergencia</p>
                    <p>{record.emergency}</p>
                    <p className="tabular-nums">{record.emergencyPhone}</p>
                </div>
            </div>
        </article>
    );
}
