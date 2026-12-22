import type { Workshop } from '@/pages/workshops/types';

export type Credential = {
    name: string;
    workshops: Pick<Workshop, 'id' | 'name' | 'venue' | 'schedule'>[];
    qr: string;
};

export function linesForCard(text: string, fits: (line: string) => boolean) {
    const lines: string[] = [];
    let line = '';

    for (const word of text.trim().split(/\s+/u)) {
        const next = line ? line + ' ' + word : word;

        if (fits(next)) {
            line = next;
            continue;
        }

        if (line) {
            lines.push(line);
            line = '';
        }

        for (const letter of word) {
            if (line && !fits(line + letter)) {
                lines.push(line);
                line = '';
            }

            line += letter;
        }
    }

    if (line) {
        lines.push(line);
    }

    return lines;
}

export async function credentialImage({
    name,
    qr,
}: Pick<Credential, 'name' | 'qr'>) {
    const image = new Image();
    image.src = qr;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
        throw new Error('Canvas unavailable');
    }

    const sections = [
        { text: name, font: 'bold 46px Arial', step: 56 },
        {
            text: 'Credencial única de asistencia',
            font: 'bold 36px Arial',
            step: 46,
        },
        {
            text: 'Presentá este QR en todos tus talleres.',
            font: '32px Arial',
            step: 42,
        },
    ].map((section) => {
        ctx.font = section.font;

        return {
            ...section,
            lines: linesForCard(
                section.text,
                (line) => ctx.measureText(line).width <= 856,
            ),
        };
    });
    canvas.height =
        820 +
        sections.reduce(
            (height, s) => height + s.lines.length * s.step + 22,
            0,
        );
    const pine = '#103e35';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = pine;
    ctx.fillRect(0, 0, 960, 160);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f0bc62';
    ctx.font = 'bold 32px Arial';
    ctx.fillText('MUNICIPALIDAD DE FRAY MAMERTO ESQUIÚ', 480, 59);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 50px Arial';
    ctx.fillText('Talleres Municipales', 480, 124);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 192, 180, 576, 576);
    ctx.fillStyle = pine;
    ctx.textBaseline = 'top';
    let y = 762;

    for (const section of sections) {
        ctx.font = section.font;

        for (const line of section.lines) {
            ctx.fillText(line, 480, y);
            y += section.step;
        }

        y += 22;
    }

    ctx.fillStyle = '#f0bc62';
    ctx.fillRect(0, canvas.height - 14, 960, 14);
    const filename =
        'credencial-talleres-' +
        name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 64) +
        '.png';

    return { filename, src: canvas.toDataURL('image/png') };
}
