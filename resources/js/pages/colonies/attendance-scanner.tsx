import { Link } from '@inertiajs/react';
import { useState } from 'react';
import AttendanceStation from '@/components/attendance/station';
import { roster as rosterRoute } from '@/routes/admin/colonies';
import { lookup, search, store } from '@/routes/admin/colonies/scanner';
import { index as workshopAttendance } from '@/routes/admin/workshops/scanner';

export default function ColonyAttendanceScanner({
    date,
    locations,
    roster,
    workshops,
}: {
    date: string;
    locations: Record<string, string>;
    roster: boolean;
    workshops: boolean;
}) {
    const [venue, setVenue] = useState(
        Object.keys(locations).length === 1 ? Object.keys(locations)[0] : '',
    );

    return (
        <AttendanceStation
            key={venue}
            title="Colonias de Verano"
            date={date}
            lookupUrl={lookup.url()}
            searchUrl={search.url()}
            storeUrl={store.url()}
            venue={venue || undefined}
            context={(locked) => (
                <label className="grid gap-2 text-lg font-semibold">
                    Sede del puesto
                    <select
                        className="min-h-14 w-full rounded-lg border bg-background px-3 text-lg"
                        disabled={locked}
                        value={venue}
                        onChange={(event) => setVenue(event.target.value)}
                    >
                        {Object.keys(locations).length > 1 && (
                            <option value="">Ambas sedes</option>
                        )}
                        {Object.entries(locations).map(([code, name]) => (
                            <option key={code} value={code}>
                                {name}
                            </option>
                        ))}
                    </select>
                </label>
            )}
            navigation={
                (roster || workshops) && (
                    <>
                        {roster && (
                            <Link
                                className="py-2 underline"
                                href={rosterRoute()}
                            >
                                Ver fichas de Colonias
                            </Link>
                        )}
                        {workshops && (
                            <Link
                                className="py-2 underline"
                                href={workshopAttendance()}
                            >
                                Asistencia de Talleres
                            </Link>
                        )}
                    </>
                )
            }
        />
    );
}
