import { CircleAlert, CircleCheck, Clock3, FileCheck2 } from 'lucide-react';

export type PaymentReviewStatus = 'approved' | 'correction_requested' | null;

const paymentStates = {
    pending: {
        title: 'Comprobante por revisar',
        className: 'border-sky-400 bg-sky-100 text-sky-950',
        icon: FileCheck2,
    },
    approved: {
        title: 'Comprobante aprobado',
        className: 'border-emerald-400 bg-emerald-100 text-emerald-950',
        icon: CircleCheck,
    },
    correction_requested: {
        title: 'Comprobante a corregir',
        className: 'border-orange-400 bg-orange-100 text-orange-950',
        icon: CircleAlert,
    },
};

export function paymentStatusLabel(status: PaymentReviewStatus) {
    return paymentStates[status ?? 'pending'].title;
}

export function EnrollmentStatus({
    received,
    paid,
    paymentReviewStatus,
}: {
    received: boolean;
    paid: boolean;
    paymentReviewStatus: PaymentReviewStatus;
}) {
    const payment = paymentStates[paymentReviewStatus ?? 'pending'];
    const PaymentIcon = payment.icon;

    return (
        <div className="flex flex-wrap gap-1.5">
            {received ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400 bg-emerald-100 px-2.5 py-1 text-sm font-bold text-emerald-950">
                    <CircleCheck size={16} aria-hidden="true" />
                    PRE INSCRIPCIÓN recibida
                </span>
            ) : (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-400 bg-amber-100 px-2.5 py-1 text-sm font-bold text-amber-950">
                    <Clock3 size={16} aria-hidden="true" />
                    PRE INSCRIPCIÓN pendiente
                </span>
            )}
            {paid && (
                <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm font-bold ${payment.className}`}
                >
                    <PaymentIcon size={16} aria-hidden="true" />
                    {payment.title}
                </span>
            )}
        </div>
    );
}
