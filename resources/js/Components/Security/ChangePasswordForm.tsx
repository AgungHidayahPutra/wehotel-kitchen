import { useState } from 'react';

import type { FormEvent } from 'react';

import { useForm } from '@inertiajs/react';

import {
    Eye,
    EyeOff,
    KeyRound,
    LoaderCircle,
    ShieldAlert,
} from 'lucide-react';

import PasswordField from '@/Components/Users/PasswordField';

type ChangePasswordData = {
    current_password: string;
    password: string;
    password_confirmation: string;
};

export default function ChangePasswordForm() {
    const [visible, setVisible] =
        useState(false);

    const form = useForm<ChangePasswordData>({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    function submit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        form.put(
            '/account/security/password',
            {
                preserveScroll: true,

                onFinish: () => {
                    form.reset(
                        'current_password',
                        'password',
                        'password_confirmation'
                    );

                    setVisible(false);
                },
            }
        );
    }

    return (
        <article className="panel security-panel">
            <div className="security-panel-heading">
                <div className="security-panel-icon">
                    <KeyRound size={24} />
                </div>

                <div>
                    <h2>Ubah Password</h2>

                    <p>
                        Gunakan password yang kuat
                        dan hanya diketahui oleh Anda.
                    </p>
                </div>
            </div>

            <form onSubmit={submit}>
                <fieldset
                    className="security-form-body"
                    disabled={form.processing}
                >
                    <div className="master-field">
                        <label htmlFor="security-current-password">
                            Password saat ini
                        </label>

                        <div className="account-password-field">
                            <input
                                id="security-current-password"
                                type={
                                    visible
                                        ? 'text'
                                        : 'password'
                                }
                                value={
                                    form.data.current_password
                                }
                                autoComplete="current-password"
                                maxLength={72}
                                required
                                onChange={(event) =>
                                    form.setData(
                                        'current_password',
                                        event.target.value
                                    )
                                }
                            />

                            <button
                                type="button"
                                aria-label={
                                    visible
                                        ? 'Sembunyikan password'
                                        : 'Tampilkan password'
                                }
                                onClick={() =>
                                    setVisible(!visible)
                                }
                            >
                                {visible ? (
                                    <EyeOff size={18} />
                                ) : (
                                    <Eye size={18} />
                                )}
                            </button>
                        </div>

                        {form.errors.current_password && (
                            <small
                                className="master-error"
                                role="alert"
                            >
                                {form.errors.current_password}
                            </small>
                        )}
                    </div>

                    <PasswordField
                        id="security-new-password"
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
                        id="security-confirm-password"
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
                        Minimal 12 karakter,
                        maksimal 72 byte.
                        Jangan menggunakan ulang
                        password sebelumnya.
                    </small>

                    <div className="account-warning">
                        <ShieldAlert size={21} />

                        <span>
                            Setelah password diperbarui,
                            Anda akan keluar dari akun
                            dan perlu login kembali.
                        </span>
                    </div>

                    <button
                        type="submit"
                        className="master-button security-save"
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
                            : 'Simpan Password Baru'}
                    </button>
                </fieldset>
            </form>
        </article>
    );
}