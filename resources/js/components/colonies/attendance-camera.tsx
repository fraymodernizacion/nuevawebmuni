import { BrowserQRCodeReader } from '@zxing/browser';
import { useEffect, useRef, useState } from 'react';

export default function AttendanceCamera({
    onRead,
    paused,
    unavailableMessage = 'No se pudo abrir la cámara. Podés buscar por nombre o DNI.',
    largeText = false,
}: {
    onRead: (value: string) => boolean;
    paused: boolean;
    unavailableMessage?: string;
    largeText?: boolean;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const read = useRef(onRead);
    const blocking = useRef(paused);
    const [status, setStatus] = useState('Solicitando acceso a la cámara…');

    useEffect(() => {
        read.current = onRead;
        blocking.current = paused;
    }, [onRead, paused]);

    useEffect(() => {
        let running = true;
        let stop: (() => void) | undefined;
        let lastRead: { value: string; time: number } | undefined;
        const reader = new BrowserQRCodeReader();

        if (video.current) {
            void reader
                .decodeFromConstraints(
                    {
                        audio: false,
                        video: { facingMode: { ideal: 'environment' } },
                    },
                    video.current,
                    (result) => {
                        if (!result || !running) {
                            return;
                        }

                        const value = result.getText();
                        const time = performance.now();
                        const repeated =
                            lastRead?.value === value &&
                            time - lastRead.time < 900;

                        if (!blocking.current || lastRead?.value === value) {
                            lastRead = { value, time };
                        }

                        if (
                            !repeated &&
                            !blocking.current &&
                            read.current(value)
                        ) {
                            blocking.current = true;
                        }
                    },
                )
                .then((controls) => {
                    if (running) {
                        stop = () => controls.stop();
                        setStatus('Apuntá al QR de la credencial.');
                    } else {
                        controls.stop();
                    }
                })
                .catch(() => {
                    if (running) {
                        setStatus(unavailableMessage);
                    }
                });
        }

        return () => {
            running = false;
            stop?.();
        };
    }, [unavailableMessage]);

    return (
        <div
            className={
                largeText
                    ? 'grid gap-2 rounded-lg border p-3'
                    : 'grid max-w-sm gap-2 rounded-lg border p-3'
            }
        >
            <p role="status" className={largeText ? 'text-lg' : 'text-sm'}>
                {paused && !largeText
                    ? 'Revisá la inscripción detectada para continuar.'
                    : status}
            </p>
            <video
                playsInline
                muted
                ref={video}
                className="max-h-56 w-full rounded bg-black"
            />
        </div>
    );
}
