import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import RegistrationForm from '@/components/colonies/registration-form';
import type { Child, Family } from '@/components/colonies/registration-form';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { index } from '@/routes/admin/colonies';

type RecordData = {
    id: number;
    reference: string;
    location: string;
    age: number;
    qr: string;
    data: { child: Child; family: Family };
};

export default function StaffForm({
    season,
    locations,
    localities,
    record,
}: {
    season: { year: number; starts_on: string | null };
    locations: Record<string, string>;
    localities: string[];
    record: RecordData | null;
}) {
    const [printMode, setPrintMode] = useState<'ficha' | 'credencial'>('ficha');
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
        <div className="grid gap-5 p-4 md:p-7">
            <Head
                title={record ? 'Ficha de inscripción' : 'Alta de inscripción'}
            />
            <div className="grid gap-3 print:hidden">
                <Heading
                    title={
                        record ? 'Ficha de inscripción' : 'Alta de inscripción'
                    }
                />
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" asChild>
                        <Link href={index()}>Volver al panel</Link>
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
                <div className="max-w-4xl rounded-lg border bg-card p-4 sm:p-6">
                    <RegistrationForm
                        locations={Object.fromEntries(
                            Object.entries(locations).map(([code, name]) => [
                                code,
                                { name },
                            ]),
                        )}
                        localities={localities}
                        selectedLocation={record?.location}
                        family={family}
                        childrenProfiles={child ? [child] : undefined}
                        recordId={record?.id}
                        startsOn={season.starts_on}
                        staff
                    />
                </div>
            </div>
            {record && child && family && (
                <section
                    data-colony-print
                    className={`hidden border border-black p-5 text-black print:block ${printMode === 'credencial' ? 'max-w-sm' : ''}`}
                >
                    <header className="mb-4 flex items-center gap-3">
                        <img
                            src="/assets/colonias/logo.png"
                            alt=""
                            className="size-12 object-contain"
                        />
                        <div>
                            <p className="font-bold">
                                Municipalidad de Fray Mamerto Esquiú
                            </p>
                            <h1>
                                Colonias de Verano {season.year} ·{' '}
                                {printMode === 'ficha'
                                    ? 'Ficha de inscripción'
                                    : 'Credencial'}
                            </h1>
                        </div>
                    </header>
                    <h2 className="text-lg font-bold">{child.childName}</h2>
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
                    {printMode === 'credencial' ? (
                        <img
                            src={record.qr}
                            alt="Código QR de asistencia"
                            className="mx-auto mt-4 size-36"
                        />
                    ) : (
                        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3 text-sm">
                            {Object.entries({
                                Nacimiento: child.childDob,
                                Género:
                                    child.childGenderOther || child.childGender,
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
                                'Teléfono alternativo': family.guardianLandline,
                                'Vínculo del contacto de emergencia':
                                    family.emergencyRelation,
                                'Enfermedad crónica':
                                    child.chronicDiseaseDetails ||
                                    child.hasChronicDisease,
                                Alergias:
                                    child.allergyDetails || child.isAllergic,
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
                                'Teléfono del profesional': child.doctorPhone,
                                'Atención médica': family.authMedical,
                                Participación: family.authActivities,
                                'Uso de imagen': family.authImage,
                                'Declaración jurada': family.affidavitAccepted,
                                Comprobante: record.reference,
                            }).map(([label, value]) => (
                                <div key={label} className="break-inside-avoid">
                                    <dt className="font-semibold">{label}</dt>
                                    <dd>{detail(value)}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </section>
            )}
        </div>
    );
}
