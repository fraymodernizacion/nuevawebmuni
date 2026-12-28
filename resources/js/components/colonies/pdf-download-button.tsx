import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export default function PdfDownloadButton({
    generate,
    filename,
    disabled,
    variant,
    label = 'Descargar PDF A4',
}: {
    generate: () => Promise<Uint8Array>;
    filename: string;
    disabled?: boolean;
    variant?: 'default' | 'outline' | 'secondary';
    label?: string;
}) {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function download() {
        setBusy(true);
        setFailed(false);

        try {
            const bytes = await generate();
            const url = URL.createObjectURL(
                new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
            );
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.append(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch {
            setFailed(true);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="grid gap-1">
            <Button
                type="button"
                variant={variant}
                disabled={disabled || busy}
                onClick={download}
            >
                <Download aria-hidden="true" />
                {busy ? 'Preparando PDF…' : label}
            </Button>
            {failed && (
                <p
                    role="alert"
                    className="text-sm text-red-700 dark:text-red-400"
                >
                    No se pudo generar el PDF. Volvé a intentar.
                </p>
            )}
        </div>
    );
}
