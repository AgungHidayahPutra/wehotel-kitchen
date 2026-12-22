import {
    useRef,
    useState,
} from 'react';

import {
    AlertCircle,
    CheckCircle2,
    LoaderCircle,
    Minus,
    Plus,
    RefreshCw,
} from 'lucide-react';

import {
    createRequestKey,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

import {
    releaseKitchenFood,
} from '@/Services/kitchenOrderApi';

import type {
    KitchenCaptainOrderItem,
    KitchenFoodReleasePayload,
    KitchenFoodReleaseResponse,
} from '@/types/kitchen-orders';

import FoodReleaseProgress from './FoodReleaseProgress';

interface Props {
    orderId: number;
    item: KitchenCaptainOrderItem;
    disabled: boolean;
    onBusyChange: (busy: boolean) => void;
    onReleased: (result: KitchenFoodReleaseResponse) => void;
    onConflict: (message: string) => void;
}

const MAX_RELEASE_QUANTITY = 99;

/*
 * A pending request belongs to one order item in
 * this browser tab. Keep it across dialog close
 * and page reload until its outcome is known.
 */

function pendingStorageKey(
    orderId: number,
    itemId: number,
): string {
    return `wehotel:kitchen-food-release:v1:${orderId}:${itemId}`;
}

interface PendingState {
    payload: KitchenFoodReleasePayload | null;
    error: string;
}

function readPending(
    key: string,
): PendingState {

    try {

        const value = window.sessionStorage.getItem(key);

        if (value === null) {
            return { payload: null, error: '' };
        }

        const payload: Partial<KitchenFoodReleasePayload> | null =
            JSON.parse(value);

        if (
            !payload
            || typeof payload.request_key !== 'string'
            || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                payload.request_key,
            )
            || typeof payload.quantity !== 'number'
            || !Number.isInteger(payload.quantity)
            || payload.quantity < 1
            || payload.quantity > MAX_RELEASE_QUANTITY
        ) {
            throw new Error('Invalid pending release.');
        }

        return {
            payload: {
                request_key: payload.request_key,
                quantity: payload.quantity,
            },
            error: '',
        };

    } catch {

        /*
         * Avoid creating another request when
         * a previously saved request is unreadable.
         */

        return {
            payload: null,
            error:
                'Permintaan tersimpan tidak dapat dibaca. '
                + 'Periksa data pengeluaran bersama admin sebelum melanjutkan.',
        };
    }
}

function clearPending(
    key: string,
): void {

    try {
        window.sessionStorage.removeItem(key);
    } catch {
        // A saved key can still be replayed safely.
    }
}

export default function FoodReleasePanel({
    orderId,
    item,
    disabled,
    onBusyChange,
    onReleased,
    onConflict,
}: Props) {

    const storageKey = pendingStorageKey(
        orderId,
        item.id,
    );

    const maxQuantity = Math.min(
        MAX_RELEASE_QUANTITY,
        item.remaining_quantity,
    );

    const [saved] = useState(
        () => readPending(storageKey),
    );

    const [pending, setPending] =
        useState<KitchenFoodReleasePayload | null>(
            saved.payload,
        );

    const [quantity, setQuantity] = useState(
        saved.payload?.quantity ?? Math.max(1, maxQuantity),
    );

    const [confirming, setConfirming] =
        useState(false);

    const [busy, setBusy] =
        useState(false);

    const [error, setError] =
        useState('');

    const busyRef = useRef(false);

    const isDisabled = disabled || busy;

    const validQuantity =
        Number.isInteger(quantity)
        && quantity >= 1
        && quantity <= maxQuantity;

    async function confirmRelease(): Promise<void> {

        if (
            busyRef.current
            || isDisabled
            || saved.error
        ) {
            return;
        }

        let payload = pending;

        if (!payload) {

            if (!item.can_release || !validQuantity) {
                return;
            }

            try {

                payload = {
                    request_key: createRequestKey(),
                    quantity,
                };

                /*
                 * Save before sending the POST.
                 * Never replace an unresolved key.
                 */

                window.sessionStorage.setItem(
                    storageKey,
                    JSON.stringify(payload),
                );

            } catch {

                setError(
                    'Permintaan tidak dapat disimpan dengan aman. '
                    + 'Tidak ada konfirmasi baru yang dikirim.',
                );

                return;
            }
        }

        busyRef.current = true;

        setPending(payload);
        setConfirming(false);
        setBusy(true);
        setError('');

        onBusyChange(true);

        let result: KitchenFoodReleaseResponse;

        try {

            result = await releaseKitchenFood(
                orderId,
                item.id,
                payload,
            );

        } catch (exception: unknown) {

            const message =
                exception instanceof Error
                    && exception.name === 'AbortError'
                    ? 'Waktu tunggu server habis. Hasil konfirmasi belum pasti.'
                    : exception instanceof Error
                        ? exception.message
                        : 'Konfirmasi makanan belum dapat dipastikan.';

            if (
                exception instanceof RestoOrderApiError
                && exception.status === 409
            ) {

                /*
                 * Business conflict. Never resubmit
                 * automatically with a new key.
                 * Reload authoritative order data.
                 */

                clearPending(storageKey);
                setPending(null);

                onConflict(
                    message
                    + ' Periksa ulang sisa pesanan dan makanan fisik '
                    + 'sebelum membuat konfirmasi baru.',
                );

            } else {

                /*
                 * Includes network errors, timeout,
                 * server errors and expired sessions.
                 * Retry with the exact original payload.
                 */

                setError(
                    message
                    + ' Gunakan Coba Lagi dengan akun yang sama '
                    + 'agar permintaan tidak tercatat dua kali.',
                );
            }

            return;

        } finally {

            busyRef.current = false;
            setBusy(false);
            onBusyChange(false);
        }

        /*
         * Only a confirmed server response resolves the
         * pending request successfully. A later GET failure
         * must not trigger another release.
         */

        clearPending(storageKey);
        setPending(null);

        onReleased(result);
    }

    return (
        <div className="kds-food-release-panel">

            <FoodReleaseProgress
                total={item.quantity}
                released={item.released_quantity}
                remaining={item.remaining_quantity}
                status={item.release_status}
            />

            {(saved.error || error) && (
                <div
                    className="kds-release-notice kds-release-notice-warning"
                    role="alert"
                >
                    <AlertCircle size={18} />
                    <span>{saved.error || error}</span>
                </div>
            )}

            {pending ? (
                <div className="kds-release-confirmation">
                    <strong>
                        {busy
                            ? 'Mengonfirmasi makanan keluar…'
                            : 'Konfirmasi belum dipastikan'}
                    </strong>

                    {!busy && (
                        <p>
                            Permintaan {pending.quantity} porsi
                            tersimpan. Coba lagi dengan permintaan
                            yang sama, bukan membuat pengeluaran baru.
                        </p>
                    )}

                    <button
                        type="button"
                        className="kds-button kds-button-primary kds-release-action"
                        disabled={isDisabled || Boolean(saved.error)}
                        onClick={() => void confirmRelease()}
                    >
                        {busy ? (
                            <LoaderCircle
                                size={18}
                                className="kds-spinner"
                            />
                        ) : (
                            <RefreshCw size={17} />
                        )}

                        {busy
                            ? 'Menyimpan…'
                            : 'Coba Lagi Konfirmasi'}
                    </button>
                </div>
            ) : saved.error ? null
                : item.can_release && maxQuantity > 0 ? (
                    <>
                        <div className="kds-release-controls">
                            <span>Jumlah keluar</span>

                            <div className="kds-release-stepper">
                                <button
                                    type="button"
                                    className="kds-button kds-release-step"
                                    aria-label={`Kurangi jumlah ${item.menu_name}`}
                                    disabled={
                                        isDisabled
                                        || confirming
                                        || quantity <= 1
                                    }
                                    onClick={() =>
                                        setQuantity(value => value - 1)
                                    }
                                >
                                    <Minus size={18} />
                                </button>

                                <output
                                    className="kds-release-quantity"
                                    aria-label={`Jumlah keluar ${item.menu_name}`}
                                >
                                    {quantity}
                                </output>

                                <button
                                    type="button"
                                    className="kds-button kds-release-step"
                                    aria-label={`Tambah jumlah ${item.menu_name}`}
                                    disabled={
                                        isDisabled
                                        || confirming
                                        || quantity >= maxQuantity
                                    }
                                    onClick={() =>
                                        setQuantity(value => value + 1)
                                    }
                                >
                                    <Plus size={18} />
                                </button>
                            </div>
                        </div>

                        {confirming ? (
                            <div className="kds-release-confirmation">
                                <strong>
                                    Konfirmasi {quantity} porsi
                                    {' '}{item.menu_name}?
                                </strong>

                                <p>
                                    Pastikan makanan sudah benar-benar
                                    keluar dari Kitchen. Pengeluaran
                                    akan langsung dicatat dengan
                                    tanggal operasional dan shift yang berlaku.
                                </p>

                                <div className="kds-release-confirm-actions">
                                    <button
                                        type="button"
                                        className="kds-button"
                                        disabled={isDisabled}
                                        onClick={() => setConfirming(false)}
                                    >
                                        Batal
                                    </button>

                                    <button
                                        type="button"
                                        className="kds-button kds-button-release"
                                        disabled={isDisabled || !validQuantity}
                                        onClick={() => void confirmRelease()}
                                    >
                                        <CheckCircle2 size={18} />

                                        Ya, Konfirmasi
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                type="button"
                                className="kds-button kds-button-primary kds-release-action"
                                disabled={isDisabled || !validQuantity}
                                onClick={() => setConfirming(true)}
                            >
                                <CheckCircle2 size={18} />

                                Konfirmasi Makanan Keluar
                            </button>
                        )}
                    </>
                ) : item.release_status === 'released' ? (
                    <div className="kds-release-notice kds-release-notice-success">
                        <CheckCircle2 size={18} />

                        <span>
                            Seluruh jumlah makanan telah keluar.
                        </span>
                    </div>
                ) : (
                    <div className="kds-release-notice kds-release-notice-warning">
                        <AlertCircle size={18} />

                        <span>
                            Item tidak dapat dikonfirmasi.
                            Periksa status pesanan kepada admin.
                        </span>
                    </div>
                )}
        </div>
    );
}
