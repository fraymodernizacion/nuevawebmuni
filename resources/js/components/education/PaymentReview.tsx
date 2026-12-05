import { Form } from '@inertiajs/react';
import { useState } from 'react';
import { reviewPayment } from '@/routes/education/secretary';
import { paymentStatusLabel } from './EnrollmentStatus';
import type { PaymentReviewStatus } from './EnrollmentStatus';
import { Errors } from './Portal';

export type PaymentReviewRecord = {
    id: number;
    decision: NonNullable<PaymentReviewStatus>;
    reason: string | null;
    reviewer: string;
    date: string;
};

export function PaymentReview({
    reference,
    version,
    status,
    reviews,
}: {
    reference: string;
    version: string | null;
    status: PaymentReviewStatus;
    reviews: PaymentReviewRecord[];
}) {
    const [decision, setDecision] = useState('');

    return (
        <>
            {version && !status && (
                <details className="rounded-lg border border-pine/15 p-3">
                    <summary className="cursor-pointer font-bold text-leaf">
                        Revisar comprobante
                    </summary>
                    <Form
                        {...reviewPayment.form({ enrollment: reference })}
                        errorBag={`payment-${reference}`}
                        options={{ preserveScroll: true }}
                        className="mt-3 grid gap-2"
                    >
                        {({ errors, processing }) => (
                            <>
                                <input
                                    type="hidden"
                                    name="payment_version"
                                    value={version}
                                />
                                <label className="text-sm font-bold">
                                    Resultado
                                    <select
                                        className="field"
                                        name="decision"
                                        value={decision}
                                        onChange={(event) =>
                                            setDecision(event.target.value)
                                        }
                                        required
                                    >
                                        <option value="" disabled>
                                            Elegí un resultado
                                        </option>
                                        <option value="approved">
                                            Aprobar comprobante
                                        </option>
                                        <option value="correction_requested">
                                            Pedir corrección
                                        </option>
                                    </select>
                                </label>
                                {decision === 'correction_requested' && (
                                    <label className="text-sm font-bold">
                                        Motivo para el tutor
                                        <textarea
                                            className="field"
                                            name="reason"
                                            rows={3}
                                            maxLength={500}
                                            required
                                        />
                                    </label>
                                )}
                                <Errors errors={errors} />
                                <button
                                    className="button justify-self-start"
                                    disabled={processing}
                                >
                                    Guardar revisión
                                </button>
                            </>
                        )}
                    </Form>
                </details>
            )}
            {reviews.length > 0 && (
                <details className="rounded-lg border border-pine/15 p-3">
                    <summary className="cursor-pointer font-bold text-leaf">
                        Historial de comprobantes
                    </summary>
                    <ul className="mt-2 grid gap-2">
                        {reviews.map((review) => (
                            <li
                                key={review.id}
                                className="border-l-2 border-pine/15 pl-2"
                            >
                                <p className="font-semibold">
                                    {paymentStatusLabel(review.decision)}
                                </p>
                                <p className="text-xs text-pine/80">
                                    {review.reviewer} · {review.date}
                                </p>
                                {review.reason && (
                                    <p className="wrap-anywhere whitespace-pre-wrap">
                                        {review.reason}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ul>
                </details>
            )}
        </>
    );
}
