import { useEffect, useRef } from 'react';

import type { FormEvent } from 'react';

import { useForm } from '@inertiajs/react';

import {
    X,
    KeyRound,
    LoaderCircle,
    ShieldAlert,
} from 'lucide-react';

import PasswordField from './PasswordField';

import type {
    UserRecord,
} from '@/types/users';

interface ResetPasswordFormProps {
    record: UserRecord;
    onClose: () => void;
}

type ResetPasswordData = {
    password: string;
    password_confirmation: string;
    account?: string;
};

export default function ResetPasswordForm({
    record,
    onClose,
}: ResetPasswordFormProps) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const form = useForm<ResetPasswordData>({
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, []);

    function submit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        form.put(
            `/admin/users/${record.id}/password`,
            {
                preserveScroll: true,

                onSuccess: () => {
                    form.reset();
                    onClose();
                },
            }
        );
    }

    return (
        <dialog
            ref={dialogRef}
            className="location-dialog account-dialog"
            aria-labelledby="reset-password-title"
            onCancel={(event) => {
                event.preventDefault();

                if (!form.processing) {
                    onClose();
                }
            }}
        >
            <div className="location-dialog-header">
                <div>
                    <span className="eyebrow">
                        ACCOUNT SECURITY
                    </span>

                    <h2 id="reset-password-title">
                        Reset Password
                    </h2>

                    <p>
                        {record.name} · {record.username}
                    </p>
                </div>

                <button
                    type="button"
                    className="icon-btn"
                    disabled={form.processing}
                    onClick={onClose}
                    aria-label="Tutup form"
                >
                    <X size={21} />
                </button>
            </div>

            <form onSubmit={submit}>
                <fieldset
                    className="location-form-body"
                    disabled={form.processing}
                >
                    <div className="account-warning">
                        <ShieldAlert size={21} />

                        <span>
                            Password lama tidak dapat
                            digunakan lagi. Sesi login
                            pengguna yang tersimpan dalam
                            database akan dicabut.
                        </span>
                    </div>

                    <PasswordField
                        id="reset-password"
                        label="Password baru"
                        value={form.data.password}
                        error={form.errors.password}
                        onChange={(value) =>
                            form.setData(
                                'password',
                                value
                            )
                        }
                    />

                    <PasswordField
                        id="reset-password-confirmation"
                        label="Konfirmasi password baru"
                        value={
                            form.data.password_confirmation
                        }
                        error={
                            form.errors.password_confirmation
                        }
                        onChange={(value) =>
                            form.setData(
                                'password_confirmation',
                                value
                            )
                        }
                    />

                    <small className="master-hint">
                        Minimal 12 karakter.
                        Berikan password baru secara aman
                        kepada pengguna terkait.
                    </small>

                    {form.errors.account && (
                        <div
                            className="account-error"
                            role="alert"
                        >
                            {form.errors.account}
                        </div>
                    )}
                </fieldset>

                <div className="location-dialog-footer">
                    <button
                        type="button"
                        className="master-button secondary"
                        disabled={form.processing}
                        onClick={onClose}
                    >
                        Batal
                    </button>

                    <button
                        type="submit"
                        className="master-button"
                        disabled={form.processing}
                    >
                        {form.processing ? (
                            <LoaderCircle
                                size={18}
                                className="master-spinner"
                            />
                        ) : (
                            <KeyRound size={18} />
                        )}

                        {form.processing
                            ? 'Memperbarui...'
                            : 'Reset Password'}
                    </button>
                </div>
            </form>
        </dialog>
    );
}