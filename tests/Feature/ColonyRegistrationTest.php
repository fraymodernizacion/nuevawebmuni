<?php

use App\Models\ColonyAttendance;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Models\User;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();

    $connectionName = config('colonies.connection');
    if ($connectionName && $connectionName !== config('database.default')) {
        $connection = DB::connection($connectionName);
        $connection->beginTransaction();
        $this->beforeApplicationDestroyed(fn () => $connection->rollBack());
    }
});

function colonyApplication(array $children = []): array
{
    $child = [
        'childName' => 'Participante de prueba', 'childDni' => '57.123.456', 'childDob' => '2018-01-20',
        'childAddress' => 'Casa 1', 'childNeighborhood' => 'San Antonio', 'childGender' => 'Prefiero no decirlo',
        'bloodType' => 'O+', 'usesLineaFray' => true,
    ];
    foreach (ColonyRegistrationData::HEALTH_FIELDS as $flag => $details) {
        $child[$flag] = false;
        $child[$details] = '';
    }

    return [
        'selectedLocation' => 'EVITA', 'guardianName' => 'Responsable de prueba', 'guardianDni' => '32.111.222',
        'guardianPhone' => '3834000000', 'guardianEmail' => 'responsable@example.test', 'guardianRelation' => 'Madre',
        'guardianAddressSame' => false, 'guardianAddress' => 'Casa 2', 'guardianNeighborhood' => 'San Antonio',
        'emergencyName' => 'Contacto de prueba', 'emergencyPhone' => '3834111111', 'emergencyRelation' => 'Tío',
        'authMedical' => true, 'authActivities' => true, 'authImage' => false, 'affidavitAccepted' => true,
        'children' => $children ? array_map(fn (array $changes): array => array_replace($child, $changes), $children) : [$child],
    ];
}

test('the workshops subdomain opens the colony landing and the unconfigured season is closed', function () {
    config(['colonies.domain' => 'talleres.fraymunicipalidad.gob.ar']);
    $this->get('https://talleres.fraymunicipalidad.gob.ar/')->assertRedirect('https://talleres.fraymunicipalidad.gob.ar/colonias');
    $this->get('http://localhost/')->assertInertia(fn (Assert $page) => $page->component('home', false));
    $this->get(route('colonies.index'))
        ->assertInertia(fn (Assert $page) => $page->component('colonies/public', false)
            ->where('year', 2027)->where('open', false)->where('dates.starts_on', null));
    $this->post(route('colonies.store'), colonyApplication())->assertSessionHasErrors('selectedLocation');
    expect(ColonyRegistration::query()->count())->toBe(0);
});

test('a family gets one receipt for multiple children and health data is encrypted at rest', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $this->post(route('colonies.store'), colonyApplication([
        ['isAllergic' => true, 'allergyDetails' => 'Dato de prueba'],
        ['childDni' => '57222333', 'childName' => 'Segundo participante'],
    ]))->assertRedirect(route('colonies.index'));

    $records = ColonyRegistration::query()->orderBy('id')->get();
    expect($records)->toHaveCount(2)
        ->and($records->pluck('reference')->unique())->toHaveCount(1)
        ->and($records[0]->age)->toBe(9)
        ->and($records[0]->data['family']['authImage'])->toBeFalse()
        ->and($records[0]->assigned_days)->toBe('MIE-VIE');

    $connection = DB::connection($records[0]->getConnectionName());
    $encrypted = $connection->table($records[0]->getTable())->where('id', $records[0]->id)->value('data');
    expect($encrypted)->not->toContain('Dato de prueba', '57123456');

    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('receipt.reference', $records[0]->reference)
        ->has('receipt.children', 2)->where('locations.EVITA.remaining', 188));
});

test('an invalid participant rolls back the whole family and age is checked at the colony start', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $this->post(route('colonies.store'), colonyApplication([[], ['childDni' => '57222333', 'childDob' => '2021-01-21']]))
        ->assertSessionHasErrors('children.1.childDob');
    expect(ColonyRegistration::query()->count())->toBe(0);

    $this->post(route('colonies.store'), colonyApplication([
        ['childDni' => '57222333', 'childDob' => '2021-01-20'],
    ]))->assertSessionHasNoErrors();
    expect(ColonyRegistration::query()->sole()->age)->toBe(6);
});

test('a full location refuses the whole family and DNI cannot reserve another place', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create(['evita_capacity' => 1]);

    $this->post(route('colonies.store'), colonyApplication([[], ['childDni' => '57222333']]))
        ->assertSessionHasErrors('selectedLocation');
    expect(ColonyRegistration::query()->count())->toBe(0);

    $this->post(route('colonies.store'), colonyApplication())->assertSessionHasNoErrors();
    $this->post(route('colonies.store'), array_replace(colonyApplication([['childDni' => '57123456']]), ['selectedLocation' => 'CAMPO']))
        ->assertSessionHasErrors('children.0.childDni');
    expect(ColonyRegistration::query()->count())->toBe(1);
});

test('a participant can renew with their DNI even when the responsible adult changed', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    ColonyRegistration::factory()->create([
        'year' => 2026,
        'guardian_key' => ColonyRegistrationData::identityKey('32111222'),
        'child_key' => ColonyRegistrationData::identityKey('57123456'),
        'data' => [
            'family' => ['guardianName' => 'Nombre reservado del padrón'],
            'child' => ['childName' => 'Participante histórico'],
        ],
    ]);

    $this->withSession(['colonies.recovered.ids' => [1], 'colonies.recovered.expires' => now()->addHour()->timestamp])
        ->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('canRenew', true)->missing('previousFamily')->missing('previousChildren'))
        ->assertDontSee('Nombre reservado del padrón')->assertDontSee('Participante histórico');
    $this->post('/colonias/recuperar')->assertNotFound();
    $this->post('/colonias/verificar')->assertNotFound();

    ColonyRegistration::factory()->create([
        'year' => 2026,
        'guardian_key' => null,
        'child_key' => ColonyRegistrationData::identityKey('57222333'),
    ]);
    ColonyRegistration::factory()->create([
        'year' => 2026,
        'guardian_key' => ColonyRegistrationData::identityKey('32111223'),
        'child_key' => ColonyRegistrationData::identityKey('57222444'),
    ]);

    $application = colonyApplication([
        [],
        ['childDni' => '57222333', 'childName' => 'Segundo participante'],
        ['childDni' => '57222444', 'childName' => 'Tercer participante'],
    ]);
    unset($application['guardianEmail']);
    $this->post(route('colonies.store'), $application)->assertSessionHasNoErrors()->assertRedirect(route('colonies.index'));
    $records = ColonyRegistration::query()->where('year', 2027)->orderBy('id')->get();
    expect($records->pluck('source')->all())->toBe(['renewal', 'renewal', 'renewal'])
        ->and($records[0]->data['family'])->not->toHaveKey('guardianEmail');

    $this->actingAs(User::factory()->intakeDepartment()->create(['module_permissions' => ['colonies_management' => true]]))
        ->get(route('admin.colonies.index'))
        ->assertInertia(fn (Assert $page) => $page->where('records.0.renewal', true)->where('records.1.renewal', true)->where('records.2.renewal', true));
});

test('both DNIs must match a historical participant before any public data is prefilled', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    ColonyRegistration::factory()->create([
        'year' => 2026,
        'guardian_key' => ColonyRegistrationData::identityKey('32111222'),
        'child_key' => ColonyRegistrationData::identityKey('57123456'),
        'data' => [
            'family' => [
                'guardianDni' => '32111222', 'guardianName' => 'Responsable histórico',
                'guardianPhone' => '3834000000', 'guardianLandline' => '3834440000',
                'guardianRelation' => 'Tía', 'guardianEmail' => 'tutora@example.test',
                'guardianAddress' => 'Domicilio del padrón', 'emergencyName' => 'Contacto histórico',
                'emergencyPhone' => '3834111111', 'emergencyRelation' => 'Abuela', 'authMedical' => true,
            ],
            'child' => [
                'childDni' => '57123456', 'childName' => 'Participante histórico',
                'childDob' => '2018-01-20', 'childAddress' => 'Domicilio del participante',
                'bloodType' => 'O+', 'isAllergic' => true, 'allergyDetails' => 'Salud del padrón',
            ],
        ],
    ]);
    ColonyRegistration::factory()->create([
        'year' => 2026,
        'guardian_key' => ColonyRegistrationData::identityKey('32111222'),
        'child_key' => ColonyRegistrationData::identityKey('57123457'),
        'data' => ['child' => ['childName' => 'Otro participante'], 'family' => []],
    ]);

    $this->get(route('colonies.index'))
        ->assertInertia(fn (Assert $page) => $page->where('renewalDraft', null));
    $this->from(route('colonies.index'))->post(route('colonies.verify-renewal'), [
        'guardianDni' => '32111223', 'participantDni' => '57123456',
    ])->assertSessionHasErrors('pair')->assertSessionMissing('colonies.renewal');

    $this->post(route('colonies.verify-renewal'), [
        'participantDni' => '57.123.456', 'guardianDni' => '32.111.222',
    ])->assertRedirect(route('colonies.index'));
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('renewalDraft.family.guardianName', 'Responsable histórico')
        ->where('renewalDraft.child.childName', 'Participante histórico')
        ->where('renewalDraft.child.childDob', '2018-01-20')
        ->where('renewalDraft.family.guardianPhone', '3834000000')
        ->where('renewalDraft.family.guardianLandline', '3834440000')
        ->where('renewalDraft.family.guardianRelation', 'Tía')
        ->where('renewalDraft.family.guardianEmail', 'tutora@example.test')
        ->where('renewalDraft.family.emergencyName', 'Contacto histórico')
        ->where('renewalDraft.family.emergencyPhone', '3834111111')
        ->where('renewalDraft.family.emergencyRelation', 'Abuela')
        ->missing('renewalDraft.family.guardianAddress')->missing('renewalDraft.family.authMedical')
        ->where('renewalDraft.child.bloodType', 'O+')
        ->missing('renewalDraft.child.childAddress')->missing('renewalDraft.child.allergyDetails'))->assertDontSee('Otro participante');

    $this->post(route('colonies.clear-renewal'))->assertSessionMissing('colonies.renewal');
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('renewalDraft', null));

    $this->actingAs(User::factory()->intakeDepartment()->create(['module_permissions' => ['colonies_management' => true]]))
        ->post(route('colonies.verify-renewal'), ['guardianDni' => '32111222', 'participantDni' => '57123456'])
        ->assertRedirect(route('colonies.index'));
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('renewalDraft.family.guardianPhone', '3834000000')
        ->where('renewalDraft.child.allergyDetails', 'Salud del padrón')
        ->missing('renewalDraft.family.authMedical'));

    $this->travel(21)->minutes();
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('renewalDraft', null));
});

test('new applications use roster localities and staff can retain a previously recorded locality', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('localities', [
        'Collagasta', 'La Carrera', 'La Falda', 'La Tercena', 'Piedra Blanca',
        'Pomancillo Este', 'Pomancillo Oeste', 'San Antonio', 'Sierra Brava', 'Villa Las Pirquitas',
    ]));

    $application = colonyApplication([['childNeighborhood' => 'Localidad histórica']]);
    $application['guardianNeighborhood'] = 'Otra localidad histórica';
    $this->post(route('colonies.store'), $application)
        ->assertSessionHasErrors(['guardianNeighborhood', 'children.0.childNeighborhood']);

    $this->actingAs(User::factory()->intakeDepartment()->create(['module_permissions' => ['colonies_management' => true]]));
    $registration = ColonyRegistration::factory()->create([
        'data' => [
            'family' => ['guardianNeighborhood' => 'Otra localidad histórica'],
            'child' => ['childNeighborhood' => 'Localidad histórica'],
        ],
    ]);
    $this->patch(route('admin.colonies.update', $registration), $application)
        ->assertSessionHasNoErrors()->assertRedirect(route('admin.colonies.index'));
    expect($registration->refresh()->data['child']['childNeighborhood'])->toBe('Localidad histórica');
});

test('legacy CSV can be validated and rerun without duplicating children', function () {
    $path = tempnam(sys_get_temp_dir(), 'colonies-test-');
    try {
        $stream = fopen($path, 'w');
        $header = array_map(fn (int $index): string => 'Columna '.$index, range(0, 34));
        $header[3] = 'DNI niño';
        $header[13] = 'DNI tutor';
        fputcsv($stream, $header, ',', '"', '');
        $row = array_fill(0, 35, '');
        $row = array_replace($row, [0 => '20/01/2026', 1 => 'EVITA', 2 => 'Participante histórico', 3 => '57.123.456',
            4 => '20/01/2018', 5 => '8', 8 => 'San Antonio', 12 => 'Responsable', 13 => '32.111.222', 17 => 'FAMILIA@example.test']);
        fputcsv($stream, $row, ',', '"', '');
        fclose($stream);

        $this->artisan('colonias:importar-2026', ['csv' => $path, '--dry-run' => true])
            ->expectsOutputToContain('Importables: 1')->assertSuccessful();
        expect(ColonyRegistration::query()->count())->toBe(0);

        $this->artisan('colonias:importar-2026', ['csv' => $path])->assertSuccessful();
        $this->artisan('colonias:importar-2026', ['csv' => $path])->expectsOutputToContain('Duplicados: 1')->assertSuccessful();

        $registration = ColonyRegistration::query()->sole();
        expect($registration->year)->toBe(2026)->and($registration->data['child']['childDob'])->toBe('2018-01-20')
            ->and($registration->data['family']['guardianEmail'])->toBe('familia@example.test');
    } finally {
        unlink($path);
    }
});

test('only authorized staff can configure a season, print a credential and mark attendance', function () {
    $this->travelTo(now()->parse('2027-01-20 12:00:00'));
    $this->get(route('admin.colonies.index'))->assertRedirect(route('login'));
    $this->actingAs(User::factory()->create(['active' => true]))->get(route('admin.colonies.index'))->assertForbidden();

    $this->actingAs(User::factory()->intakeDepartment()->create(['module_permissions' => ['colonies_management' => true]]));
    $this->get(route('dashboard'))->assertRedirect(route('admin.colonies.index'));
    $this->patch(route('admin.colonies.settings'), ['enabled' => true, 'evita_capacity' => 1, 'campo_capacity' => 2])
        ->assertSessionHasErrors('starts_on');

    $this->patch(route('admin.colonies.settings'), [
        'enabled' => false, 'evita_capacity' => 1, 'campo_capacity' => 2, 'starts_on' => '2027-01-20', 'ends_on' => '2027-02-15',
    ])->assertSessionHasNoErrors();

    $this->post(route('admin.colonies.store'), colonyApplication())->assertRedirect(route('admin.colonies.index'));
    $registration = ColonyRegistration::query()->sole();
    $this->get(route('admin.colonies.edit', $registration))->assertInertia(fn (Assert $page) => $page
        ->where('record.reference', $registration->reference)->where('record.qr', fn (string $qr): bool => str_starts_with($qr, 'data:image/svg+xml;base64,')));

    $this->get(route('admin.colonies.credentials', ['location' => 'EVITA']))
        ->assertInertia(fn (Assert $page) => $page->component('colonies/credentials', false)->has('records', 1)
            ->where('records.0.qr', fn (string $qr): bool => str_starts_with($qr, 'data:image/svg+xml;base64,')));

    $this->patch(route('admin.colonies.assign', $registration), ['days' => 'MAR-JUE'])->assertSessionHasNoErrors();
    expect($registration->refresh()->assigned_days)->toBe('MAR-JUE');

    $this->put(route('admin.colonies.attendance', $registration), ['date' => '2027-01-19', 'present' => true])->assertSessionHasErrors('date');
    $this->put(route('admin.colonies.attendance', $registration), ['date' => '2027-01-20', 'present' => true])->assertSessionHasNoErrors();
    $this->put(route('admin.colonies.attendance', $registration), ['date' => '2027-01-20', 'present' => true])->assertSessionHasNoErrors();
    expect(ColonyAttendance::query()->count())->toBe(1);

    $download = $this->get(route('admin.colonies.download', ['date' => '2027-01-20']));
    $download->assertDownload('colonias-2027.csv');
    expect($download->streamedContent())->toContain('Participante de prueba');

    $this->put(route('admin.colonies.attendance', $registration), ['date' => '2027-01-20', 'present' => false])->assertSessionHasNoErrors();
    expect(ColonyAttendance::query()->count())->toBe(0);

    $this->patch(route('admin.colonies.settings'), [
        'enabled' => false, 'evita_capacity' => 1, 'campo_capacity' => 2, 'starts_on' => '2027-01-19', 'ends_on' => '2027-02-15',
    ])->assertSessionHasNoErrors();
    expect($registration->refresh()->age)->toBe(8);
});
