import { useState } from 'react';

import {
    UserRound,
    Save,
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    ShieldCheck,
} from 'lucide-react';

import CheckoutDialog
    from '../Cart/CheckoutDialog';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    GuestIdentityState,
} from '@/Hooks/useGuestIdentity';

interface Props {
    session: OrderSession;

    identity: GuestIdentityState;

    ready: boolean;

    onClose: () => void;

    onFinished: () => void;
}

export default function EditGuestDialog({
    session,
    identity,
    ready,
    onClose,
    onFinished,
}: Props) {
    const [name, setName] = useState(
        identity.pending
            ? identity.pending.guest_name ?? ''
            : session.guest_name ?? '',
    );

    const pending =
        Boolean(identity.pending);

    const normalizedName =
        name.trim() || null;

    const changed =
        normalizedName !== session.guest_name;

    const canSubmit =
        !identity.busy
        && !identity.storageError
        && (
            pending
            || (
                ready
                && changed
                && name.length <= 150
                && session.status === 'open'
            )
        );

    function close() {
        if (
            !identity.busy
            && !identity.pending
        ) {
            onClose();
        }
    }

    async function submit() {
        if (!canSubmit) return;

        const result =
            await identity.submit(
                session,
                name,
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
            title="Edit Identitas Tamu"

            subtitle={session.session_number}

            onClose={close}

            footer={
                <>
                    <button
                        type="button"

                        className="checkout-button checkout-button-secondary"

                        disabled={
                            identity.busy
                            || pending
                        }

                        onClick={close}
                    >
                        Batal
                    </button>

                    <button
                        type="button"

                        className="checkout-button checkout-button-main"

                        disabled={!canSubmit}

                        onClick={submit}
                    >
                        {identity.busy ? (
                            <LoaderCircle
                                size={18}
                                className="order-spinner"
                            />
                        ) : pending ? (
                            <RefreshCw size={18} />
                        ) : (
                            <Save size={18} />
                        )}

                        {identity.busy
                            ? 'Menyimpan...'
                            : pending
                                ? 'Coba Lagi'
                                : 'Simpan Perubahan'}
                    </button>
                </>
            }
        >
            <div className="guest-edit-current">
                <div className="guest-edit-icon">
                    <UserRound size={25} />
                </div>

                <div>
                    <span>
                        Identitas sesi saat ini
                    </span>

                    <strong>
                        {session.guest_name
                            || 'Tamu tanpa nama'}
                    </strong>

                    <small>
                        {session.location.code}
                        {' — '}
                        {session.location.name}
                    </small>
                </div>
            </div>

            <div className="guest-edit-field">
                <label htmlFor="edit-guest-name">
                    Nama tamu
                    <small>Opsional</small>
                </label>

                <input
                    id="edit-guest-name"

                    type="text"

                    value={name}

                    maxLength={150}

                    disabled={
                        identity.busy
                        || pending
                    }

                    placeholder="Masukkan nama tamu..."

                    autoComplete="off"

                    onChange={event =>
                        setName(event.target.value)
                    }
                />

                <div className="guest-edit-hint">
                    <span>
                        Kosongkan jika nama tidak diketahui.
                    </span>

                    <small>
                        {name.length} / 150
                    </small>
                </div>
            </div>

            <div className="checkout-notice">
                <ShieldCheck size={21} />

                <div>
                    <strong>
                        Pesanan tetap dipertahankan
                    </strong>

                    <p>
                        Perubahan hanya berlaku pada
                        identitas sesi dan CO berikutnya.
                        Nomor sesi, lokasi, serta CO
                        sebelumnya tidak berubah.
                    </p>
                </div>
            </div>

            {pending && (
                <div className="checkout-notice checkout-notice-warning">
                    <AlertCircle size={21} />

                    <div>
                        <strong>
                            Perubahan belum terkonfirmasi
                        </strong>

                        <p>
                            Selesaikan request yang sama
                            sebelum melakukan aktivitas
                            sesi lainnya.
                        </p>
                    </div>
                </div>
            )}

            {(identity.error || identity.storageError) && (
                <div
                    className="checkout-notice checkout-notice-warning"
                    role="alert"
                >
                    <AlertCircle size={21} />

                    <div>
                        <strong>
                            Perubahan perlu diperiksa
                        </strong>

                        <p>
                            {identity.error
                                || identity.storageError}
                        </p>
                    </div>
                </div>
            )}
        </CheckoutDialog>
    );
}