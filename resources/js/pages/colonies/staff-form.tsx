import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import AttendanceHistory from '@/components/colonies/attendance-history';
import type { AttendanceVisit } from '@/components/colonies/attendance-history';
import CredentialCard from '@/components/colonies/credential-card';
import RegistrationForm from '@/components/colonies/registration-form';
import type {
    Child,
    Family,
    Locations,
} from '@/components/colonies/registration-form';
import Heading from '@/components/heading';
import type { ProcedureSubmission } from '@/components/procedure-fields';
import { ProcedureAnswers } from '@/components/procedure-fields';
import { Button } from '@/components/ui/button';
import { index, renewals } from '@/routes/admin/colonies';

type RecordData = {
    id: number;
    reference: string;
    location: string;
    days: string | null;
    dayLabel: string | null;
    age: number;
    qr: string;
    data: {
        portalForm?: ProcedureSubmission | null;
        child: Child;
        family: Family;
    };
};

export default function StaffForm({
    season,
    locations,
    localities,
    emergencyRelationships,
    attendanceHistory,
    renewal,
    enrollmentLocations,
    record,
}: {
    season: {
        schedules: Record<string, Record<string, string>>;
        year: number;
        starts_on: string | null;
    };
    locations: Record<string, string>;
    localities: string[];
    emergencyRelationships: string[];
    attendanceHistory: { year: number; visits: AttendanceVisit[] }[];
    record: RecordData | null;
    enrollmentLocations: Locations | null;
    renewal: {
        id: number;
        year: number;
        child: Partial<Child>;
        family: Partial<Family>;
    } | null;
}) {
    const [printMode, setPrintMode] = useState<'ficha' | 'credencial'>('ficha');
    const title = renewal
        ? 'Reinscripción · ' + season.year
        : record
          ? 'Ficha de inscripción'
          : 'Alta de inscripción';
    const child = record?.data.child;
    const family = record?.data.family;
    const detail = (value: string | boolean | null) =>
        typeof value === 'boolean' ? (value ? 'Sí' : 'No') : value || '—';

    function print(mode: typeof printMode) {
        setPrintMode(mode);
        requestAnimationFrame(() =>
            requestAnimationFrame(() => window.print()),
        );
    }

    return (
        <div className="grid gap-5 p-4 md:p-7 print:block print:p-0">
            <Head title={title} />
            {printMode === 'credencial' && (
                <style>{'@page { size: 90mm 60mm; margin: 0; }'}</style>
            )}
            <div className="grid gap-3 print:hidden">
                <Heading title={title} />
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" asChild>
                        <Link href={renewal ? renewals() : index()}>
                            {renewal ? 'Volver a buscar' : 'Volver al panel'}
                        </Link>
                    </Button>
                    {record && (
                        <>
                            <Button
                                variant="outline"
                                type="button"
                                onClick={() => print('ficha')}
                            >
                                Imprimir ficha
                            </Button>
                            <Button
                                variant="outline"
                                type="button"
                                onClick={() => print('credencial')}
                            >
                                Imprimir credencial QR
                            </Button>
                        </>
                    )}
                </div>
                {record && (
                    <details className="max-w-4xl rounded-lg border bg-card p-4">
                        <summary className="cursor-pointer font-semibold">
                            Historial de asistencia
                        </summary>
                        <div className="mt-4 grid gap-4">
                            {attendanceHistory.map(({ year, visits }) => (
                                <section key={year} className="grid gap-2">
                                    <h2 className="text-sm font-semibold">
                                        Temporada {year}
                                    </h2>
                                    <AttendanceHistory
                                        visits={visits}
                                        locations={locations}
                                    />
                                </section>
                            ))}
                        </div>
                    </details>
                )}
                <div className="max-w-4xl rounded-lg border bg-card p-4 sm:p-6">
                    {renewal && (
                        <div className="mb-4 grid gap-1 rounded-xl bg-teal-50 p-4 text-sm text-teal-950 dark:bg-teal-950 dark:text-teal-50">
                            <strong>
                                {renewal.child.childName} · DNI{' '}
                                {renewal.child.childDni}
                            </strong>
                            <p>
                                Recuperamos la ficha de {renewal.year}. Verificá
                                con el tutor el domicilio, la salud y los
                                contactos. La sede y los días se calculan con la
                                localidad actual. Pedí nuevamente las
                                autorizaciones para {season.year}.
                            </p>
                        </div>
                    )}
                    <ProcedureAnswers submission={record?.data.portalForm} />
                    <RegistrationForm
                        locations={
                            enrollmentLocations ??
                            Object.fromEntries(
                                Object.entries(locations).map(
                                    ([code, name]) => [
                                        code,
                                        {
                                            name,
                                            schedules: season.schedules[code],
                                        },
                                    ],
                                ),
                            )
                        }
                        localities={localities}
                        emergencyRelationships={emergencyRelationships}
                        existingLocation={record?.location}
                        existingDays={record?.dayLabel}
                        family={renewal?.family ?? family}
                        renewalRegistration={renewal?.id}
                        childrenProfiles={
                            renewal
                                ? [renewal.child]
                                : child
                                  ? [child]
                                  : undefined
                        }
                        recordId={record?.id}
                        startsOn={season.starts_on}
                        staff
                    />
                </div>
            </div>
            {record && child && family && (
                <section
                    data-colony-print
                    className="hidden text-black print:block"
                >
                    {printMode === 'credencial' ? (
                        <CredentialCard
                            year={season.year}
                            venue={locations[record.location]}
                            record={{
                                name: child.childName,
                                dni: child.childDni,
                                age: record.age,
                                location: record.location,
                                days: record.days,
                                dayLabel: record.dayLabel,
                                blood_type: child.bloodType,
                                transport: child.usesLineaFray,
                                special: [
                                    child.hasChronicDisease,
                                    child.isAllergic,
                                    child.takesMedication,
                                    child.hasDietaryRestriction,
                                    child.hasPhysicalLimitation,
                                ].some(Boolean),
                                guardian: family.guardianName,
                                phone: family.guardianPhone,
                                emergency: family.emergencyName,
                                emergencyPhone: family.emergencyPhone,
                                qr: record.qr,
                            }}
                        />
                    ) : (
                        <div className="border border-black p-5">
                            <header className="mb-4 flex items-center gap-3">
                                <img
                                    src="/assets/optimized/fme-04.png"
                                    alt=""
                                    className="size-12 object-contain"
                                />
                                <div>
                                    <p className="font-bold">
                                        Municipalidad de Fray Mamerto Esquiú
                                    </p>
                                    <h1>
                                        Colonias de Verano {season.year} · Ficha
                                        de inscripción
                                    </h1>
                                </div>
                            </header>
                            <h2 className="text-lg font-bold">
                                {child.childName}
                            </h2>
                            <p>
                                DNI {child.childDni} · {record.age} años ·{' '}
                                {locations[record.location]}
                            </p>
                            <p>
                                Grupo sanguíneo {child.bloodType} · Línea Fray{' '}
                                {detail(child.usesLineaFray)}
                            </p>
                            <p>
                                Responsable {family.guardianName} ·{' '}
                                {family.guardianPhone}
                            </p>
                            <p>
                                Emergencia {family.emergencyName} ·{' '}
                                {family.emergencyPhone}
                            </p>
                            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3 text-sm">
                                {Object.entries({
                                    Nacimiento: child.childDob,
                                    Género:
                                        child.childGenderOther ||
                                        child.childGender,
                                    Domicilio: [
                                        child.childAddress,
                                        child.childAddressNumber,
                                        child.childNeighborhood,
                                    ]
                                        .filter(Boolean)
                                        .join(', '),
                                    'DNI del responsable': family.guardianDni,
                                    'Vínculo del responsable':
                                        family.guardianRelationOther ||
                                        family.guardianRelation,
                                    'Domicilio del responsable':
                                        family.guardianAddressSame
                                            ? 'El mismo del participante'
                                            : [
                                                  family.guardianAddress,
                                                  family.guardianAddressNumber,
                                                  family.guardianNeighborhood,
                                              ]
                                                  .filter(Boolean)
                                                  .join(', '),
                                    Correo: family.guardianEmail,
                                    'Teléfono alternativo':
                                        family.guardianLandline,
                                    'DNI del contacto de emergencia':
                                        family.emergencyDni,
                                    'Vínculo del contacto de emergencia':
                                        family.emergencyRelationOther ||
                                        family.emergencyRelation,
                                    'Enfermedad crónica':
                                        child.chronicDiseaseDetails ||
                                        child.hasChronicDisease,
                                    Alergias:
                                        child.allergyDetails ||
                                        child.isAllergic,
                                    Medicación:
                                        child.medicationDetails ||
                                        child.takesMedication,
                                    'Restricción alimentaria':
                                        child.dietaryDetails ||
                                        child.hasDietaryRestriction,
                                    'Limitación física':
                                        child.physicalLimitationDetails ||
                                        child.hasPhysicalLimitation,
                                    'Obra social':
                                        child.insuranceDetails ||
                                        child.hasInsurance,
                                    'Profesional de cabecera': child.doctorName,
                                    'Teléfono del profesional':
                                        child.doctorPhone,
                                    'Atención médica': family.authMedical,
                                    Participación: family.authActivities,
                                    'Uso de imagen': family.authImage,
                                    'Declaración jurada':
                                        family.affidavitAccepted,
                                    Comprobante: record.reference,
                                }).map(([label, value]) => (
                                    <div
                                        key={label}
                                        className="break-inside-avoid"
                                    >
                                        <dt className="font-semibold">
                                            {label}
                                        </dt>
                                        <dd>{detail(value)}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
