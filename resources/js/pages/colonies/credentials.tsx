import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { index } from '@/routes/admin/colonies';

type Credential = {
    id: number;
    name: string;
    dni: string;
    age: number;
    location: string;
    blood_type: string;
    transport: boolean;
    special: boolean;
    guardian: string;
    phone: string;
    emergency: string;
    emergencyPhone: string;
    qr: string;
};

export default function Credentials({
    year,
    locations,
    records,
}: {
    year: number;
    locations: Record<string, string>;
    records: Credential[];
}) {
    return (
        <main className="mx-auto max-w-4xl p-5 print:max-w-none print:p-0">
            <Head title={`Credenciales de Colonias ${year}`} />
            <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
                <h1 className="mr-auto text-xl font-bold">
                    Credenciales de Colonias {year}
                </h1>
                <Button asChild variant="outline">
                    <Link href={index()}>Volver al panel</Link>
                </Button>
                <Button
                    type="button"
                    disabled={!records.length}
                    onClick={() => window.print()}
                >
                    Imprimir o guardar PDF
                </Button>
            </div>
            {records.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    No hay inscripciones con estos filtros.
                </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2 print:gap-2">
                {records.map((record) => (
                    <article
                        className="grid break-inside-avoid grid-cols-[1fr_auto] items-center gap-2 rounded border bg-card p-3 text-sm print:bg-white print:text-black"
                        key={record.id}
                    >
                        <div>
                            <div className="mb-2 flex items-center gap-2">
                                <img
                                    src="/assets/colonias/logo.png"
                                    className="size-8 object-contain"
                                    alt=""
                                />
                                <div>
                                    <p className="text-xs font-semibold">
                                        Municipalidad de Fray Mamerto Esquiú
                                    </p>
                                    <p className="text-xs">
                                        Colonias de Verano {year}
                                    </p>
                                </div>
                            </div>
                            <h2 className="font-bold">{record.name}</h2>
                            <p>
                                DNI {record.dni} · {record.age} años ·{' '}
                                {record.blood_type}
                            </p>
                            <p>
                                {locations[record.location]}
                                {record.transport && ' · Línea Fray'}
                                {record.special && ' · Atención especial'}
                            </p>
                            <p>
                                Responsable {record.guardian} · {record.phone}
                            </p>
                            <p>
                                Emergencia {record.emergency} ·{' '}
                                {record.emergencyPhone}
                            </p>
                        </div>
                        <img
                            src={record.qr}
                            alt="QR de asistencia"
                            className="size-20"
                        />
                    </article>
                ))}
            </div>
        </main>
    );
}
