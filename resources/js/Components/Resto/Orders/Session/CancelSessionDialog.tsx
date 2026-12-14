import { useState } from 'react';

import {
    CircleX,
    TriangleAlert,
    MapPin,
    UserRound,
    ReceiptText,
    LoaderCircle,
    RefreshCw,
    ShieldCheck,
    AlertCircle,
} from 'lucide-react';

import CheckoutDialog
    from '../Cart/CheckoutDialog';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    SessionCancellationState,
} from '@/Hooks/useSessionCancellation';

interface Props {
    session: OrderSession;

    cancellation: SessionCancellationState;

    ready: boolean;

    onClose: () => void;

    onFinished: () => void;
}

export default function CancelSessionDialog({
    session,
    cancellation,
    ready,
    onClose,
    onFinished,
}: Props) {
    const [confirmed, setConfirmed] =
        useState(false);

    const pending =
        Boolean(cancellation.pending);

    const eligible =
        session.status === 'open'
        && session.orders_count === 0
        && Boolean(session.latest_event_id);

    const canSubmit =
        !cancellation.busy
        && !cancellation.storageError
        && (
            pending
            || (
                ready
                && eligible
                && confirmed
            )
        );

    function close() {
        if (
            !cancellation.busy
            && !cancellation.pending
        ) {
            onClose();
        }
    }

    async function submit() {
        if (!canSubmit) return;

        const result =
            await cancellation.submit(
                session,
            );

        if (
            result === 'success'
            || result === 'rejected'
        ) {
            onFinished();
        }
    }

    return (
        <CheckoutDialog
            title="Batalkan Sesi"

            subtitle={session.session_number}

            onClose={close}

            footer={
                <>
                    <button
                        type="button"

                        className="checkout-button checkout-button-secondary"

                        disabled={
                            cancellation.busy
                            || pending
                        }

                        onClick={close}
                    >
                        Kembali
                    </button>

                    <button
                        type="button"

                        className="checkout-button session-cancel-confirm"

                        disabled={!canSubmit}

                        onClick={submit}
                    >
                        {cancellation.busy ? (
                            <LoaderCircle
                                size={18}
                                className="order-spinner"
                            />
                        ) : pending ? (
                            <RefreshCw size={18} />
                        ) : (
                            <CircleX size={18} />
                        )}

                        {cancellation.busy
                            ? 'Memproses...'
                            : pending
                                ? 'Coba Lagi'
                                : 'Batalkan Sesi'}
                    </button>
                </>
            }
        >
            {/* Warning */}

            <div className="session-cancel-warning">
                <div className="session-cancel-warning-icon">
                    <TriangleAlert size={27} />
                </div>

                <div>
                    <strong>
                        Apakah Anda yakin?
                    </strong>

                    <p>
                        Sesi ini akan dikeluarkan
                        dari daftar sesi aktif.
                        Sesi yang telah dibatalkan
                        tidak dapat digunakan
                        untuk membuat pesanan baru.
                    </p>
                </div>
            </div>

            {/* Session Information */}

            <div className="session-cancel-summary">

                <div className="session-cancel-guest">
                    <div className="session-cancel-guest-icon">
                        <UserRound size={25} />
                    </div>

                    <div>
                        <small>
                            Identitas tamu
                        </small>

                        <strong>
                            {session.guest_name
                                || 'Tamu tanpa nama'}
                        </strong>

                        <span>
                            {session.session_number}
                        </span>
                    </div>
                </div>

                <div className="session-cancel-summary-row">
                    <span>
                        <MapPin size={17} />

                        Lokasi
                    </span>

                    <strong>
                        {session.location.code}
                        {' — '}
                        {session.location.name}
                    </strong>
                </div>

                <div className="session-cancel-summary-row">
                    <span>
                        <ReceiptText size={17} />

                        Captain Order
                    </span>

                    <strong>
                        {session.orders_count} CO
                    </strong>
                </div>

                <div className="session-cancel-summary-row">
                    <span>
                        Total pesanan
                    </span>

                    <strong>
                        {session.ordered_quantity} qty
                    </strong>
                </div>

            </div>

            {/* History Protection */}

            <div className="checkout-notice">
                <ShieldCheck size={21} />

                <div>
                    <strong>
                        Riwayat tetap disimpan
                    </strong>

                    <p>
                        Pembatalan tidak menghapus
                        data sesi. Nama tamu,
                        nomor sesi, lokasi dan
                        riwayat aktivitas tetap
                        dipertahankan.
                    </p>
                </div>
            </div>

            {/* Confirmation */}

            {!pending && (
                <label className="session-cancel-checkbox">
                    <input
                        type="checkbox"

                        checked={confirmed}

                        disabled={
                            cancellation.busy
                            || !eligible
                            || !ready
                        }

                        onChange={event =>
                            setConfirmed(
                                event.target.checked,
                            )
                        }
                    />

                    <span>
                        Saya memastikan tidak ada
                        pesanan yang belum dikirim
                        atau belum terkonfirmasi,
                        dan ingin membatalkan sesi ini.
                    </span>
                </label>
            )}

            {/* Pending Request */}

            {pending && (
                <div className="checkout-notice checkout-notice-warning">
                    <AlertCircle size={21} />

                    <div>
                        <strong>
                            Pembatalan belum terkonfirmasi
                        </strong>

                        <p>
                            Jangan membuat pesanan
                            atau mengubah sesi ini.
                            Sambungkan kembali jaringan
                            dan klik Coba Lagi.
                        </p>
                    </div>
                </div>
            )}

            {/* Error Information */}

            {(
                cancellation.error
                || cancellation.storageError
            ) && (
                    <div
                        className="checkout-notice checkout-notice-warning"

                        role="alert"
                    >
                        <AlertCircle size={21} />

                        <div>
                            <strong>
                                Pembatalan perlu diperiksa
                            </strong>

                            <p>
                                {cancellation.error
                                    || cancellation.storageError}
                            </p>
                        </div>
                    </div>
                )}
        </CheckoutDialog>
    );
}