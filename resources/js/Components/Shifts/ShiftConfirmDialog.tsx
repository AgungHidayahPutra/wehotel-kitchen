import {
    Trash2,
    CalendarCheck,
} from 'lucide-react';

import ShiftDialog from './ShiftDialog';

interface Props {
    title: string;
    description: string;
    message: string;
    confirmLabel: string;
    variant?: 'default' | 'danger';
    processing?: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export default function ShiftConfirmDialog({
    title,
    description,
    message,
    confirmLabel,
    variant = 'default',
    processing = false,
    onClose,
    onConfirm,
}: Props) {
    const danger = variant === 'danger';

    const Icon = danger
        ? Trash2
        : CalendarCheck;

    return (
        <ShiftDialog
            title={title}
            description={description}
            processing={processing}
            submitLabel={confirmLabel}
            variant={variant}
            onClose={onClose}
            onSubmit={event => {
                event.preventDefault();

                if (!processing) {
                    onConfirm();
                }
            }}
        >
            <div className="shift-confirm-content">
                <div
                    className={`shift-confirm-icon ${danger ? 'danger' : 'normal'
                        }`}
                >
                    <Icon size={28} />
                </div>

                <p>{message}</p>
            </div>
        </ShiftDialog>
    );
}