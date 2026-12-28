export default function A4PrintStyle({
    orientation = 'portrait',
}: {
    orientation?: 'portrait' | 'landscape';
}) {
    return (
        <style media="print">
            {`@page { size: A4 ${orientation}; margin: 10mm; }`}
        </style>
    );
}
