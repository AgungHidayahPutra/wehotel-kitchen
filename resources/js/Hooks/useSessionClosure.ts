import {
    useRef,
    useState,
} from 'react';

import {
    createRequestKey,
    closeRestoSession,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    CloseSessionResponse,
    PendingSessionClosure,
} from '@/types/session-detail';

/*
|--------------------------------------------------------------------------
| Pending Closure Storage
|--------------------------------------------------------------------------
*/

export function sessionClosureStorageKey(
    username: string,
    sessionId: number,
): string {
    return [
        'we-kitchen',
        'pending-close',
        encodeURIComponent(username),
        sessionId,
    ].join(':');
}

interface InitialStorage {
    pending: PendingSessionClosure | null;

    error: string;
}

function readPendingClosure(
    key: string,
    sessionId: number,
): InitialStorage {

    try {
        const raw =
            window.sessionStorage.getItem(key);

        if (raw === null) {
            return {
                pending: null,

                error: '',
            };
        }

        const value = JSON.parse(
            raw,
        ) as PendingSessionClosure | null;

        const payload = value?.payload;

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (
            !value
            || value.session_id !== sessionId
            || !payload
            || typeof payload.request_key !== 'string'
            || !uuidPattern.test(payload.request_key)
            || !Number.isSafeInteger(
                payload.expected_event_id,
            )
            || payload.expected_event_id < 1
            || !Number.isSafeInteger(
                payload.expected_orders_count,
            )
            || payload.expected_orders_count < 1
        ) {
            throw new Error(
                'Invalid pending closure',
            );
        }

        return {
            pending: value,

            error: '',
        };

    } catch {
        return {
            pending: null,

            error:
                'Data penutupan sementara tidak dapat dibaca. Periksa status sesi sebelum melanjutkan.',
        };
    }
}

/*
|--------------------------------------------------------------------------
| Definitive Backend Rejection
|--------------------------------------------------------------------------
*/

function isDefinitiveRejection(
    error: unknown,
): error is RestoOrderApiError {

    if (
        !(error instanceof RestoOrderApiError)
        || error.status !== 422
    ) {
        return false;
    }

    const fields =
        Object.keys(error.errors);

    const allowedFields = [
        'session',
        'expected_event_id',
        'expected_orders_count',
    ];

    return (
        fields.length > 0

        && fields.every(
            field =>
                allowedFields.includes(field),
        )
    );
}

/*
|--------------------------------------------------------------------------
| Session Closure Hook
|--------------------------------------------------------------------------
*/

export function useSessionClosure(
    username: string,
    sessionId: number,
) {

    const storageKey =
        sessionClosureStorageKey(
            username,
            sessionId,
        );

    const [initialStorage] =
        useState(() =>
            readPendingClosure(
                storageKey,
                sessionId,
            ),
        );

    const [pending, setPending] =
        useState<PendingSessionClosure | null>(
            initialStorage.pending,
        );

    const [storageError, setStorageError] =
        useState(initialStorage.error);

    const [busy, setBusy] =
        useState(false);

    const [error, setError] =
        useState('');

    const [message, setMessage] =
        useState('');

    const [
        requiresSessionRefresh,
        setRequiresSessionRefresh,
    ] = useState(false);

    const [success, setSuccess] =
        useState<CloseSessionResponse | null>(
            null,
        );

    const busyRef =
        useRef(false);

    const completedRef =
        useRef(false);

    const pendingRef =
        useRef(initialStorage.pending);

    const locked =
        busy
        || pending !== null
        || Boolean(storageError)
        || requiresSessionRefresh
        || success !== null;

    /*
    |--------------------------------------------------------------------------
    | Reset Feedback
    |--------------------------------------------------------------------------
    */

    function resetMessage(): void {

        if (
            busyRef.current
            || pendingRef.current
            || completedRef.current
        ) {
            return;
        }

        setError('');

        setMessage('');
    }

    /*
    |--------------------------------------------------------------------------
    | Acknowledge Session Refresh
    |--------------------------------------------------------------------------
    */

    function acknowledgeSessionRefresh(): void {

        if (
            busyRef.current
            || pendingRef.current
            || storageError
            || completedRef.current
        ) {
            return;
        }

        setRequiresSessionRefresh(false);

        setError('');
    }

    /*
    |--------------------------------------------------------------------------
    | Clear Pending Storage
    |--------------------------------------------------------------------------
    */

    function clearPending(): boolean {

        try {
            window.sessionStorage.removeItem(
                storageKey,
            );

            pendingRef.current = null;

            setPending(null);

            setStorageError('');

            return true;

        } catch {
            setStorageError(
                'Data request sementara belum dapat dibersihkan. Coba ulangi penyelesaian request.',
            );

            return false;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Submit or Replay Closing Request
    |--------------------------------------------------------------------------
    */

    async function submit(
        session?: OrderSession,
    ): Promise<CloseSessionResponse | null> {

        if (
            busyRef.current
            || completedRef.current
        ) {
            return null;
        }

        let attempt =
            pendingRef.current;

        /*
         * A new request must use a reviewed,
         * active session with at least one CO.
         *
         * A pending request may be replayed
         * even if the session is now closed.
         */

        if (!attempt) {

            if (
                storageError
                || requiresSessionRefresh
                || !session
                || session.id !== sessionId
                || session.status !== 'open'
                || typeof session.latest_event_id
                !== 'number'
                || !Number.isSafeInteger(
                    session.latest_event_id,
                )
                || session.latest_event_id < 1
                || !Number.isSafeInteger(
                    session.orders_count,
                )
                || session.orders_count < 1
            ) {
                setError(
                    'Sesi belum siap ditutup. Periksa dan perbarui data sesi terlebih dahulu.',
                );

                return null;
            }
        }

        busyRef.current = true;

        setBusy(true);

        setError('');

        setMessage('');

        try {

            /*
            |--------------------------------------------------------------------------
            | Create and Persist Request
            |--------------------------------------------------------------------------
            */

            if (!attempt && session) {

                attempt = {
                    session_id: sessionId,

                    payload: {
                        expected_event_id:
                            session.latest_event_id!,

                        expected_orders_count:
                            session.orders_count,

                        request_key:
                            createRequestKey(),
                    },
                };

                try {
                    window.sessionStorage.setItem(
                        storageKey,

                        JSON.stringify(attempt),
                    );

                } catch {
                    setStorageError(
                        'Request penutupan tidak dapat disimpan pada perangkat. Sesi belum dikirim untuk ditutup.',
                    );

                    return null;
                }

                pendingRef.current = attempt;

                setPending(attempt);
            }

            if (!attempt) {
                return null;
            }

            /*
            |--------------------------------------------------------------------------
            | Send Request
            |--------------------------------------------------------------------------
            */

            const result =
                await closeRestoSession(
                    sessionId,

                    attempt.payload,
                );

            /*
             * Only clear the saved request
             * after receiving a valid response.
             */

            if (!clearPending()) {

                setMessage(
                    'Server telah mengonfirmasi penutupan sesi, tetapi penyimpanan sementara belum dapat dibersihkan.',
                );

                return null;
            }

            completedRef.current = true;

            setSuccess(result);

            setRequiresSessionRefresh(false);

            setMessage(result.message);

            return result;

        } catch (exception) {

            /*
            |--------------------------------------------------------------------------
            | Definitive Validation Failure
            |--------------------------------------------------------------------------
            */

            if (
                isDefinitiveRejection(exception)
            ) {

                clearPending();

                setRequiresSessionRefresh(true);

                setError(
                    exception.message,
                );

                return null;
            }

            /*
            |--------------------------------------------------------------------------
            | Uncertain Request Result
            |--------------------------------------------------------------------------
            |
            | Keep the same UUID for retries.
            | Do not create a second closing request.
            |
            */

            if (
                exception instanceof
                RestoOrderApiError
                && exception.status === 419
            ) {
                setError(
                    'Sesi keamanan telah kedaluwarsa. Muat ulang halaman dan lanjutkan request penutupan yang sama.',
                );

            } else if (
                exception instanceof
                RestoOrderApiError
                && (
                    exception.status === 401
                    || exception.status === 403
                )
            ) {
                setError(
                    'Akses penutupan sesi belum dapat dipastikan. Periksa akun dan lanjutkan request yang sama.',
                );

            } else {
                setError(
                    'Penutupan sesi belum terkonfirmasi. Periksa koneksi, kemudian coba lagi dengan request yang sama.',
                );
            }

            return null;

        } finally {

            busyRef.current = false;

            setBusy(false);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Hook Result
    |--------------------------------------------------------------------------
    */

    return {
        pending,

        storageError,

        busy,

        error,

        message,

        success,

        locked,

        requiresSessionRefresh,

        submit,

        resetMessage,

        acknowledgeSessionRefresh,
    };
}

/*
|--------------------------------------------------------------------------
| Exported Hook Type
|--------------------------------------------------------------------------
*/

export type SessionClosure =
    ReturnType<typeof useSessionClosure>;