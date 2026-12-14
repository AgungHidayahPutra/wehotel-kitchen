import {
    useEffect,
    useRef,
    useState,
} from 'react';

import type {
    FormEvent,
} from 'react';

import {
    X,
    Plus,
    MapPin,
    Info,
    AlertCircle,
    LoaderCircle,
    RefreshCw,
    ReceiptText,
    UserRound,
} from 'lucide-react';

import type {
    OrderLocationOption,
    PendingSessionRequest,
} from '@/types/orders';

interface Props {
    location: OrderLocationOption;

    pending: PendingSessionRequest | null;

    saving: boolean;

    error: string;

    onClose: () => void;

    onSubmit: (
        guestName: string
    ) => void;
}

export default function CreateSessionDialog({
    location,
    pending,
    saving,
    error,
    onClose,
    onSubmit,
}: Props) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const [guestName, setGuestName] =
        useState(
            pending?.payload.guest_name ?? '',
        );

    const [retrying, setRetrying] =
        useState(false);

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        const root =
            document.documentElement;

        const body = document.body;

        const rootOverflow =
            root.style.overflow;

        const bodyOverflow =
            body.style.overflow;

        root.style.overflow = 'hidden';

        body.style.overflow = 'hidden';

        if (!dialog.open) {
            dialog.showModal();
        }

        return () => {
            if (dialog.open) {
                dialog.close();
            }

            root.style.overflow =
                rootOverflow;

            body.style.overflow =
                bodyOverflow;
        };
    }, []);

    function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (saving) {
            return;
        }

        setRetrying(
            pending !== null,
        );

        onSubmit(
            guestName.trim(),
        );
    }

    return (
        <dialog
            ref={dialogRef}
            className="order-session-dialog"
            aria-labelledby="create-session-title"
            onCancel={event => {
                event.preventDefault();

                if (!saving) {
                    onClose();
                }
            }}
        >
            <form
                className="order-dialog-form"
                onSubmit={handleSubmit}
            >
                <header className="order-dialog-header">

                    <div className="create-session-heading">

                        <div className="create-session-heading-icon">
                            <ReceiptText size={25} />
                        </div>

                        <div className="create-session-heading-copy">

                            <span className="order-eyebrow">
                                RESTAURANT OPERATIONS
                            </span>

                            <h2 id="create-session-title">
                                {(saving ? retrying : pending !== null)
                                    ? 'Pemulihan Sesi Pesanan'
                                    : 'Buat Sesi Pesanan'}
                            </h2>

                            <p>
                                {(saving ? retrying : pending !== null)
                                    ? 'Lanjutkan penyimpanan sesi yang belum terkonfirmasi.'
                                    : 'Mulai pesanan baru untuk tamu.'}
                            </p>

                        </div>

                    </div>

                    <button
                        type="button"
                        className="order-icon-button create-session-close"
                        aria-label="Tutup modal"
                        disabled={saving}
                        onClick={onClose}
                    >
                        <X size={20} />
                    </button>

                </header>

                <div className="order-dialog-body">
                    <div className="order-location-preview">
                        <div className="order-location-icon">
                            <MapPin size={24} />
                        </div>

                        <div>
                            <small>
                                Lokasi pemesanan
                            </small>

                            <strong>
                                {location.name}
                                {' \u2014 '}
                                {location.code}
                            </strong>
                        </div>
                    </div>

                    <div className="order-field">
                        <label htmlFor="session-guest-name">
                            Nama tamu

                            <span>
                                {' (opsional)'}
                            </span>
                        </label>

                        <div className="create-session-input-wrapper">

                            <UserRound
                                size={19}
                                className="create-session-input-icon"
                                aria-hidden="true"
                            />

                            <input
                                id="session-guest-name"
                                type="text"
                                maxLength={150}
                                value={guestName}
                                disabled={
                                    saving
                                    || pending !== null
                                }
                                placeholder="Contoh: Pak Budi"
                                onChange={event =>
                                    setGuestName(
                                        event.target.value,
                                    )
                                }
                            />

                        </div>

                        <small>
                            Kosongkan apabila nama
                            tamu belum diketahui.
                        </small>
                    </div>

                    {pending && !saving && (
                        <div
                            className="order-notice warning"
                            role="status"
                        >
                            <AlertCircle size={20} />

                            <div>
                                <strong>
                                    Penyimpanan sesi belum terkonfirmasi
                                </strong>

                                <p>
                                    Hasil penyimpanan sebelumnya
                                    belum dapat dipastikan.
                                    Gunakan tombol Kirim Ulang
                                    untuk melanjutkan request
                                    yang sama tanpa membuat
                                    sesi ganda.
                                </p>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div
                            className="order-notice error"
                            role="alert"
                        >
                            <AlertCircle size={20} />

                            <div>
                                {error}
                            </div>
                        </div>
                    )}

                    <div className="order-notice">
                        <Info size={20} />

                        <div>
                            Satu sesi dapat digunakan
                            untuk beberapa Captain Order.
                            Buat sesi baru apabila
                            tamunya berbeda.
                        </div>
                    </div>
                </div>

                <footer className="order-dialog-footer create-session-footer">

                    <button
                        type="button"
                        className="order-button secondary create-session-button"
                        disabled={saving}
                        onClick={onClose}
                    >
                        {pending
                            ? 'Tutup'
                            : 'Batal'}
                    </button>

                    <button
                        type="submit"
                        className="order-button primary create-session-button"
                        disabled={saving}
                    >
                        {saving ? (

                            <LoaderCircle
                                size={18}
                                className="order-spinner"
                            />

                        ) : pending ? (

                            <RefreshCw size={18} />

                        ) : (

                            <Plus size={18} />

                        )}

                        <span>
                            {saving
                                ? retrying
                                    ? 'Memulihkan request...'
                                    : 'Menyimpan sesi...'
                                : pending
                                    ? 'Kirim Ulang'
                                    : 'Buat Sesi'}
                        </span>

                    </button>

                </footer>
            </form>
        </dialog>
    );
}