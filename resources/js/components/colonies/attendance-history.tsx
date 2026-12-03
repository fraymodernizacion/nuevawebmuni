export type AttendanceVisit = {
    date: string;
    time: string | null;
    location: string;
};

const formattedDate = (date: string) => date.split('-').reverse().join('/');

export default function AttendanceHistory({
    visits,
    locations,
}: {
    visits: AttendanceVisit[];
    locations: Record<string, string>;
}) {
    if (visits.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                Sin asistencias registradas.
            </p>
        );
    }

    return (
        <div className="grid gap-3 text-sm">
            <dl className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg bg-muted/50 p-2.5">
                    <dt className="text-xs text-muted-foreground">
                        Total de días
                    </dt>
                    <dd className="font-semibold tabular-nums">
                        {visits.length}
                    </dd>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                    <dt className="text-xs text-muted-foreground">
                        Primera asistencia
                    </dt>
                    <dd className="font-semibold tabular-nums">
                        {formattedDate(visits[0].date)}
                    </dd>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                    <dt className="text-xs text-muted-foreground">
                        Última asistencia
                    </dt>
                    <dd className="font-semibold tabular-nums">
                        {formattedDate(visits[visits.length - 1].date)}
                    </dd>
                </div>
            </dl>
            <table className="w-full text-left">
                <thead>
                    <tr className="border-b">
                        <th scope="col" className="p-2 font-semibold">
                            Fecha
                        </th>
                        <th scope="col" className="p-2 font-semibold">
                            Hora
                        </th>
                        <th scope="col" className="p-2 font-semibold">
                            Sede
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {visits.map((visit) => (
                        <tr key={visit.date}>
                            <td className="p-2 tabular-nums">
                                <time dateTime={visit.date}>
                                    {formattedDate(visit.date)}
                                </time>
                            </td>
                            <td className="p-2 tabular-nums">
                                {visit.time ?? '—'}
                            </td>
                            <td className="p-2">
                                {locations[visit.location] ?? visit.location}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
