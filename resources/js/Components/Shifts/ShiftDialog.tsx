import {
    useEffect,
    useId,
    useRef,
} from 'react';

import type {
    FormEvent,
    ReactNode,
} from 'react';

import {
    X,
    Save,
    Trash2,
    LoaderCircle,
} from 'lucide-react';

interface ShiftDialogProps {
    title: string;
    description: string;
    children: ReactNode;
    processing?: boolean;
    submitLabel?: string;
    wide?: boolean;
    readOnly?: boolean;
    variant?: 'default' | 'danger';
    onClose: () => void;
    onSubmit?: (
        event: FormEvent<HTMLFormElement>
    ) => void;
}

export default function ShiftDialog({
    title,
    description,
    children,
    processing = false,
    submitLabel = 'Simpan',
    wide = false,
    readOnly = false,
    variant = 'default',
    onClose,
    onSubmit,
}: ShiftDialogProps) {
    const ref = useRef<HTMLDialogElement>(null);

    const titleId = useId();

    useEffect(() => {
        const dialog = ref.current;

        if (!dialog) {
            return;
        }

        const root = document.documentElement;

        const previousOverflow =
            root.style.overflow;

        const previousScrollbarGutter =
            root.style.scrollbarGutter;

        root.style.scrollbarGutter = 'stable';

        root.style.overflow = 'hidden';

        if (!dialog.open) {
            dialog.showModal();
        }

        return () => {
            if (dialog.open) {
                dialog.close();
            }

            root.style.overflow =
                previousOverflow;

            root.style.scrollbarGutter =
                previousScrollbarGutter;
        };
    }, []);

    function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (
            !readOnly
            && !processing
            && onSubmit
        ) {
            onSubmit(event);
        }
    }

    return (
        <dialog
            ref={ref}
            className={`shift-dialog ${wide ? 'shift-dialog-wide' : ''
                }`}
            aria-labelledby={titleId}
            onCancel={event => {
                event.preventDefault();

                if (!processing) {
                    onClose();
                }
            }}
        >
            <form onSubmit={handleSubmit}>
                <header className="shift-dialog-header">
                    <div>
                        <span className="eyebrow">
                            KITCHEN OPERATIONS
                        </span>

                        <h2 id={titleId}>
                            {title}
                        </h2>

                        <p>{description}</p>
                    </div>

                    <button
                        type="button"
                        className="icon-btn"
                        disabled={processing}
                        aria-label="Tutup"
                        onClick={onClose}
                    >
                        <X size={21} />
                    </button>
                </header>

                <div className="shift-dialog-body">
                    <fieldset
                        className="shift-dialog-fields"
                        disabled={processing}
                    >
                        {children}
                    </fieldset>
                </div>

                <footer className="shift-dialog-footer">
                    {readOnly ? (
                        <button
                            type="button"
                            className="master-button"
                            onClick={onClose}
                        >
                            <X size={18} />
                            Tutup
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="master-button secondary"
                                onClick={onClose}
                                disabled={processing}
                            >
                                Batal
                            </button>

                            <button
                                type="submit"
                                className={`master-button ${variant === 'danger'
                                        ? 'shift-danger-button'
                                        : ''
                                    }`}
                                disabled={
                                    processing || !onSubmit
                                }
                            >
                                {processing ? (
                                    <LoaderCircle
                                        size={18}
                                        className="master-spinner"
                                    />
                                ) : variant === 'danger' ? (
                                    <Trash2 size={18} />
                                ) : (
                                    <Save size={18} />
                                )}

                                {processing
                                    ? 'Memproses...'
                                    : submitLabel}
                            </button>
                        </>
                    )}
                </footer>
            </form>
        </dialog>
    );
}