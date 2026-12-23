<?php

use App\Models\ColonyAttendance;
use App\Models\ColonyRegistration;
use App\Models\ColonySeason;
use App\Models\Enrollment;
use App\Models\User;
use App\Services\ColonyFormDrafts;
use App\Services\ColonyOperations;
use App\Services\ProcedureCatalog;
use App\Support\ColonyRegistrationData;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config(['colonies.require_citizen_identity' => false]);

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
        'emergencyName' => 'Contacto de prueba', 'emergencyDni' => '99222444', 'emergencyPhone' => '3834111111', 'emergencyRelation' => 'Tío/a',
        'authMedical' => true, 'authActivities' => true, 'authImage' => false, 'affidavitAccepted' => true,
        'children' => $children ? array_map(fn (array $changes): array => array_replace($child, $changes), $children) : [$child],
    ];
}

test('a verified tutor sees only their historical participants and can reuse the same session for school', function () {
    config(['colonies.require_citizen_identity' => true]);
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    $tutor = User::factory()->create(['dni' => '99123456', 'name' => 'Tutora de prueba']);
    $tutorKey = ColonyRegistrationData::identityKey($tutor->dni);
    $linked = ColonyRegistration::factory()->create([
        'year' => 2026, 'location' => 'CAMPO',
        'guardian_key' => $tutorKey,
        'child_key' => ColonyRegistrationData::identityKey('57123456'),
        'data' => [
            'family' => ['emergencyDni' => '99222444'],
            'child' => ['childName' => 'Participante propio', 'childAddress' => 'Domicilio de prueba', 'isAllergic' => true, 'allergyDetails' => 'Dato de prueba'],
        ],
    ]);
    $unlinked = ColonyRegistration::factory()->create([
        'year' => 2026,
        'data' => ['child' => ['childName' => 'Participante ajeno']],
    ]);
    $registered = ColonyRegistration::factory()->create([
        'year' => 2026,
        'guardian_key' => $tutorKey,
        'data' => ['child' => ['childName' => 'Ya inscripto']],
    ]);
    ColonyRegistration::factory()->create(['year' => 2027, 'child_key' => $registered->child_key]);
    $school = Enrollment::factory()->create(['alternate_guardian_dni' => $tutor->dni]);

    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('canRegister', false)->where('signedIn', false)->has('previousParticipants', 0));
    $this->post(route('colonies.verify-renewal'), ['registration' => $linked->id])->assertForbidden();
    $this->post(route('colonies.store'), colonyApplication())->assertForbidden();

    $this->actingAs($tutor)->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('signedIn', true)->where('canRegister', false)->where('verifiedTutor', null)->has('previousParticipants', 0));
    $this->withSession(['citizen_identity' => ['user_id' => $tutor->id, 'dni' => $tutor->dni]]);
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('signedIn', true)->where('canRegister', true)
        ->where('verifiedTutor.guardianDni', $tutor->dni)
        ->has('previousParticipants', 2)
        ->where('previousParticipants.0', ['id' => $linked->id, 'name' => 'Participante propio', 'registered' => false])
        ->where('previousParticipants.1', ['id' => $registered->id, 'name' => 'Ya inscripto', 'registered' => true])
    );
    $this->post(route('colonies.verify-renewal'), ['registration' => $unlinked->id])->assertNotFound();
    $this->post(route('colonies.verify-renewal'), ['registration' => $linked->id])->assertRedirect(route('colonies.index'));
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('renewalDraft.id', $linked->id)->missing('renewalDraft.location')
        ->where('renewalDraft.child.childName', 'Participante propio')
        ->where('renewalDraft.child.childAddress', 'Domicilio de prueba')
        ->where('renewalDraft.child.allergyDetails', 'Dato de prueba')
        ->where('renewalDraft.family.emergencyDni', '99222444'));
    $this->get(route('education.enrollment.index'))->assertInertia(fn (Assert $page) => $page
        ->where('enrollments.0.reference', $school->reference));

    $this->post(route('colonies.store'), [
        ...colonyApplication([['childDni' => '57222333']]),
        'renewalRegistration' => $linked->id,
    ])->assertSessionHasErrors('renewalRegistration');

    $this->post(route('colonies.store'), [
        ...colonyApplication(), 'renewalRegistration' => $linked->id,
    ])->assertSessionHasNoErrors();
    $record = ColonyRegistration::query()->where('year', 2027)->where('guardian_key', $tutorKey)->sole();
    expect($record->source)->toBe('renewal')->and($record->location)->toBe('EVITA')->and($linked->fresh()->location)->toBe('CAMPO');
    expect($record->data['family'])->toMatchArray(['guardianDni' => $tutor->dni, 'guardianName' => $tutor->name]);
});

test('the open colony landing distinguishes a guest login from an incompatible session', function () {
    config([
        'colonies.require_citizen_identity' => true,
        'mi-catamarca.client_id' => 'test-client',
        'mi-catamarca.client_secret' => 'test-secret',
        'mi-catamarca.redirect' => 'https://auth.example.test/callback',
        'mi-catamarca.base_url' => 'https://identity.example.test/openid',
    ]);
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('open', true)->where('signedIn', false)
        ->where('miCatamarcaLogin', true)->where('canRegister', false));
    $this->get('https://municipio.example.test/tramites/ingresar?tramite=colonias')
        ->assertRedirect('https://auth.example.test/tramites/ingresar?tramite=colonias');

    $staff = User::factory()->create(['role' => 'admin', 'dni' => '99123456']);
    $this->actingAs($staff)->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('open', true)->where('signedIn', true)
        ->where('miCatamarcaLogin', false)->where('canRegister', false)
        ->where('verifiedTutor', null));
});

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
        ->and($records[0]->reference)->toMatch('/^[0-9]{6}$/D')
        ->and($records[0]->age)->toBe(9)
        ->and($records[0]->data['family']['authImage'])->toBeTrue()
        ->and($records[0]->assigned_days)->toBe('MIE-VIE');

    $connection = DB::connection($records[0]->getConnectionName());
    $encrypted = $connection->table($records[0]->getTable())->where('id', $records[0]->id)->value('data');
    expect($encrypted)->not->toContain('Dato de prueba', '57123456');

    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('receipt.reference', $records[0]->reference)
        ->has('receipt.children', 2)->where('locations.EVITA.remaining', 188));
});

test('colony drafts are private, encrypted, safely resumable and deleted after submission', function () {
    config(['colonies.require_citizen_identity' => true]);
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    $tutor = User::factory()->create(['role' => 'citizen', 'dni' => '32111222']);
    $other = User::factory()->create(['role' => 'citizen', 'dni' => '32111223']);
    $url = route('colonies.save-draft');
    $payload = [
        'participant' => 0, 'id' => null, 'revision' => 0,
        'payload' => ['form' => ['guardianPhone' => '3834000000', 'children' => [['allergyDetails' => 'Dato privado de prueba']]], 'step' => 2, 'editing' => false],
    ];
    $this->putJson($url, $payload)->assertForbidden();
    $this->actingAs($tutor)->withSession(['citizen_identity' => ['user_id' => $tutor->id, 'dni' => $tutor->dni]]);
    $response = $this->putJson($url, $payload)->assertOk()->assertJsonPath('revision', 1);
    $id = $response->json('id');
    expect(DB::table('colony_form_drafts')->where('id', $id)->value('payload'))->not->toContain('Dato privado');
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('savedNewDraft.id', $id)
        ->where('savedNewDraft.payload.step', 2)
        ->where('savedNewDraft.payload.form.children.0.allergyDetails', 'Dato privado de prueba'));

    $this->actingAs($other)->withSession(['citizen_identity' => ['user_id' => $other->id, 'dni' => $other->dni]]);
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('savedNewDraft', null));
    $this->putJson($url, [...$payload, 'id' => $id, 'revision' => 1])->assertUnprocessable();

    $this->actingAs($tutor)->withSession(['citizen_identity' => ['user_id' => $tutor->id, 'dni' => $tutor->dni]]);
    $changed = [...$payload['payload'], 'step' => 3];
    $this->putJson($url, [...$payload, 'id' => $id, 'revision' => 1, 'payload' => $changed])->assertOk()->assertJsonPath('revision', 2);
    $this->putJson($url, [...$payload, 'id' => $id, 'revision' => 1])->assertUnprocessable()->assertJsonValidationErrors('draft');
    $this->post(route('colonies.store'), colonyApplication())->assertSessionHasNoErrors();
    $this->assertDatabaseMissing('colony_form_drafts', ['id' => $id]);
    $this->putJson($url, [...$payload, 'id' => $id, 'revision' => 2])->assertUnprocessable();
});

test('a verified tutor can resume a renewal draft but cannot save one for another participant', function () {
    config(['colonies.require_citizen_identity' => true]);
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    $tutor = User::factory()->create(['role' => 'citizen', 'dni' => '32111222']);
    $linked = ColonyRegistration::factory()->create(['year' => 2026, 'guardian_key' => ColonyRegistrationData::identityKey($tutor->dni)]);
    $unlinked = ColonyRegistration::factory()->create(['year' => 2026]);
    $this->actingAs($tutor)->withSession(['citizen_identity' => ['user_id' => $tutor->id, 'dni' => $tutor->dni]]);
    $payload = [
        'id' => null, 'revision' => 0,
        'payload' => ['form' => ['children' => [['childName' => 'Cambio de prueba']]], 'step' => 3, 'editing' => false],
    ];
    $this->putJson(route('colonies.save-draft'), [...$payload, 'participant' => $unlinked->id])->assertNotFound();
    $this->putJson(route('colonies.save-draft'), [...$payload, 'participant' => $linked->id])->assertOk();
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('savedNewDraft', null)->where('savedRenewalParticipants', [$linked->id])->where('savedRenewalDraft', null));
    $this->post(route('colonies.verify-renewal'), ['registration' => $linked->id])->assertRedirect(route('colonies.index'));
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('savedRenewalDraft.payload.form.children.0.childName', 'Cambio de prueba'));

    DB::table('colony_form_drafts')->where('tutor_id', $tutor->id)->update(['expires_at' => now()->subMinute()]);
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('savedRenewalDraft', null)->where('savedRenewalParticipants', []));
    app(ColonyFormDrafts::class)->prune();
    $this->assertDatabaseCount('colony_form_drafts', 0);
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

test('public enrollment accepts formatted phones and rejects invalid numeric fields', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $invalid = colonyApplication([['doctorPhone' => 'ABC1234567', 'childAddressNumber' => '9B']]);
    $invalid['guardianPhone'] = '383a4000000';
    $invalid['emergencyPhone'] = '12';
    $invalid['guardianAddressNumber'] = '12 bis';
    $this->post(route('colonies.store'), $invalid)->assertSessionHasErrors([
        'guardianPhone', 'emergencyPhone', 'guardianAddressNumber',
        'children.0.doctorPhone', 'children.0.childAddressNumber',
    ]);

    $application = colonyApplication([['doctorPhone' => '(383) 423-4567', 'childAddressNumber' => '21']]);
    $application['guardianPhone'] = '+54 (383) 400-0000';
    unset($application['authImage']);
    $this->post(route('colonies.store'), $application)->assertSessionHasNoErrors();

    $record = ColonyRegistration::query()->sole();
    expect($record->data['family'])->toMatchArray(['guardianPhone' => '543834000000', 'authImage' => true])
        ->and($record->data['child'])->toMatchArray(['doctorPhone' => '3834234567', 'childAddressNumber' => '21']);
});

test('new enrollments require the emergency contact DNI and a relationship selected from the list', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $application = colonyApplication();
    unset($application['emergencyDni']);
    $this->post(route('colonies.store'), $application)->assertSessionHasErrors('emergencyDni');

    $application['emergencyDni'] = '9ABC';
    $application['emergencyRelation'] = 'Texto libre';
    $this->post(route('colonies.store'), $application)->assertSessionHasErrors(['emergencyDni', 'emergencyRelation']);

    $application['emergencyDni'] = '99.222.444';
    $application['emergencyRelation'] = 'Otro';
    $this->post(route('colonies.store'), $application)->assertSessionHasErrors('emergencyRelationOther');

    $application['emergencyRelationOther'] = 'Persona de confianza';
    $this->post(route('colonies.store'), $application)->assertSessionHasNoErrors();
    expect(ColonyRegistration::query()->sole()->data['family'])->toMatchArray([
        'emergencyDni' => '99222444',
        'emergencyRelation' => 'Otro',
        'emergencyRelationOther' => 'Persona de confianza',
    ]);
});

test('a full location refuses the whole family and DNI cannot reserve another place', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create(['evita_capacity' => 1]);

    $this->post(route('colonies.store'), colonyApplication([[], ['childDni' => '57222333']]))
        ->assertSessionHasErrors('selectedLocation');
    expect(ColonyRegistration::query()->count())->toBe(0);

    $this->post(route('colonies.store'), colonyApplication())->assertSessionHasNoErrors();
    $this->post(route('colonies.store'), array_replace(colonyApplication([['childDni' => '57123456']]), ['selectedLocation' => 'CAMPO']))
        ->assertSessionHasErrors('selectedLocation');
    ColonySeason::query()->sole()->update(['evita_capacity' => 2]);
    $this->post(route('colonies.store'), colonyApplication())->assertSessionHasErrors('children.0.childDni');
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
                'emergencyPhone' => '3834111111', 'emergencyRelation' => 'Abuela', 'emergencyDni' => '99222333', 'authMedical' => true,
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
        ->missing('renewalDraft.family.emergencyDni')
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
    $reference = $registration->reference;
    unset($application['emergencyDni']);

    $this->patch(route('admin.colonies.update', $registration), $application)
        ->assertSessionHasNoErrors()->assertRedirect(route('admin.colonies.index'));
    expect($registration->refresh()->data['child']['childNeighborhood'])->toBe('Localidad histórica')
        ->and($registration->data['family']['authImage'])->toBeFalse()
        ->and($registration->reference)->toBe($reference);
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

test('staff cannot spoof the assigned venue and manual day overrides survive edits', function () {
    ColonySeason::factory()->acceptingRegistrations()->create();
    $staff = User::factory()->create(['module_permissions' => ['colonies_management' => true]]);
    $application = array_replace(colonyApplication([['childNeighborhood' => 'Piedra Blanca']]), ['selectedLocation' => 'CAMPO']);
    $this->actingAs($staff)->post(route('admin.colonies.store'), $application)->assertSessionHasNoErrors();
    unset($application['selectedLocation']);
    $registration = ColonyRegistration::query()->sole();
    expect($registration->location)->toBe('EVITA')->and($registration->assigned_days)->toBe('MAR-JUE');

    $this->patch(route('admin.colonies.assign', $registration), ['days' => 'MIE-VIE'])
        ->assertSessionHasNoErrors();
    $this->patch(route('admin.colonies.update', $registration), $application)
        ->assertSessionHasNoErrors();
    expect($registration->refresh()->assigned_days)->toBe('MIE-VIE');
});

test('historic attendance is validated and imported without duplicates and appears on the current staff record', function () {
    $previous = ColonyRegistration::factory()->create([
        'year' => 2026, 'child_key' => ColonyRegistrationData::identityKey('57123456'),
    ]);
    $current = ColonyRegistration::factory()->create(['child_key' => $previous->child_key]);
    ColonyAttendance::factory()->for($current)->create(['attended_on' => '2027-01-13']);
    $other = ColonyRegistration::factory()->create(['child_key' => ColonyRegistrationData::identityKey('57222333')]);
    $path = tempnam(sys_get_temp_dir(), 'colonias-asistencia-');

    try {
        file_put_contents($path, "\xEF\xBB\xBFFecha;DNI;Hora;Sede\n5/2/2026;57.123.456;09:42 a.\u{00A0}m.;Club de Campo Municipal\n2026-02-05;57123456;09:43;Campo\n2026-02-06;57123456;;Evita\n2026-02-07;57222333;10:00;Evita\n2027-02-06;57123456;09:00;Evita\n");
        $this->artisan('colonias:importar-asistencias-2026', ['csv' => $path, '--dry-run' => true])
            ->expectsOutputToContain('Importables: 2. Duplicados: 1. Omitidos: 2.')->assertFailed();
        expect($previous->attendances()->count())->toBe(0);

        $this->artisan('colonias:importar-asistencias-2026', ['csv' => $path])
            ->expectsOutputToContain('Importados: 2. Duplicados: 1. Omitidos: 2.')->assertFailed();
        $this->artisan('colonias:importar-asistencias-2026', ['csv' => $path])
            ->expectsOutputToContain('Importados: 0. Duplicados: 3. Omitidos: 2.')->assertFailed();
        expect($previous->attendances()->count())->toBe(2)
            ->and($other->attendances()->count())->toBe(0);

        $this->actingAs(User::factory()->create(['module_permissions' => ['colonies_management' => true]]))
            ->get(route('admin.colonies.edit', $current))
            ->assertInertia(fn (Assert $page) => $page
                ->where('attendanceHistory.0.year', 2027)
                ->where('attendanceHistory.0.visits.0.date', '2027-01-13')
                ->where('attendanceHistory.1.year', 2026)
                ->where('attendanceHistory.1.visits.0.time', '09:42')
                ->where('attendanceHistory.1.visits.0.location', 'CAMPO')
                ->where('attendanceHistory.1.visits.1.time', null));
    } finally {
        unlink($path);
    }
});

test('staff can see categorized care for a participant even when a prior record has no detail', function () {
    $staff = User::factory()->create(['module_permissions' => ['colonies_management' => true]]);
    $registration = ColonyRegistration::factory()->create(['location' => 'EVITA']);
    $data = $registration->data;
    $data['child'] = [
        ...$data['child'],
        'isAllergic' => true,
        'allergyDetails' => 'Alergia de prueba',
        'hasChronicDisease' => true,
        'chronicDiseaseDetails' => '',
        'takesMedication' => false,
        'medicationDetails' => 'Observación anterior',
        'hasInsurance' => true,
        'insuranceDetails' => 'Cobertura de prueba',
    ];
    $registration->update(['data' => $data]);

    $this->actingAs($staff)->get(route('admin.colonies.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('records.0.careNotes.isAllergic', 'Alergia de prueba')
            ->where('records.0.careNotes.hasChronicDisease', '')
            ->missing('records.0.careNotes.takesMedication')
            ->missing('records.0.careNotes.hasInsurance'));

    $csv = $this->get(route('admin.colonies.download', ['view' => 'medical', 'location' => 'EVITA']))
        ->assertDownload('colonias-2027.csv')
        ->streamedContent();

    expect($csv)->toContain('Alergia de prueba', 'Detalle no informado')
        ->not->toContain('Observación anterior', 'Cobertura de prueba');
});

test('staff can print a filtered credential batch and export attendance frequency by venue', function () {
    $staff = User::factory()->create(['module_permissions' => ['colonies_management' => true]]);
    $frequent = ColonyRegistration::factory()->create(['location' => 'EVITA']);
    $absent = ColonyRegistration::factory()->create(['location' => 'EVITA']);
    $atCampo = ColonyRegistration::factory()->create(['location' => 'CAMPO']);

    foreach (['2027-01-20', '2027-01-22', '2027-01-27', '2027-01-29'] as $date) {
        ColonyAttendance::factory()->for($frequent)->create(['attended_on' => $date]);
        ColonyAttendance::factory()->for($atCampo)->create(['attended_on' => $date]);
    }

    $batch = route('admin.colonies.credentials', ['location' => 'EVITA']);
    $this->get($batch)->assertRedirect(route('login'));
    $this->actingAs($staff)->get($batch)->assertInertia(fn (Assert $page) => $page
        ->has('records', 2)
        ->where('records', fn ($rows): bool => collect($rows)->pluck('id')->sort()->values()->all() === [$frequent->id, $absent->id]));

    $report = $this->get(route('admin.colonies.download', ['location' => 'EVITA', 'attendance_frequency' => '4+']));
    $report->assertDownload('colonias-2027.csv');
    $csv = $report->streamedContent();
    expect($csv)->toContain($frequent->data['child']['childDni'])
        ->not->toContain($absent->data['child']['childDni'], $atCampo->data['child']['childDni'], 'Contacto de emergencia');

    $report = $this->get(route('admin.colonies.download', ['attendance_frequency' => '0']));
    $report->assertDownload('colonias-2027.csv');
    expect($report->streamedContent())->toContain($absent->data['child']['childDni'])
        ->not->toContain($frequent->data['child']['childDni'], $atCampo->data['child']['childDni']);
});

test('staff can open registration without a closing date and close it from the panel', function () {
    $this->travelTo(now()->parse('2026-12-03 12:00:00'));
    $this->actingAs(User::factory()->intakeDepartment()->create(['module_permissions' => ['colonies_management' => true]]));
    ColonySeason::factory()->acceptingRegistrations()->create();

    $settings = [
        'enabled' => true,
        'registration_opens' => '2026-12-04',
        'registration_closes' => '',
        'starts_on' => '2027-01-20',
        'ends_on' => '2027-02-10',
        'evita_capacity' => 190,
    ];
    $this->patch(route('admin.colonies.settings'), $settings)->assertSessionHasNoErrors();
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('open', false)->where('dates.registration_closes', null));

    $this->travelTo(now()->parse('2026-12-04 12:00:00'));
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('open', true)
        ->where('locations.EVITA.remaining', 190)
        ->missing('locations.CAMPO'));

    $this->travelTo(now()->parse('2027-02-10 12:00:00'));
    $this->post(route('colonies.store'), colonyApplication())->assertSessionHasNoErrors();
    $this->patch(route('admin.colonies.settings'), [...$settings, 'enabled' => false])->assertSessionHasNoErrors();
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('open', false));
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
    $this->patch(route('admin.colonies.assign', $registration), ['days' => 'MAR-JUE'])->assertSessionHasNoErrors();
    expect($registration->refresh()->assigned_days)->toBe('MAR-JUE');

    $individual = $this->get(route('admin.colonies.edit', $registration));
    $individual->assertInertia(fn (Assert $page) => $page
        ->where('record.reference', $registration->reference)
        ->where('record.days', 'MAR-JUE')
        ->where('record.qr', fn (string $qr): bool => str_starts_with($qr, 'data:image/svg+xml;base64,')));
    $qr = data_get($individual->viewData('page'), 'props.record.qr');

    $this->get(route('admin.colonies.credentials', ['location' => 'EVITA']))
        ->assertInertia(fn (Assert $page) => $page->component('colonies/credentials', false)->has('records', 1)
            ->where('records.0.days', 'MAR-JUE')
            ->where('records.0.qr', $qr));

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

test('the scanner permission can confirm only current attendance from an existing credential', function () {
    $this->travelTo(now()->parse('2027-01-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    $registration = ColonyRegistration::factory()->create();
    $previous = ColonyRegistration::factory()->create(['year' => 2026]);
    $scanner = route('admin.colonies.scanner.index');
    $lookup = route('admin.colonies.scanner.lookup');
    $mark = route('admin.colonies.scanner.store');
    $code = ['qr' => $registration->attendanceQr()];
    $instructor = User::factory()->create(['role' => 'colony_instructor', 'module_permissions' => ['colonies_attendance' => true]]);

    $this->get($scanner)->assertRedirect(route('login'));
    $this->postJson($mark, $code)->assertUnauthorized();
    $this->actingAs(User::factory()->create(['role' => 'colony_instructor']));
    $this->get($scanner)->assertForbidden();
    $this->postJson($lookup, $code)->assertForbidden();
    $this->postJson($mark, $code)->assertForbidden();
    $this->actingAs(User::factory()->create(['role' => 'colony_instructor', 'active' => false, 'module_permissions' => ['colonies_attendance' => true]]))
        ->postJson($mark, $code)->assertForbidden();

    $this->actingAs($instructor);
    $this->get(route('dashboard'))->assertRedirect($scanner);
    $this->get($scanner)->assertInertia(fn (Assert $page) => $page
        ->component('colonies/attendance-scanner', false)
        ->where('date', '2027-01-20')->missing('records'));
    $this->get(route('admin.colonies.index'))->assertForbidden();
    $this->get(route('admin.colonies.edit', $registration))->assertForbidden();
    $this->patch(route('admin.colonies.update', $registration), ['childName' => 'Nombre cambiado'])->assertForbidden();
    $this->patch(route('admin.colonies.operate', $registration), ['action' => 'cancel', 'reason' => 'prueba'])->assertForbidden();
    $this->get(route('admin.colonies.download'))->assertForbidden();
    $this->put(route('admin.colonies.attendance', $registration), ['date' => '2027-01-20', 'present' => false])->assertForbidden();

    $this->postJson($lookup, ['qr' => $previous->attendanceQr()])->assertUnprocessable()->assertJsonValidationErrors('qr');
    $this->postJson($mark, ['qr' => $registration->attendanceQr().'X'])->assertUnprocessable()->assertJsonValidationErrors('qr');
    $this->postJson($lookup, $code)->assertExactJson([
        'id' => $registration->id,
        'otherVenue' => false, 'scheduled' => ColonyOperations::scheduled($registration->assigned_days, '2027-01-20'), 'days' => ColonyRegistrationData::dayLabel($registration->assigned_days),
        'name' => $registration->data['child']['childName'],
        'location' => config('colonies.locations.EVITA'),
        'present' => false,
    ]);
    expect(ColonyAttendance::query()->count())->toBe(0);
    $this->postJson($mark, [...$code, 'date' => '2027-01-19'])->assertOk();
    $this->postJson($mark, $code)->assertOk()->assertJsonPath('message', 'Ya está presente hoy.');
    $this->postJson($lookup, $code)->assertJsonPath('present', true);
    $attendance = $registration->attendances()->sole();
    expect($attendance->attended_on->toDateString())->toBe('2027-01-20')
        ->and($attendance->recorded_by)->toBe($instructor->id);

    $this->travelTo(now()->parse('2027-03-01 12:00:00'));
    $this->get($scanner)->assertInertia(fn (Assert $page) => $page->where('date', '2027-03-01'));
    $this->postJson($mark, [...$code, 'expectedDate' => '2027-01-20'])->assertUnprocessable()->assertJsonValidationErrors('expectedDate');
    $this->postJson($mark, $code)->assertOk();
    expect($registration->attendances()->count())->toBe(2);
});

test('colony attendance finds confirmed participants by name before opening and respects venue permissions', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    $data = ['child' => ['childName' => 'María Núñez', 'childDni' => '57444333']];
    $match = ColonyRegistration::factory()->create(['data' => $data, 'child_key' => ColonyRegistrationData::identityKey('57444333')]);
    $other = ColonyRegistration::factory()->create(['data' => $data, 'location' => 'CAMPO']);
    ColonyRegistration::factory()->create(['data' => $data, 'status' => 'waiting']);
    ColonyRegistration::factory()->create(['data' => $data, 'year' => 2026]);
    $operator = User::factory()->create(['module_permissions' => ['colonies_evita' => true]]);
    $this->actingAs($operator);

    $this->postJson(route('admin.colonies.scanner.search'), ['name' => 'nunez maria'])->assertOk()->assertExactJson([
        'matches' => [['id' => $match->id, 'name' => 'María Núñez', 'detail' => 'Polideportivo Evita · DNI termina en 333']],
        'more' => false,
    ]);
    $lookup = route('admin.colonies.scanner.lookup');
    $this->postJson($lookup, ['qr' => '57.444.333'])->assertOk()->assertJsonPath('name', 'María Núñez');
    $this->postJson($lookup, ['id' => $other->id])->assertUnprocessable();
    $this->postJson($lookup, ['id' => $match->id])->assertOk()->assertJsonPath('present', false);
    $this->postJson(route('admin.colonies.scanner.store'), ['id' => $match->id, 'expectedDate' => '2026-12-20'])->assertOk();
    expect($match->attendances()->sole()->recorded_by)->toBe($operator->id);
});

test('the colony form stores its published answers and a pause blocks new registrations', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    $catalog = app(ProcedureCatalog::class);
    $id = (string) Str::uuid();
    $settings = ['revision' => 1, 'status' => 'published', 'featured' => true, 'position' => 10, 'publish_fields' => true];
    $catalog->update('colonias', [...$settings, 'fields' => [['id' => $id, 'label' => 'Observación', 'kind' => 'text', 'required' => true]]]);
    $data = [...colonyApplication(), 'procedureFormVersion' => 2];

    $this->post(route('colonies.store'), $data)->assertSessionHasErrors('answers.'.$id);
    $this->post(route('colonies.store'), [...$data, 'answers' => [$id => 'Dato complementario']])->assertSessionHasNoErrors();

    $catalog->update('colonias', [...$settings, 'revision' => 2, 'status' => 'paused', 'fields' => []]);
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('open', false)->where('receipt.children.0', 'Participante de prueba'));
    $this->post(route('colonies.store'), $data)->assertForbidden();

    $snapshot = ColonyRegistration::query()->sole()->data['portalForm'];
    expect($snapshot['version'])->toBe(2)->and($snapshot['answers'][$id])->toBe('Dato complementario');
});

test('verified guardians can reopen current family receipts after the session and registration window end', function () {
    config(['colonies.require_citizen_identity' => true]);
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    $season = ColonySeason::factory()->acceptingRegistrations()->create();
    $tutor = User::factory()->create(['role' => 'citizen', 'dni' => '32111222']);
    $other = User::factory()->create(['role' => 'citizen', 'dni' => '32111223']);
    $identity = ['citizen_identity' => ['user_id' => $tutor->id, 'dni' => $tutor->dni]];
    $this->actingAs($tutor)->withSession($identity)->post(route('colonies.store'), colonyApplication([
        ['isAllergic' => true, 'allergyDetails' => 'Dato reservado'],
        ['childDni' => '57222333', 'childName' => 'Segundo participante'],
    ]))->assertSessionHasNoErrors()->assertRedirectToRoute('colonies.index');

    $reference = ColonyRegistration::query()->firstOrFail()->reference;
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->where('receipt.reference', $reference));
    $this->flushSession();
    $this->actingAs($tutor)->withSession($identity)->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('receipt', null)->has('previousParticipants', 0)
        ->has('currentReceipts', 1)->where('currentReceipts.0.reference', $reference)
        ->where('currentReceipts.0.location', 'Polideportivo Evita')
        ->where('currentReceipts.0.children', ['Participante de prueba', 'Segundo participante'])
        ->where('currentReceipts.0.days.0', 'Miércoles y viernes')
        ->has('currentReceipts.0', 5)->where('currentReceipts.0.participants.0.status', 'confirmed'));

    $this->post(route('colonies.store'), colonyApplication([['childDni' => '57333444', 'childName' => 'Tercer participante']]))
        ->assertSessionHasNoErrors();
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->has('currentReceipts', 2)->where('currentReceipts.0.children', ['Tercer participante'])
        ->where('currentReceipts.1.reference', $reference));
    $season->update(['enabled' => false]);
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('open', false)->where('currentReceipts.1.reference', $reference));
    $this->withSession(['colonies.receipt' => ['reference' => $reference]]);
    $this->actingAs($other)->withSession(['citizen_identity' => ['user_id' => $other->id, 'dni' => $other->dni]])
        ->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->has('currentReceipts', 0)->where('receipt', null));
    $this->flushSession();
    $this->actingAs($tutor)->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page->has('currentReceipts', 0)->where('receipt', null));
});

test('season settings allocate siblings by child locality and enforce each capacity atomically', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    $season = ColonySeason::factory()->acceptingRegistrations()->create();
    $staff = User::factory()->create(['module_permissions' => ['colonies_management' => true]]);
    $rules = $season->assignments();
    expect($rules['La Falda']['days'])->toBe('MIE-VIE')->and($rules['Piedra Blanca']['days'])->toBe('MAR-JUE');
    $rules['Piedra Blanca'] = ['location' => 'CAMPO', 'days' => 'LXV'];
    $settings = ['enabled' => true, 'registration_opens' => '2026-12-15', 'registration_closes' => '2027-01-10', 'starts_on' => '2027-01-20', 'ends_on' => '2027-02-15', 'evita_capacity' => 3, 'campo_capacity' => 1, 'locality_assignments' => $rules];
    $url = route('admin.colonies.settings');
    $this->actingAs($staff)->patch($url, $settings)->assertSessionHasNoErrors();
    $this->get(route('colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('locations.CAMPO.remaining', 1)
        ->where('locations.CAMPO.schedules.Piedra Blanca', 'Lunes, Miércoles y Viernes'));
    $family = colonyApplication([[], ['childNeighborhood' => 'Piedra Blanca', 'childDni' => '57222333']]);
    $this->post(route('colonies.store'), $family)->assertSessionHasNoErrors()->assertSessionHas('colonies.receipt', fn (array $receipt): bool => count($receipt['children']) === 2 && str_contains($receipt['days'][1], 'Club de Campo'));
    expect(ColonyRegistration::query()->orderBy('id')->pluck('assigned_days', 'location')->all())->toBe(['EVITA' => 'MIE-VIE', 'CAMPO' => 'LXV']);
    $this->get(route('admin.colonies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('season.campo_capacity', 1)
        ->where('season.locality_assignments.Piedra Blanca.location', 'CAMPO')
        ->where('days.LXV', 'Lunes, Miércoles y Viernes'));
    $this->get(route('admin.colonies.credentials', ['location' => 'CAMPO', 'days' => 'LXV']))
        ->assertInertia(fn (Assert $page) => $page->has('records', 1)->where('records.0.dayLabel', 'Lunes, Miércoles y Viernes'));
    $this->post(route('admin.colonies.store'), colonyApplication([['childDni' => '57222336', 'childNeighborhood' => 'Piedra Blanca']]))->assertSessionHasErrors('selectedLocation');
    $this->post(route('colonies.store'), colonyApplication([['childDni' => '57222334'], ['childDni' => '57222335', 'childNeighborhood' => 'Piedra Blanca']]))->assertSessionHasErrors('selectedLocation');
    expect(ColonyRegistration::count())->toBe(2);
    $this->patch($url, [...$settings, 'campo_capacity' => 0])->assertSessionHasErrors('campo_capacity');
    $settings['locality_assignments']['Piedra Blanca']['days'] = 'INVALID';
    $this->patch($url, $settings)->assertSessionHasErrors('locality_assignments.Piedra Blanca.days');
    unset($settings['locality_assignments']['Piedra Blanca']);
    $this->patch($url, $settings)->assertSessionHasErrors('locality_assignments');
    $settings['locality_assignments'] = $season->assignments();
    $this->patch($url, $settings)->assertSessionHasNoErrors();
    $record = ColonyRegistration::where('location', 'CAMPO')->sole();
    $this->patch(route('admin.colonies.update', $record), colonyApplication([$family['children'][1]]))->assertSessionHasNoErrors();
    expect($record->refresh()->location)->toBe('CAMPO')->and($record->assigned_days)->toBe('LXV');
});

test('teachers see every current roster and scan either venue while coordination and medical access remain scoped', function () {
    $this->travelTo(now()->parse('2027-01-20 12:00:00'));
    ColonySeason::factory()->acceptingRegistrations()->create();
    $evita = ColonyRegistration::factory()->create();
    $campo = ColonyRegistration::factory()->create(['location' => 'CAMPO', 'assigned_days' => 'MAR-JUE', 'child_key' => ColonyRegistrationData::identityKey('57444444')]);
    ColonyRegistration::factory()->create(['status' => 'waiting']);
    $teacher = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_teacher' => true]]);
    $venue = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_evita' => true]]);
    $health = User::factory()->create(['role' => 'staff', 'module_permissions' => ['colonies_health' => true]]);
    $roster = route('admin.colonies.roster');
    $action = route('admin.colonies.operate', $campo);
    $this->actingAs($teacher)->get($roster)->assertInertia(fn (Assert $page) => $page->component('colonies/operations', false)->has('rows', 2)->where('rows.1.venue', 'CAMPO')->missing('rows.0.notes')->missing('rows.0.phone')->where('scan', true)->has('events', 0));
    $this->patch($action, ['action' => 'cancel', 'reason' => 'prueba'])->assertForbidden();
    $this->postJson(route('admin.colonies.scanner.lookup'), ['qr' => '57444444', 'venue' => 'EVITA'])->assertOk()->assertJsonPath('scheduled', false)->assertJsonPath('otherVenue', true);
    foreach ([$evita, $campo] as $r) {
        $this->postJson(route('admin.colonies.scanner.store'), ['qr' => $r->attendanceQr()])->assertOk();
    }
    $this->actingAs($venue)->get($roster)->assertInertia(fn (Assert $page) => $page->has('rows', 2)->missing('venues.CAMPO')->missing('rows.0.notes'));
    $this->patch($action, ['action' => 'cancel', 'reason' => 'prueba'])->assertForbidden();
    $this->postJson(route('admin.colonies.scanner.store'), ['qr' => $campo->attendanceQr()])->assertUnprocessable();
    $this->actingAs($health)->get($roster)->assertInertia(fn (Assert $page) => $page->has('rows', 2)->has('rows.0.notes')->has('rows.0.emergencyPhone')->where('scan', false));
    $this->actingAs(User::factory()->create(['module_permissions' => ['colonies_management' => true]]))->patch($action, ['action' => 'move', 'venue' => 'EVITA', 'days' => 'LXV'])->assertSessionHasNoErrors();
    $this->patch($action, ['action' => 'group', 'teacher' => $teacher->id, 'team' => 'Azul'])->assertSessionHasNoErrors();
    expect($campo->refresh()->team)->toBe('Azul')->and($campo->location)->toBe('EVITA')->and($campo->teacher_id)->toBe($teacher->id);
    $this->get($roster)->assertInertia(fn (Assert $page) => $page->has('events', 4)->where('events.0.action', 'Asignación de grupo')->where('rows.1.scheduled', true));
});

test('daily seats, overlapping days and queue order apply to changes and cancellations', function () {
    $this->travelTo(now()->parse('2026-12-20 12:00:00'));
    $season = ColonySeason::factory()->acceptingRegistrations()->create();
    $settings = ['enabled' => true, 'registration_opens' => '2026-12-15', 'registration_closes' => '2027-01-10', 'starts_on' => '2027-01-20', 'ends_on' => '2027-02-15', 'evita_capacity' => 1, 'campo_capacity' => 1, 'venue_options' => ['EVITA' => ['daily' => true, 'hours' => '9 a 12'], 'CAMPO' => ['daily' => false]]];
    $staff = User::factory()->create(['module_permissions' => ['colonies_management' => true]]);
    $this->actingAs($staff)->patch(route('admin.colonies.settings'), $settings)->assertSessionHasNoErrors();
    $this->post(route('colonies.store'), colonyApplication([[], ['childDni' => '57222333', 'childNeighborhood' => 'Piedra Blanca']]))->assertSessionHasNoErrors();
    $this->post(route('colonies.store'), [...colonyApplication([['childDni' => '57222334'], ['childDni' => '57222335']]), 'acceptWaitlist' => true])->assertSessionHasNoErrors();
    [$a,$b,$c,$d] = ColonyRegistration::orderBy('id')->get();
    expect($c->status)->toBe('waiting')->and($d->status)->toBe('waiting');
    $this->get(route('admin.colonies.index'))->assertInertia(fn (Assert $p) => $p->has('records', 2));
    $this->patch(route('admin.colonies.assign', $b), ['days' => 'LXV'])->assertSessionHasErrors('action');
    $this->patch(route('admin.colonies.operate', $c), ['action' => 'promote'])->assertSessionHasErrors('action');
    $this->patch(route('admin.colonies.operate', $a), ['action' => 'cancel', 'reason' => 'Solicitud familiar'])->assertSessionHasNoErrors();
    $this->post(route('colonies.store'), colonyApplication([['childDni' => '57222336']]))->assertSessionHasErrors('selectedLocation');
    $this->patch(route('admin.colonies.operate', $d), ['action' => 'promote'])->assertSessionHasErrors('action');
    $this->patch(route('admin.colonies.operate', $c), ['action' => 'promote'])->assertSessionHasNoErrors();
    expect($c->refresh()->status)->toBe('confirmed')->and($a->refresh()->status)->toBe('cancelled');
    $this->travelTo(now()->parse('2027-01-20 12:00:00'));
    foreach ([$a, $d] as $inactive) {
        $this->postJson(route('admin.colonies.scanner.store'), ['qr' => $inactive->attendanceQr()])->assertUnprocessable();
    }
});

test('verified families download only their own confirmed credential and control emergency contact and withdrawal', function () {
    config(['colonies.require_citizen_identity' => true]);
    ColonySeason::factory()->acceptingRegistrations()->create();
    $owner = User::factory()->create(['role' => 'citizen', 'dni' => '32111222']);
    $other = User::factory()->create(['role' => 'citizen', 'dni' => '32111223']);
    $record = ColonyRegistration::factory()->create(['guardian_key' => ColonyRegistrationData::identityKey($owner->dni)]);
    $credential = route('colonies.credential', $record);
    $family = route('colonies.family', $record);
    $this->actingAs($other)->withSession(['citizen_identity' => ['user_id' => $other->id, 'dni' => $other->dni]])->get($credential)->assertForbidden();
    $this->patch($family, ['action' => 'cancel', 'reason' => 'test'])->assertForbidden();
    $this->actingAs($owner)->withSession(['citizen_identity' => ['user_id' => $owner->id, 'dni' => $owner->dni]])->get($credential)->assertOk()->assertDownload()->assertSee('image/svg+xml', false);
    $this->patch($family, ['action' => 'contact', 'emergencyName' => 'Contacto nuevo', 'emergencyDni' => '32222333', 'emergencyRelation' => 'Tía', 'emergencyPhone' => '3834567890'])->assertSessionHasNoErrors();
    expect($record->refresh()->data['family']['emergencyPhone'])->toBe('3834567890');
    $this->patch($family, ['action' => 'cancel', 'reason' => 'Viaje'])->assertSessionHasNoErrors();
    $this->get($credential)->assertNotFound();
    expect($record->refresh()->status)->toBe('cancelled');
    $admin = User::factory()->create(['module_permissions' => ['colonies_management' => true]]);
    $this->actingAs($admin)->patch(route('admin.colonies.operate', $record), ['action' => 'restore'])->assertSessionHasNoErrors();
    expect($record->refresh()->status)->toBe('confirmed');
});

test('administrators search the previous roster and renew one verified participant using current rules', function () {
    $season = ColonySeason::factory()->acceptingRegistrations()->create();
    $rules = $season->assignments();
    $rules['San Antonio'] = ['location' => 'CAMPO', 'days' => 'LXV'];
    $season->update(['locality_assignments' => $rules]);
    $application = colonyApplication();
    $previous = ColonyRegistration::factory()->create(['year' => 2026, 'child_key' => ColonyRegistrationData::identityKey('57123456'), 'guardian_key' => ColonyRegistrationData::identityKey('32111222'), 'data' => ['child' => [...$application['children'][0], 'childName' => 'José Núñez', 'isAllergic' => true, 'allergyDetails' => 'Reservado'], 'family' => ['guardianName' => 'María Silva', 'guardianDni' => '32111222', 'authImage' => true, 'authMedical' => true]]]);
    ColonyRegistration::factory()->create(['year' => 2026, 'status' => 'cancelled', 'guardian_key' => $previous->guardian_key]);
    $search = route('admin.colonies.search-previous');
    $start = route('admin.colonies.renew', $previous->id);
    $this->actingAs(User::factory()->create(['module_permissions' => ['colonies_teacher' => true]]));
    $this->get(route('admin.colonies.renewals'))->assertForbidden();
    $this->postJson($search, ['term' => 'Nunez'])->assertForbidden();
    $this->get($start)->assertForbidden();

    $this->actingAs(User::factory()->create(['module_permissions' => ['colonies_management' => true]]));
    $this->get(route('admin.colonies.renewals'))->assertInertia(fn (Assert $page) => $page->component('colonies/renewals', false)->where('total', 1)->missing('records'));
    $this->postJson($search, ['term' => '57'])->assertUnprocessable();
    foreach (['NUNEZ Jose', 'maria', '57.123.456', '32111222'] as $term) {
        $this->postJson($search, ['term' => $term])->assertOk()->assertJsonCount(1, 'matches')->assertJsonPath('matches.0.id', $previous->id)->assertJsonPath('matches.0.status', null)->assertDontSee('Reservado');
    }
    $this->get($start)->assertInertia(fn (Assert $page) => $page->component('colonies/staff-form', false)->where('record', null)->where('renewal.child.allergyDetails', 'Reservado')->where('enrollmentLocations.CAMPO.availability.San Antonio', 40)->missing('renewal.family.authMedical')->missing('renewal.family.authImage'));
    $store = route('admin.colonies.store');
    $this->post($store, [...colonyApplication([['childDni' => '57999000']]), 'renewalRegistration' => $previous->id])->assertSessionHasErrors('renewalRegistration');
    $this->post($store, [...colonyApplication([[], ['childDni' => '57999000']]), 'renewalRegistration' => $previous->id])->assertSessionHasErrors('children');
    $payload = [...$application, 'renewalRegistration' => $previous->id];
    $this->post($store, $payload)->assertSessionHasNoErrors();
    $current = ColonyRegistration::where('year', 2027)->sole();
    expect($current->source)->toBe('renewal')->and($current->assigned_days)->toBe('LXV')->and($current->location)->toBe('CAMPO')
        ->and($previous->fresh()->data['child']['childName'])->toBe('José Núñez');
    $this->get($start)->assertRedirect(route('admin.colonies.roster', ['ficha' => $current->id]));
    $this->get(route('admin.colonies.renew', $current->id))->assertNotFound();
    $this->post($store, $payload)->assertSessionHasErrors('children.0.childDni');
    foreach (['confirmed', 'waiting', 'cancelled'] as $status) {
        $current->update(['status' => $status]);
        $this->postJson($search, ['term' => 'Nunez'])->assertJsonPath('matches.0.status', $status)->assertJsonPath('matches.0.currentId', $current->id);
    }
});
