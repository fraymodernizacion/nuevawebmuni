import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import type { PDFFont, PDFPage } from 'pdf-lib';
import type { ComponentProps } from 'react';
import type CredentialCard from '@/components/colonies/credential-card';
import { ageGroup } from '@/components/colonies/credential-card';

type Credential = ComponentProps<typeof CredentialCard>['record'];
type PdfTable = {
    title?: string;
    rows: (string | number)[][];
};
type Column = { label: string; width: number };
type TextStyle = { font: PDFFont; size: number };

const mm = (value: number) => (value * 72) / 25.4;
const a4: [number, number] = [mm(210), mm(297)];
const margin = mm(12);
const navy = rgb(0.06, 0.19, 0.31);
const ink = rgb(0.09, 0.14, 0.2);
const pale = rgb(0.94, 0.96, 0.98);
const border = rgb(0.71, 0.76, 0.81);
const white = rgb(1, 1, 1);

function printable(value: string | number, font: PDFFont): string {
    const supported = new Set(font.getCharacterSet());

    return [...String(value).normalize('NFC').replace(/\s+/gu, ' ')]
        .map((char) => {
            if (supported.has(char.codePointAt(0)!)) {
                return char;
            }

            const replacement = char.normalize('NFKD').replace(/\p{M}/gu, '');
            return replacement &&
                [...replacement].every((part) =>
                    supported.has(part.codePointAt(0)!),
                )
                ? replacement
                : '?';
        })
        .join('')
        .trim();
}

function wrap(value: string, width: number, { font, size }: TextStyle) {
    const lines: string[] = [];
    let line = '';
    for (const word of value.split(' ')) {
        const combined = line ? line + ' ' + word : word;
        if (font.widthOfTextAtSize(combined, size) <= width) {
            line = combined;
            continue;
        }
        if (line) {
            lines.push(line);
            line = '';
        }
        for (const character of word) {
            if (
                line &&
                font.widthOfTextAtSize(line + character, size) > width
            ) {
                lines.push(line);
                line = '';
            }
            line += character;
        }
    }
    return [...lines, line];
}

function fit(
    value: string | number,
    width: number,
    maxLines: number,
    style: TextStyle,
) {
    const text = printable(value, style.font);
    let size = style.size;
    let lines = wrap(text, width, { ...style, size });
    while (lines.length > maxLines) {
        size *= 0.92;
        lines = wrap(text, width, { ...style, size });
    }
    return { lines, size, font: style.font };
}

function fittedText(
    page: PDFPage,
    value: string | number,
    x: number,
    top: number,
    width: number,
    maxLines: number,
    style: TextStyle,
) {
    const { lines, size, font } = fit(value, width, maxLines, style);
    const leading = size + 2;
    lines.forEach((text, index) => {
        page.drawText(text, {
            x,
            y: top - size - index * leading,
            size,
            font,
            color: ink,
        });
    });
    return lines.length * leading;
}

async function qrPng(source: string) {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('No se puede renderizar el QR.');
    }
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 320, 320);
    context.drawImage(image, 0, 0, 320, 320);
    return canvas.toDataURL('image/png');
}

export async function credentialPdf(
    records: Credential[],
    locations: Record<string, string>,
    year: number,
): Promise<Uint8Array> {
    const document = await PDFDocument.create();
    document.setTitle('Credenciales de Colonias ' + year);
    const regular = await document.embedFont(StandardFonts.Helvetica);
    const bold = await document.embedFont(StandardFonts.HelveticaBold);
    const logoResponse = await fetch('/assets/optimized/fme-04.png').catch(
        () => null,
    );
    const logo = logoResponse?.ok
        ? await document
              .embedPng(await logoResponse.arrayBuffer())
              .catch(() => null)
        : null;
    const cardWidth = mm(90);
    const cardHeight = mm(60);
    const gap = mm(4);
    const left = (a4[0] - cardWidth * 2 - gap) / 2;
    const padding = 8;
    let page: PDFPage | undefined;

    for (const [index, record] of records.entries()) {
        const slot = index % 8;
        if (slot === 0) {
            page = document.addPage(a4);
        }
        const cardPage = page!;
        const x = left + (slot % 2) * (cardWidth + gap);
        const top = a4[1] - margin - Math.floor(slot / 2) * (cardHeight + gap);
        const bottom = top - cardHeight;
        const headerHeight = 30;
        const footerHeight = 46;
        const right = x + cardWidth;
        cardPage.drawRectangle({
            x,
            y: bottom,
            width: cardWidth,
            height: cardHeight,
            color: white,
        });
        cardPage.drawRectangle({
            x,
            y: top - headerHeight,
            width: cardWidth,
            height: headerHeight,
            color: record.location === 'CAMPO' ? rgb(0.55, 0.22, 0.08) : navy,
        });
        cardPage.drawText('Municipalidad de Fray Mamerto Esquiú', {
            x: x + padding,
            y: top - 11,
            font: regular,
            size: 7.5,
            color: white,
        });
        cardPage.drawText('Colonias de Verano ' + year, {
            x: x + padding,
            y: top - 23,
            font: bold,
            size: 10,
            color: white,
        });
        if (logo) {
            const scaled = logo.scaleToFit(22, 20);
            cardPage.drawRectangle({
                x: right - 31,
                y: top - 26,
                width: 25,
                height: 22,
                color: white,
            });
            cardPage.drawImage(logo, {
                x: right - 18.5 - scaled.width / 2,
                y: top - 15 - scaled.height / 2,
                ...scaled,
            });
        }

        const qr = await document.embedPng(await qrPng(record.qr));
        const qrSize = mm(22);
        const qrX = right - padding - qrSize;
        const qrY = bottom + footerHeight + 16;
        cardPage.drawImage(qr, {
            x: qrX,
            y: qrY,
            width: qrSize,
            height: qrSize,
        });
        cardPage.drawText('Asistencia', {
            x: qrX + 13,
            y: qrY - 9,
            size: 7.5,
            font: regular,
            color: ink,
        });

        const textX = x + padding;
        const textWidth = qrX - textX - padding;
        let textTop = top - headerHeight - 7;
        textTop -= fittedText(
            cardPage,
            locations[record.location] ?? record.location,
            textX,
            textTop,
            textWidth,
            1,
            { font: bold, size: 8.5 },
        );
        textTop -= fittedText(
            cardPage,
            record.dayLabel || 'Sin jornada asignada',
            textX,
            textTop,
            textWidth,
            2,
            { font: regular, size: 8 },
        );
        textTop -= fittedText(
            cardPage,
            record.name,
            textX,
            textTop - 1,
            textWidth,
            2,
            { font: bold, size: 10.5 },
        );
        textTop -= fittedText(
            cardPage,
            `DNI ${record.dni} · ${record.age} años${record.blood_type ? ' · ' + record.blood_type : ''}`,
            textX,
            textTop - 1,
            textWidth,
            1,
            { font: regular, size: 8 },
        );
        const group = ageGroup(record.age, record.location === 'CAMPO');
        const notes = [
            group && 'Grupo ' + group.label,
            record.transport && 'Línea Fray',
            record.special && 'Atención especial',
        ]
            .filter(Boolean)
            .join(' · ');
        if (notes) {
            fittedText(cardPage, notes, textX, textTop - 1, textWidth, 1, {
                font: bold,
                size: 7.5,
            });
        }

        cardPage.drawRectangle({
            x,
            y: bottom,
            width: cardWidth,
            height: footerHeight,
            color: pale,
        });
        const contactWidth = cardWidth / 2 - padding * 2;
        for (const [column, label, name, phone] of [
            [0, 'Responsable', record.guardian, record.phone],
            [1, 'Emergencia', record.emergency, record.emergencyPhone],
        ] as const) {
            const contactX = textX + (column * cardWidth) / 2;
            fittedText(
                cardPage,
                label,
                contactX,
                bottom + 41,
                contactWidth,
                1,
                { font: bold, size: 8 },
            );
            fittedText(
                cardPage,
                name || '—',
                contactX,
                bottom + 30,
                contactWidth,
                2,
                { font: regular, size: 8 },
            );
            fittedText(
                cardPage,
                phone || '—',
                contactX,
                bottom + 11,
                contactWidth,
                1,
                { font: regular, size: 8 },
            );
        }
        cardPage.drawRectangle({
            x,
            y: bottom,
            width: cardWidth,
            height: cardHeight,
            borderColor: border,
            borderWidth: 0.55,
        });
    }

    return document.save();
}

export async function tablePdf(
    title: string,
    year: number,
    columns: Column[],
    tables: PdfTable[],
): Promise<Uint8Array> {
    const document = await PDFDocument.create();
    document.setTitle(title + ' · Colonias ' + year);
    const regular = await document.embedFont(StandardFonts.Helvetica);
    const bold = await document.embedFont(StandardFonts.HelveticaBold);
    const width = a4[1];
    const height = a4[0];
    const innerWidth = width - margin * 2;
    const totalWeight = columns.reduce((sum, column) => sum + column.width, 0);
    const widths = columns.map(
        (column) => (innerWidth * column.width) / totalWeight,
    );
    const fontSize = 9;
    const lineHeight = 12;
    const cellPadding = 4;
    const tableBottom = margin + 14;
    let page: PDFPage;
    let y = 0;

    function startPage() {
        page = document.addPage([width, height]);
        y = height - margin;
        fittedText(page, title, margin, y, innerWidth, 1, {
            font: bold,
            size: 15,
        });
        fittedText(
            page,
            'Municipalidad de Fray Mamerto Esquiú · Colonias ' + year,
            margin,
            y - 19,
            innerWidth,
            1,
            { font: regular, size: 9 },
        );
        y -= 40;
    }

    function drawRow(cells: string[][], lines: number, header = false) {
        const rowHeight = lines * lineHeight + cellPadding * 2;
        let x = margin;
        for (const [index, cell] of cells.entries()) {
            const cellWidth = widths[index];
            page.drawRectangle({
                x,
                y: y - rowHeight,
                width: cellWidth,
                height: rowHeight,
                borderWidth: 0.4,
                borderColor: border,
                color: header ? pale : white,
            });
            cell.forEach((text, line) => {
                page.drawText(text, {
                    x: x + cellPadding,
                    y: y - cellPadding - fontSize - line * lineHeight,
                    size: fontSize,
                    font: header ? bold : regular,
                    color: ink,
                });
            });
            x += cellWidth;
        }
        y -= rowHeight;
    }

    const style = { font: regular, size: fontSize };
    const header = columns.map(({ label }, index) =>
        wrap(label, widths[index] - cellPadding * 2, { ...style, font: bold }),
    );
    const headerLines = Math.max(...header.map((cell) => cell.length));
    const headingHeight = 17;
    const headerHeight = headerLines * lineHeight + cellPadding * 2;
    function drawHeading(heading?: string) {
        if (heading) {
            fittedText(page, heading, margin, y, innerWidth, 1, {
                font: bold,
                size: 10,
            });
            y -= headingHeight;
        }
        drawRow(header, headerLines, true);
    }

    for (const table of tables) {
        if (!table.rows.length) {
            continue;
        }
        const headingRoom = headerHeight + (table.title ? headingHeight : 0);
        const maxLines = Math.floor(
            (height -
                margin -
                40 -
                headingRoom -
                tableBottom -
                cellPadding * 2) /
                lineHeight,
        );
        const wrapped = table.rows.map((row) =>
            row.map((value, index) =>
                wrap(
                    printable(value, regular),
                    widths[index] - cellPadding * 2,
                    style,
                ),
            ),
        );
        const firstLines = Math.min(
            maxLines,
            Math.max(...wrapped[0].map((cell) => cell.length)),
        );
        if (
            y - headingRoom - firstLines * lineHeight - cellPadding * 2 <
            tableBottom
        ) {
            startPage();
        }
        drawHeading(table.title);

        for (const row of wrapped) {
            const lines = Math.max(...row.map((cell) => cell.length));
            for (let offset = 0; offset < lines; offset += maxLines) {
                const chunk = Math.min(maxLines, lines - offset);
                if (y - chunk * lineHeight - cellPadding * 2 < tableBottom) {
                    startPage();
                    drawHeading(table.title);
                }
                drawRow(
                    row.map((cell) => cell.slice(offset, offset + chunk)),
                    chunk,
                );
            }
        }
        y -= 12;
    }

    const pages = document.getPages();
    pages.forEach((sheet, index) => {
        sheet.drawText(`Página ${index + 1} de ${pages.length}`, {
            x: margin,
            y: margin + 3,
            size: 8,
            font: regular,
            color: ink,
        });
    });
    return document.save();
}
