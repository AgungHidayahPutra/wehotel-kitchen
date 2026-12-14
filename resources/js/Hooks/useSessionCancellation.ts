import {
    useRef,
    useState,
} from 'react';

import {
    cancelRestoSession,
    createRequestKey,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    CancelSessionPayload,
} from '@/types/session-detail';

type CancellationResult =
    | 'success'
    | 'rejected'
    | 'pending'
    | 'blocked';

export function useSessionCancellation(
    username: string,
    sessionId: number,
) {
    const storageKey =
        `we-kitchen:pending-cancel:${username}:${sessionId}`;

    /*
    |--------------------------------------------------------------------------
    | Restore Pending Request
    |--------------------------------------------------------------------------
    */

    const [initial] = useState(() => {
        try {
            const raw =
                sessionStorage.getItem(
                    storageKey,
                );

            if (!raw) {
                return {
                    pending:
                        null as CancelSessionPayload | null,

                    error: '',
                };
            }

            const value =
                JSON.parse(raw) as CancelSessionPayload;

            if (
                !value
                || !Number.isInteger(
                    value.expected_event_id,
                )
                || value.expected_event_id < 1
                || typeof value.request_key !== 'string'
                || value.request_key.trim() === ''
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
                    'Request pembatalan sementara tidak dapat dibaca.',
            };
        }
    });

    /*
    |--------------------------------------------------------------------------
    | State
    |--------------------------------------------------------------------------
    */

    const [pending, setPending] =
        useState<CancelSessionPayload | null>(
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

    /*
    |--------------------------------------------------------------------------
    | Submit Cancellation
    |--------------------------------------------------------------------------
    */

    async function submit(
        session: OrderSession,
    ): Promise<CancellationResult> {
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

            /*
             * Create a new request only if
             * no unresolved request exists.
             */

            if (!attempt) {
                if (
                    session.status !== 'open'
                    || session.orders_count !== 0
                    || !session.latest_event_id
                ) {
                    setError(
                        'Sesi tidak memenuhi syarat pembatalan.',
                    );

                    return 'blocked';
                }

                attempt = {
                    expected_event_id:
                        session.latest_event_id,

                    request_key:
                        createRequestKey(),
                };

                try {
                    sessionStorage.setItem(
                        storageKey,
                        JSON.stringify(attempt),
                    );

                } catch {
                    setError(
                        'Request sementara tidak dapat disimpan. Pembatalan belum dikirim.',
                    );

                    return 'blocked';
                }

                setPending(attempt);
            }

            /*
             * Submit or retry the same request.
             */

            try {
                const response =
                    await cancelRestoSession(
                        sessionId,
                        attempt,
                    );

                sessionStorage.removeItem(
                    storageKey,
                );

                setPending(null);

                setMessage(
                    response.message,
                );

                return 'success';

            } catch (exception: unknown) {

                /*
                 * Backend definitively rejects
                 * the current cancellation.
                 */

                if (
                    exception instanceof RestoOrderApiError
                    && exception.status === 422
                    && (
                        exception.errors.session
                        || exception.errors.expected_event_id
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

                    setError(
                        exception.message,
                    );

                    return 'rejected';
                }

                /*
                 * Unknown result:
                 * retain the original request key.
                 */

                setError(
                    'Hasil pembatalan belum dapat dipastikan. Periksa koneksi, kemudian klik Coba Lagi.',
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

        resetMessage,
        submit,
    };
}

export type SessionCancellationState =
    ReturnType<typeof useSessionCancellation>;