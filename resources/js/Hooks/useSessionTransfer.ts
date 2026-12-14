import {
    useRef,
    useState,
} from 'react';

import {
    createRequestKey,
    transferRestoSession,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
    OrderLocationOverview,
} from '@/types/orders';

import type {
    PendingSessionTransfer,
} from '@/types/session-detail';

type TransferResult =
    | 'success'
    | 'rejected'
    | 'pending'
    | 'blocked';

export function useSessionTransfer(
    username: string,
    sessionId: number,
) {
    const storageKey =
        `we-kitchen:pending-transfer:${username}:${sessionId}`;

    const [initial] = useState(() => {
        try {
            const raw =
                sessionStorage.getItem(storageKey);

            if (!raw) {
                return {
                    pending: null as PendingSessionTransfer | null,
                    error: '',
                };
            }

            const value =
                JSON.parse(raw) as PendingSessionTransfer;

            if (
                !value
                || !value.payload
                || !Number.isInteger(
                    value.payload.location_id,
                )
                || !Number.isInteger(
                    value.payload.expected_event_id,
                )
                || value.payload.location_id < 1
                || value.payload.expected_event_id < 1
                || typeof value.payload.request_key !== 'string'
                || typeof value.from_code !== 'string'
                || typeof value.to_code !== 'string'
                || typeof value.to_name !== 'string'
            ) {
                throw new Error();
            }

            return {
                pending: value,
                error: '',
            };

        } catch {
            return {
                pending: null,
                error:
                    'Request perpindahan tidak dapat dibaca. Pindah lokasi sementara dinonaktifkan.',
            };
        }
    });

    const [pending, setPending] =
        useState<PendingSessionTransfer | null>(
            initial.pending,
        );

    const [busy, setBusy] =
        useState(false);

    const busyRef = useRef(false);

    const [error, setError] =
        useState('');

    const [message, setMessage] =
        useState('');

    function resetMessage() {
        if (busyRef.current) return;

        setError('');
        setMessage('');
    }

    async function submit(
        session: OrderSession,
        destination: OrderLocationOverview | null,
    ): Promise<TransferResult> {
        if (
            busyRef.current
            || initial.error
            || session.id !== sessionId
        ) {
            return 'blocked';
        }

        busyRef.current = true;

        setBusy(true);
        setError('');
        setMessage('');

        try {
            let attempt = pending;

            if (!attempt) {
                if (
                    session.status !== 'open'
                    || !session.latest_event_id
                    || !destination
                    || destination.id
                    === session.current_location_id
                ) {
                    setError(
                        'Sesi atau lokasi tujuan tidak valid.',
                    );

                    return 'blocked';
                }

                attempt = {
                    payload: {
                        location_id: destination.id,

                        expected_event_id:
                            session.latest_event_id,

                        request_key:
                            createRequestKey(),
                    },

                    from_code: session.location.code,

                    to_code: destination.code,

                    to_name: destination.name,
                };

                try {
                    sessionStorage.setItem(
                        storageKey,
                        JSON.stringify(attempt),
                    );
                } catch {
                    setError(
                        'Request sementara tidak dapat disimpan. Perpindahan belum dikirim.',
                    );

                    return 'blocked';
                }

                setPending(attempt);
            }

            try {
                const response =
                    await transferRestoSession(
                        sessionId,
                        attempt.payload,
                    );

                try {
                    sessionStorage.removeItem(
                        storageKey,
                    );
                } catch {
                    setError(
                        'Server telah mengonfirmasi perpindahan, tetapi request sementara belum dapat dibersihkan. Gunakan request yang sama.',
                    );

                    return 'pending';
                }

                setPending(null);

                setMessage(
                    `${response.message} Lokasi sesi saat ini: ${response.session.location.code}.`,
                );

                return 'success';

            } catch (exception: unknown) {
                /*
                 * Validasi Laravel yang jelas berarti
                 * request tersebut ditolak.
                 */

                if (
                    exception instanceof RestoOrderApiError
                    && exception.status === 422
                    && (
                        exception.errors.location_id
                        || exception.errors.expected_event_id
                        || exception.errors.session
                    )
                ) {
                    try {
                        sessionStorage.removeItem(
                            storageKey,
                        );
                    } catch {
                        setError(
                            'Request sementara belum dapat dibersihkan.',
                        );

                        return 'pending';
                    }

                    setPending(null);

                    setError(exception.message);

                    return 'rejected';
                }

                setError(
                    'Hasil perpindahan belum dapat dipastikan. Periksa koneksi, kemudian gunakan Coba Lagi.',
                );

                return 'pending';
            }

        } finally {
            busyRef.current = false;

            setBusy(false);
        }
    }

    return {
        pending,
        busy,
        error,
        message,

        storageError: initial.error,

        submit,
        resetMessage,
    };
}

export type SessionTransferState =
    ReturnType<typeof useSessionTransfer>;