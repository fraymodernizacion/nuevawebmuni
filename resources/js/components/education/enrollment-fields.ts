export function fieldName(path: string) {
    const [root, ...keys] = path.split('.');

    return root + keys.map((key) => '[' + key + ']').join('');
}

export function enrollmentSummary(data: FormData) {
    const labels = [
        ['Alumno', 'student_name', 'contact[student][name]'],
        ['DNI del alumno', 'student_dni'],
        ['Tutor principal', 'contact[guardian][name]'],
        ['Teléfono', 'guardian_phone', 'contact[guardian][phone]'],
        ['Segundo tutor', 'contact[alternate_guardian][name]'],
        ['Libre Deuda', 'debt'],
        ['Comprobante de pago', 'payment'],
    ];

    return labels.flatMap(([label, ...keys]) => {
        const item = keys.map((key) => data.get(key)).find(Boolean);
        const value = typeof item === 'string' ? item.trim() : item?.name;

        return value ? [{ label, value }] : [];
    });
}
