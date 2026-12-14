import {
    useEffect,
    useRef,
} from 'react';

import {
    Trash2,
    X,
    AlertTriangle,
} from 'lucide-react';

interface Props {
    totalQuantity: number;

    onClose: () => void;
    onConfirm: () => void;
}

export default function ClearCartDialog({
    totalQuantity,
    onClose,
    onConfirm,
}: Props) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) return;

        const root = document.documentElement;
        const body = document.body;

        const rootOverflow = root.style.overflow;
        const bodyOverflow = body.style.overflow;

        root.style.overflow = 'hidden';
        body.style.overflow = 'hidden';

        if (!dialog.open) {
            dialog.showModal();
        }

        return () => {
            if (dialog.open) {
                dialog.close();
            }

            root.style.overflow = rootOverflow;
            body.style.overflow = bodyOverflow;
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            className="order-session-dialog cart-clear-dialog"
            aria-labelledby="clear-cart-title"
            onCancel={event => {
                event.preventDefault();
                onClose();
            }}
        >
            <div className="order-dialog-form">
                <header className="order-dialog-header">
                    <div>
                        <span className="order-eyebrow">
                            RESTAURANT OPERATIONS
                        </span>

                        <h2 id="clear-cart-title">
                            Kosongkan Keranjang?
                        </h2>

                        <p>
                            Konfirmasi penghapusan draft.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="order-icon-button"
                        aria-label="Tutup modal"
                        onClick={onClose}
                    >
                        <X size={20} />
                    </button>
                </header>

                <div className="order-dialog-body">
                    <div className="order-notice warning">
                        <AlertTriangle size={22} />

                        <div>
                            Seluruh {totalQuantity} qty
                            beserta catatan pada keranjang
                            ini akan dihapus.

                            <p>
                                Sesi tamu dan Captain Order
                                yang sudah tersimpan tidak
                                akan dihapus.
                            </p>
                        </div>
                    </div>
                </div>

                <footer className="order-dialog-footer">
                    <button
                        type="button"
                        className="order-button secondary"
                        autoFocus
                        onClick={onClose}
                    >
                        Batal
                    </button>

                    <button
                        type="button"
                        className="order-button cart-danger-button"
                        onClick={onConfirm}
                    >
                        <Trash2 size={17} />

                        Kosongkan
                    </button>
                </footer>
            </div>
        </dialog>
    );
}