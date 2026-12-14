import {
    useRef,
    useState,
} from 'react';

import {
    createRequestKey,
    RestoOrderApiError,
    updateRestoGuest,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    UpdateGuestPayload,
} from '@/types/session-detail';

type SubmitResult =
    | 'success'
    | 'rejected'
    | 'pending'
    | 'blocked';

export function useGuestIdentity(
    username: string,
    sessionId: number,
) {
    const storageKey =
        `we-kitchen:pending-guest:${username}:${sessionId}`;

    const [initial] = useState(() => {
        try {
            const raw =
                sessionStorage.getItem(
                    storageKey,
                );

            if (!raw) {
                return {
                    pending:
                        null as UpdateGuestPayload | null,

                    error: '',
                };
            }

            const value =
                JSON.parse(raw) as UpdateGuestPayload;

            if (
                !value
                || !Number.isInteger(
                    value.expected_event_id,
                )
                || value.expected_event_id < 1
                || typeof value.request_key
                !== 'string'
                || (
                    value.guest_name !== null
                    && typeof value.guest_name
                    !== 'string'
                )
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
                    'Request identitas sementara tidak dapat dibaca.',
            };
        }
    });

    const [pending, setPending] =
        useState<UpdateGuestPayload | null>(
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
        value: string,
    ): Promise<SubmitResult> {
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
                const guestName =
                    value.trim() || null;

                if (
                    session.status !== 'open'
                    || !session.latest_event_id
                ) {
                    setError(
                        'Sesi tidak dapat diubah.',
                    );

                    return 'blocked';
                }

                if (
                    guestName ===
                    session.guest_name
                ) {
                    setError(
                        'Tidak ada perubahan nama tamu.',
                    );

                    return 'blocked';
                }

                if (
                    guestName !== null
                    && guestName.length > 150
                ) {
                    setError(
                        'Nama tamu maksimal 150 karakter.',
                    );

                    return 'blocked';
                }

                attempt = {
                    guest_name: guestName,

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
                        'Request sementara tidak dapat disimpan. Perubahan belum dikirim.',
                    );

                    return 'blocked';
                }

                setPending(attempt);
            }

            try {
                const response =
                    await updateRestoGuest(
                        sessionId,
                        attempt,
                    );

                sessionStorage.removeItem(
                    storageKey,
                );

                setPending(null);

                setMessage(response.message);

                return 'success';

            } catch (exception: unknown) {
                if (
                    exception instanceof RestoOrderApiError
                    && exception.status === 422
                    && (
                        exception.errors.guest_name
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
                    'Hasil perubahan belum dapat dipastikan. Periksa koneksi, kemudian gunakan Coba Lagi.',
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

export type GuestIdentityState =
    ReturnType<typeof useGuestIdentity>;