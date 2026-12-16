import type { Workshop } from './types';

function normalize(value: string) {
    return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function matchesWorkshop(w: Workshop, search: string) {
    const text = normalize(
        [w.name, w.venue, w.instructor, w.schedule].join(' '),
    );

    return normalize(search.trim())
        .split(/\s+/)
        .every((word) => text.includes(word));
}

export function acceptsAge(w: Workshop, age: number) {
    return age >= w.min_age && age <= (w.max_age ?? 120);
}

export function unavailable(w: Workshop, registered: number[] = []) {
    if (registered.includes(w.id)) {
        return 'Ya inscripto';
    }

    if (!w.open) {
        return 'Inscripción cerrada';
    }

    if (
        w.forced_full ||
        (w.capacity !== null && w.registrations_count >= w.capacity)
    ) {
        return 'Cupo completo';
    }

    return null;
}

export function availabilityOrder(a: Workshop, b: Workshop) {
    return (
        Number(Boolean(unavailable(a))) - Number(Boolean(unavailable(b))) ||
        a.name.localeCompare(b.name, 'es')
    );
}
