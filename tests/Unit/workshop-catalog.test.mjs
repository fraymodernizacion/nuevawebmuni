import assert from 'node:assert/strict';
import test from 'node:test';
import {
    acceptsAge,
    availabilityOrder,
    matchesWorkshop,
    unavailable,
} from '../../resources/js/pages/workshops/catalog.ts';

const workshop = {
    id: 32,
    name: 'BÁSQUET',
    venue: 'Polideportivo Evita',
    instructor: 'María',
    schedule: 'Jueves',
    min_age: 6,
    max_age: 12,
    capacity: 10,
    registrations_count: 9,
    open: true,
    forced_full: false,
};

test('combines search terms across fields and ignores accents', () => {
    assert.ok(matchesWorkshop(workshop, ' jueves basquet   maria EVITA '));
    assert.ok(!matchesWorkshop(workshop, 'basquet lunes'));
});

test('checks inclusive age limits and open-ended workshops', () => {
    assert.deepEqual(
        [5, 6, 12, 13].map((age) => acceptsAge(workshop, age)),
        [false, true, true, false],
    );
    assert.ok(acceptsAge({ ...workshop, max_age: null }, 35));
});

test('prioritizes available options and prevents duplicate selection', () => {
    const full = { ...workshop, name: 'Arte', registrations_count: 10 };
    assert.equal(unavailable(workshop), null);
    assert.equal(unavailable(workshop, [32]), 'Ya inscripto');
    assert.equal(unavailable(full), 'Cupo completo');
    assert.equal(
        unavailable({ ...workshop, capacity: null, forced_full: true }),
        'Cupo completo',
    );
    assert.equal(
        unavailable({ ...workshop, open: false }),
        'Inscripción cerrada',
    );
    assert.equal([full, workshop].sort(availabilityOrder)[0], workshop);
});

test('fits multi-line workshop credential content without losing long words', async () => {
    const { linesForCard } =
        await import('../../resources/js/components/workshops/credential.ts');
    const fits = (line) => line.length <= 10;
    assert.deepEqual(linesForCard('  José María\nLópez  ', fits), [
        'José María',
        'López',
    ]);
    const long = 'Polideportivo'.repeat(15);
    const lines = linesForCard(long, fits);
    assert.ok(lines.every(fits));
    assert.equal(lines.join(''), long);
});
