import { useHttp } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { saveDraft } from '@/routes/colonies';

type Token = { id: number; revision: number };
export type SavedColonyDraft = Token & {
    payload: { form: Record<string, unknown>; step: number; editing: boolean };
};

type DraftRequest = {
    participant: number;
    id: number | null;
    revision: number;
    payload: {
        form: Record<string, never>;
        step: number;
        editing: boolean;
    };
};
type DraftStatus = 'idle' | 'saving' | 'saved' | 'error';

export function useColonyDraft(
    participant: number | undefined,
    draft: SavedColonyDraft | null | undefined,
    payload: SavedColonyDraft['payload'],
    submitting: boolean,
) {
    const snapshot = JSON.stringify(payload);
    const [acknowledged, setAcknowledged] = useState(snapshot);
    const token = useRef<Token | null>(draft ?? null);
    const busy = useRef(false);
    const [status, setStatus] = useState<DraftStatus>(draft ? 'saved' : 'idle');
    const [error, setError] = useState('');
    const request = useHttp<DraftRequest, Token>();
    const api = useRef(request);

    useEffect(() => {
        api.current = request;
    }, [request]);

    useEffect(() => {
        if (
            participant === undefined ||
            submitting ||
            status === 'saving' ||
            status === 'error' ||
            acknowledged === snapshot
        ) {
            return;
        }

        const timeout = window.setTimeout(() => {
            busy.current = true;
            setStatus('saving');
            setError('');
            const client = api.current;
            client.transform(() => ({
                participant,
                id: token.current?.id ?? null,
                revision: token.current?.revision ?? 0,
                payload: JSON.parse(snapshot),
            }));
            void client
                .put(saveDraft.url(), {
                    onSuccess: (response) => {
                        token.current = response;
                        setAcknowledged(snapshot);
                        setStatus('saved');
                    },
                    onError: (errors) => {
                        setError(
                            errors.draft ?? 'No se pudo guardar el borrador.',
                        );
                        setStatus('error');
                    },
                    onHttpException: () => {
                        setError(
                            'No se pudo guardar el borrador. Revisá tu sesión.',
                        );
                        setStatus('error');
                    },
                    onNetworkError: () => {
                        setError(
                            'No hay conexión. Tu borrador todavía no se guardó.',
                        );
                        setStatus('error');
                    },
                    onFinish: () => {
                        busy.current = false;
                    },
                })
                .catch(() => undefined);
        }, 650);

        return () => window.clearTimeout(timeout);
    }, [acknowledged, participant, snapshot, status, submitting]);

    return {
        status:
            acknowledged !== snapshot && status === 'saved' ? 'idle' : status,
        error,
        saving: () => busy.current,
        retry: () => setStatus('idle'),
    };
}
