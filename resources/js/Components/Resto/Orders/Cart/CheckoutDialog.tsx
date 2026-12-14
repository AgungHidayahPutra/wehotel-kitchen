import {
    useEffect,
    useId,
    useRef,
} from 'react';

import type {
    ReactNode,
} from 'react';

import {
    X,
} from 'lucide-react';

interface Props {
    title: string;

    subtitle: string;

    children: ReactNode;

    footer: ReactNode;

    onClose: () => void;
}

export default function CheckoutDialog({
    title,
    subtitle,
    children,
    footer,
    onClose,
}: Props) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        const root =
            document.documentElement;

        const body =
            document.body;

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

    return (
        <dialog
            ref={dialogRef}
            className="checkout-dialog"
            aria-labelledby={titleId}
            onCancel={event => {
                event.preventDefault();

                onClose();
            }}
        >
            <div className="checkout-dialog-shell">

                <header className="checkout-dialog-header">
                    <div>
                        <span className="order-eyebrow">
                            RESTAURANT OPERATIONS
                        </span>

                        <h2 id={titleId}>
                            {title}
                        </h2>

                        <p>
                            {subtitle}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="checkout-close-button"
                        aria-label="Tutup modal"
                        onClick={onClose}
                    >
                        <X size={21} />
                    </button>
                </header>

                <div className="checkout-dialog-body">
                    {children}
                </div>

                <footer className="checkout-dialog-footer">
                    {footer}
                </footer>
            </div>
        </dialog>
    );
}