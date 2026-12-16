export const searchAliases: Record<string, string> = {
    'que-bien-te-veo': 'lentes anteojos gafas receta oftalmológica',
    'prestamo-ortopedia': 'silla de ruedas muletas andador bastón',
    'retiro-residuos-domicilio':
        'recolección basura retirar basura domiciliaria',
    'desmalezado-limpieza': 'cortar pasto sacar yuyos limpiar terreno',
    'poda-cerca-cables': 'ramas sobre cables árbol en luminaria',
    'modulo-alimentario': 'ayuda alimentaria bolsón de alimentos mercadería',
    'castracion-domiciliaria': 'castrar esterilizar perro gato mascota',
    'exencion-tasas': 'exención descuento en impuestos municipales',
    'charla-ambiente': 'charla para la escuela escolar',
    'charlas-alimentacion': 'charla para la escuela escolar',
    'emociones-bullying': 'charla para la escuela escolar',
};

const stopWords = new Set(
    'a al como con de del el en es la las lo los me mi necesito para pedir por puedo que quiero se tengo un una y'.split(
        ' ',
    ),
);

export function searchTerms(query: string): string[] {
    const words = normalize(query).split(' ').filter(Boolean);
    const meaningful = words.filter((word) => !stopWords.has(word));

    return meaningful.length ? meaningful : words;
}

export function normalize(text: string): string {
    return text
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

export type SearchEntry = {
    title: string;
    href: string;
    group: string;
    terms?: string;
};

function closeWord(term: string, word: string) {
    if (term.length < 5 || Math.abs(term.length - word.length) > 1) {
        return false;
    }

    let i = 0,
        j = 0,
        changed = false;

    while (i < term.length && j < word.length) {
        if (term[i] === word[j]) {
            i++;
            j++;
            continue;
        }

        if (changed) {
            return false;
        }

        changed = true;

        if (term.length >= word.length) {
            i++;
        }

        if (word.length >= term.length) {
            j++;
        }
    }

    return !changed || (i === term.length && j === word.length);
}

export function findServices(entries: SearchEntry[], query: string) {
    const words = searchTerms(query);

    if (!words.length) {
        return [];
    }

    return entries
        .map((item) => {
            const title = normalize(item.title);
            const target = normalize(
                [item.title, item.group, item.terms].join(' '),
            ).split(' ');
            let score = 0;

            for (const term of words) {
                if (title.includes(term)) {
                    score += 5;
                } else if (target.some((word) => word.startsWith(term))) {
                    score += 3;
                } else if (target.some((word) => closeWord(term, word))) {
                    score++;
                } else {
                    return null;
                }
            }

            return { item, score };
        })
        .filter((match) => match !== null)
        .sort((a, b) => b.score - a.score)
        .map((match) => match.item);
}
