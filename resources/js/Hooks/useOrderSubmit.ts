import {
    useRef,
    useState,
} from 'react';

import {
    createRequestKey,
    submitCaptainOrder,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    OrderCart,
} from '@/Hooks/useOrderCart';

import type {
    SubmitOrderResponse,
    PendingOrderSubmission,
} from '@/types/order-submit';

import {
    MAX_CART_LINES,
    MAX_LINE_QUANTITY,
    MAX_ORDER_NOTES,
} from '@/types/order-cart';

/*
|--------------------------------------------------------------------------
| Pending Submission Storage
|--------------------------------------------------------------------------
*/

function pendingStorageKey(
    username: string,
    sessionId: number,
): string {
    return [
        'we-kitchen',
        'pending-order',
        'v1',
        encodeURIComponent(username),
        sessionId,
    ].join(':');
}

function isValidNotes(
    value: unknown,
): boolean {
    return (
        value === null
        || (
            typeof value === 'string'
            && value.length <= MAX_ORDER_NOTES
        )
    );
}

function readPending(
    key: string,
    sessionId: number,
): {
    pending: PendingOrderSubmission | null;
    blocked: boolean;
    warning: string;
} {
    try {
        const raw =
            window.sessionStorage.getItem(key);

        if (raw === null) {
            return {
                pending: null,
                blocked: false,
                warning: '',
            };
        }

        const data = JSON.parse(
            raw,
        ) as PendingOrderSubmission | null;

        const payload = data?.payload;

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (
            !data
            || data.session_id !== sessionId
            || !payload
            || typeof payload.request_key !== 'string'
            || !uuidPattern.test(payload.request_key)
            || !Number.isInteger(payload.expected_event_id)
            || payload.expected_event_id < 1
            || !isValidNotes(payload.notes)
            || !Array.isArray(payload.items)
            || payload.items.length < 1
            || payload.items.length > MAX_CART_LINES
            || !payload.items.every(item =>
                item
                && Number.isInteger(item.menu_item_id)
                && item.menu_item_id > 0
                && Number.isInteger(item.quantity)
                && item.quantity >= 1
                && item.quantity <= MAX_LINE_QUANTITY
                && isValidNotes(item.notes),
            )
        ) {
            throw new Error(
                'Invalid pending submission',
            );
        }

        return {
            pending: data,
            blocked: false,
            warning: '',
        };

    } catch {
        return {
            pending: null,

            blocked: true,

            warning:
                'Data pengiriman sementara tidak dapat dibaca. Periksa riwayat CO sesi ini sebelum membuat pesanan baru.',
        };
    }
}

/*
|--------------------------------------------------------------------------
| Shared Pending Order Inspection
|--------------------------------------------------------------------------
*/

export function readPendingOrder(
    username: string,
    sessionId: number,
): {
    pending: PendingOrderSubmission | null;
    blocked: boolean;
    warning: string;
} {
    return readPending(
        pendingStorageKey(
            username,
            sessionId,
        ),
        sessionId,
    );
}

function normalizeNotes(
    notes: string,
): string | null {
    const value = notes.trim();

    return value === ''
        ? null
        : value;
}

/*
|--------------------------------------------------------------------------
| Detect Explicit Backend Validation Rejection
|--------------------------------------------------------------------------
*/

function isDefinitiveValidation(
    error: unknown,
): error is RestoOrderApiError {
    if (
        !(error instanceof RestoOrderApiError)
        || error.status !== 422
    ) {
        return false;
    }

    const fields = Object.keys(error.errors);

    if (
        fields.length === 0
        || fields.includes('request_key')
    ) {
        return false;
    }

    return fields.every(field =>
        field === 'session'
        || field === 'location_id'
        || field === 'expected_event_id'
        || field === 'notes'
        || field === 'items'
        || field.startsWith('items.'),
    );
}

/*
|--------------------------------------------------------------------------
| Order Submission Hook
|--------------------------------------------------------------------------
*/

export function useOrderSubmit(
    username: string,
    session: OrderSession,
    cart: OrderCart,
) {
    const key = pendingStorageKey(
        username,
        session.id,
    );

    const [initial] = useState(
        () => readPendingOrder(
            username,
            session.id,
        ),
    );

    const [pending, setPending] =
        useState<PendingOrderSubmission | null>(
            initial.pending,
        );

    const pendingRef =
        useRef<PendingOrderSubmission | null>(
            initial.pending,
        );

    const busyRef = useRef(false);

    const [submitting, setSubmitting] =
        useState(false);

    const [error, setError] =
        useState(initial.warning);

    const [success, setSuccess] =
        useState<SubmitOrderResponse | null>(null);

    /*
|--------------------------------------------------------------------------
| Session Refresh Protection
|--------------------------------------------------------------------------
*/

    const [
        sessionRefreshRequired,
        setSessionRefreshRequired,
    ] = useState(false);

    const requiresSessionRefresh =
        sessionRefreshRequired
        || session.status !== 'open';

    const locked =
        initial.blocked
        || pending !== null
        || submitting
        || success !== null
        || requiresSessionRefresh;

    /*
    |--------------------------------------------------------------------------
    | Submit / Retry Captain Order
    |--------------------------------------------------------------------------
    */

    async function submit(): Promise<void> {
        if (
            busyRef.current
            || initial.blocked
            || success
        ) {
            return;
        }

        busyRef.current = true;

        setSubmitting(true);
        setError('');

        try {
            let current = pendingRef.current;

            /*
             * Jika sudah ada request yang belum
             * diketahui hasilnya, gunakan kembali
             * seluruh payload yang sama.
             */

            if (!current) {
                if (requiresSessionRefresh) {
                    setError(
                        session.status !== 'open'
                            ? 'Sesi sudah tidak aktif. Pesanan baru tidak dapat dibuat.'
                            : 'Data sesi perlu diperbarui sebelum mengirim pesanan baru.',
                    );

                    return;
                }

                if (cart.lineCount === 0) {
                    setError(
                        'Keranjang masih kosong.',
                    );

                    return;
                }

                const eventId =
                    session.latest_event_id;

                if (
                    typeof eventId !== 'number'
                    || !Number.isInteger(eventId)
                    || eventId < 1
                ) {
                    setError(
                        'Data sesi belum lengkap. Kembali ke daftar sesi dan pilih kembali sesi tamu.',
                    );

                    return;
                }

                current = {
                    session_id: session.id,

                    payload: {
                        request_key:
                            createRequestKey(),

                        expected_event_id:
                            eventId,

                        notes: normalizeNotes(
                            cart.draft.notes,
                        ),

                        items: cart.draft.lines.map(
                            line => ({
                                menu_item_id:
                                    line.menu.id,

                                quantity:
                                    line.quantity,

                                notes: normalizeNotes(
                                    line.notes,
                                ),
                            }),
                        ),
                    },
                };

                /*
                 * Jangan kirim request jika
                 * penyimpanan pending gagal.
                 */

                try {
                    window.sessionStorage.setItem(
                        key,
                        JSON.stringify(current),
                    );

                } catch {
                    setError(
                        'Browser tidak dapat menyimpan data pengiriman sementara. Pesanan belum dikirim.',
                    );

                    return;
                }

                pendingRef.current = current;

                setPending(current);
            }

            /*
             * Kirim payload yang sudah disimpan.
             */

            const response =
                await submitCaptainOrder(
                    session.id,
                    current.payload,
                );

            /*
             * Server telah mengonfirmasi bahwa
             * CO berhasil tersimpan.
             */

            try {
                cart.clearSubmittedDraft();

                window.sessionStorage.removeItem(key);

            } catch {
                setError(
                    `CO ${response.order.co_number} sudah tersimpan, tetapi draft belum dapat dibersihkan. Gunakan Coba Lagi untuk memulihkan pengiriman yang sama.`,
                );

                return;
            }

            pendingRef.current = null;

            setPending(null);

            setSuccess(response);

        } catch (exception: unknown) {

            /*
             * Backend secara eksplisit menolak
             * transaksi karena validasi.
             */

            if (isDefinitiveValidation(exception)) {
                /*
                 * Detect invalid or outdated session data.
                 */

                const fields =
                    Object.keys(exception.errors);

                const sessionConflict =
                    fields.includes('session')
                    || fields.includes('expected_event_id')
                    || fields.includes('location_id');

                try {
                    /*
                     * Backend explicitly rejected the request.
                     * Pending can safely be removed.
                     */

                    window.sessionStorage.removeItem(
                        key,
                    );

                    pendingRef.current = null;

                    setPending(null);

                    /*
                     * Prevent another submission using
                     * outdated session information.
                     */

                    if (sessionConflict) {
                        setSessionRefreshRequired(true);
                    }

                    /*
                     * Preserve the original cart draft.
                     */

                    setError(exception.message);

                } catch {
                    setError(
                        'Pengiriman ditolak, tetapi data sementara belum dapat dibersihkan. Jangan membuat pengiriman baru terlebih dahulu.',
                    );
                }

                return;
            }

            /*
             * Timeout, network error, server error,
             * atau response yang tidak sesuai.
             *
             * Jangan membuat request_key baru.
             */

            if (pendingRef.current) {
                setError(
                    'Hasil pengiriman belum dapat dipastikan. Periksa koneksi atau sesi login, kemudian gunakan Coba Lagi. Sistem akan menggunakan request yang sama.',
                );

                return;
            }

            setError(
                exception instanceof Error
                    ? exception.message
                    : 'Pengiriman belum dapat dilakukan.',
            );

        } finally {
            busyRef.current = false;

            setSubmitting(false);
        }
    }

    const pendingQuantity =
        pending?.payload.items.reduce(
            (total, item) =>
                total + item.quantity,
            0,
        ) ?? 0;

    return {
        submitting,
        pending,
        pendingQuantity,
        locked,
        requiresSessionRefresh,
        blocked: initial.blocked,
        error,
        success,
        submit,
    };
}

export type OrderSubmission =
    ReturnType<typeof useOrderSubmit>;