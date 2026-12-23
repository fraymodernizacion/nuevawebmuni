import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import AttendanceStation from '@/components/attendance/station';
import { index as colonyAttendance } from '@/routes/admin/colonies/scanner';
import { attendance, index as managementIndex } from '@/routes/admin/workshops';
import { index, lookup, search } from '@/routes/admin/workshops/scanner';

type Workshop = { id: number; name: string; venue: string; schedule: string };

export default function WorkshopAttendance({
    date,
    workshops,
    selected,
    management,
    colony,
}: {
    date: string;
    workshops: Workshop[];
    selected: number | null;
    management: boolean;
    colony: boolean;
}) {
    const current = workshops.find((workshop) => workshop.id === selected);
    const [switching, setSwitching] = useState<number | null>(null);

    return (
        <AttendanceStation
            key={selected}
            title="Talleres Municipales"
            date={date}
            lookupUrl={
                switching === null && current
                    ? lookup.url(current.id)
                    : undefined
            }
            searchUrl={current && search.url(current.id)}
            storeUrl={current && attendance.url(current.id)}
            context={(locked) =>
                workshops.length ? (
                    <div className="grid gap-2">
                        <label className="grid gap-2 text-lg font-semibold">
                            Taller
                            <select
                                className="min-h-14 w-full rounded-lg border bg-background px-3 text-lg"
                                disabled={locked || switching !== null}
                                value={switching ?? selected ?? ''}
                                onChange={(event) => {
                                    const workshop = Number(event.target.value);

                                    if (workshop) {
                                        router.get(
                                            index.url(workshop),
                                            {},
                                            {
                                                onStart: () =>
                                                    setSwitching(workshop),
                                                onFinish: () =>
                                                    setSwitching(null),
                                            },
                                        );
                                    }
                                }}
                            >
                                <option value="" disabled>
                                    Elegí el taller
                                </option>
                                {workshops.map((workshop) => (
                                    <option
                                        key={workshop.id}
                                        value={workshop.id}
                                    >
                                        {workshop.name} · {workshop.venue}
                                    </option>
                                ))}
                            </select>
                        </label>
                        {switching !== null ? (
                            <p
                                role="status"
                                className="text-lg text-muted-foreground"
                            >
                                Abriendo taller…
                            </p>
                        ) : (
                            current && (
                                <p className="text-lg text-muted-foreground">
                                    {current.venue} · {current.schedule}
                                </p>
                            )
                        )}
                    </div>
                ) : (
                    <p className="rounded-xl border bg-card p-4 text-lg">
                        Todavía no hay talleres con inscripciones activas.
                    </p>
                )
            }
            navigation={
                (colony || management) && (
                    <>
                        {colony && (
                            <Link
                                className="py-2 underline"
                                href={colonyAttendance()}
                            >
                                Asistencia de Colonias
                            </Link>
                        )}
                        {management && (
                            <Link
                                className="py-2 underline"
                                href={managementIndex(selected ?? undefined)}
                            >
                                Gestión de Talleres
                            </Link>
                        )}
                    </>
                )
            }
        />
    );
}
