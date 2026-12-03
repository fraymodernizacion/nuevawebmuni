import { Download, Eye, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { download, previewDocument } from '@/routes/education/enrollment';

export type SelectedAttachment = {
    enrollment: string;
    kind: 'debt' | 'payment';
    studentName: string;
};

const labels: Record<SelectedAttachment['kind'], string> = {
    debt: 'Libre Deuda 2026',
    payment: 'Comprobante de pago 2027',
};

export function AttachmentActions({
    attachment,
    onPreview,
}: {
    attachment: SelectedAttachment;
    onPreview: (file: SelectedAttachment) => void;
}) {
    const label = labels[attachment.kind];

    return (
        <div className="grid gap-1">
            <span className="font-semibold">{label}</span>
            <div className="grid grid-cols-2 items-center gap-2 lg:flex lg:flex-wrap lg:gap-x-3">
                <button
                    type="button"
                    className="button-outline px-2.5 lg:min-h-8 lg:border-0 lg:px-0 lg:hover:underline"
                    aria-label={`Ver ${label} de ${attachment.studentName}`}
                    onClick={() => onPreview(attachment)}
                >
                    <Eye size={15} aria-hidden="true" /> Ver
                </button>
                <a
                    className="button-outline px-2.5 lg:min-h-8 lg:border-0 lg:px-0 lg:hover:underline"
                    href={download.url({
                        enrollment: attachment.enrollment,
                        kind: attachment.kind,
                    })}
                    aria-label={`Descargar ${label} de ${attachment.studentName}`}
                >
                    <Download size={15} aria-hidden="true" /> Descargar
                </a>
            </div>
        </div>
    );
}

export function AttachmentPreview({
    attachment,
    onClose,
}: {
    attachment: SelectedAttachment;
    onClose: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const label = labels[attachment.kind];
    const target = { enrollment: attachment.enrollment, kind: attachment.kind };

    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    return (
        <dialog
            ref={dialog}
            aria-labelledby="attachment-title"
            onClose={onClose}
            className="fixed inset-0 m-auto h-dvh max-h-none w-full max-w-none flex-col overflow-hidden bg-white text-pine shadow-xl backdrop:bg-black/50 open:flex sm:h-[min(86dvh,52rem)] sm:w-[min(94vw,65rem)] sm:rounded-2xl sm:border sm:border-pine/15"
        >
            <div className="grid shrink-0 gap-3 border-b border-pine/12 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
                <div>
                    <h2 id="attachment-title" className="font-bold">
                        {label}
                    </h2>
                    <p className="text-sm break-words text-pine/75">
                        {attachment.studentName}
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                    <a className="button-outline" href={download.url(target)}>
                        <Download size={16} aria-hidden="true" /> Descargar
                    </a>
                    <button
                        type="button"
                        className="button-outline"
                        onClick={() => dialog.current?.close()}
                    >
                        <X size={16} aria-hidden="true" /> Cerrar
                    </button>
                </div>
            </div>
            <iframe
                title={`Vista previa de ${label}`}
                src={previewDocument.url(target)}
                className="block min-h-0 w-full flex-1 bg-paper"
            />
        </dialog>
    );
}
