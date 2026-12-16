import test from 'node:test';
import assert from 'node:assert/strict';
import {
    findServices,
    searchAliases,
} from '../../resources/js/lib/citizen-search.ts';
const services = [
    {
        title: 'Alumbrado público',
        href: '/luz',
        group: 'Reclamos',
        terms: 'quemó foco',
    },
    {
        title: 'Retiro de residuos',
        href: '/retiro',
        group: 'Servicios',
        terms: searchAliases['retiro-residuos-domicilio'],
    },
    {
        title: 'Talleres municipales',
        href: '/talleres',
        group: 'Inscripciones',
    },
];
test('interpreta frases, acentos y alias de Mesa de Entrada', () => {
    assert.deepEqual(findServices(services, 'se quemo un FOCO'), [services[0]]);
    assert.deepEqual(findServices(services, 'retirar basura'), [services[1]]);
});
test('acepta un error y evita resultados sin relación', () => {
    assert.deepEqual(findServices(services, 'tallearEs'), [services[2]]);
    assert.deepEqual(findServices(services, 'alumbrodo'), [services[0]]);
    assert.deepEqual(findServices(services, '  '), []);
    assert.deepEqual(findServices(services, 'talleres inexistentes'), []);
});
