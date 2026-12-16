import assert from 'node:assert/strict';
import test from 'node:test';
import {
    enrollmentSummary,
    fieldName,
} from '../../resources/js/components/education/enrollment-fields.ts';

test('directs nested validation errors to the corresponding field', () => {
    assert.equal(
        fieldName('contact.alternate_guardian.email'),
        'contact[alternate_guardian][email]',
    );
    assert.equal(fieldName('answers.locality'), 'answers[locality]');
    assert.equal(fieldName('debt'), 'debt');
});

test('summarizes a family pre-enrollment with the correct file and second guardian', () => {
    const data = new FormData();
    data.set('contact[student][name]', 'Ana');
    data.set('contact[alternate_guardian][name]', 'Sol');
    data.set('debt', new File(['example'], 'libre-deuda.pdf'));
    assert.deepEqual(
        enrollmentSummary(data).map((field) => field.value),
        ['Ana', 'Sol', 'libre-deuda.pdf'],
    );
});

test('uses the in-person student and phone fields and omits an empty payment file', () => {
    const data = new FormData();
    data.set('student_name', 'Estudiante');
    data.set('guardian_phone', '3830000000');
    data.set('payment', new File([], ''));
    assert.deepEqual(
        enrollmentSummary(data).map((field) => field.value),
        ['Estudiante', '3830000000'],
    );
});
