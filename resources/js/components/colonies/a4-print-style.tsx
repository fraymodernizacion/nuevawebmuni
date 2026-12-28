export default function A4PrintStyle({
    orientation = 'portrait',
    sideMargin = 10,
}: {
    orientation?: 'portrait' | 'landscape';
    sideMargin?: number;
}) {
    return (
        <style media="print">
            {`@page { size: A4 ${orientation}; margin: 10mm ${sideMargin}mm; }`}
        </style>
    );
}
