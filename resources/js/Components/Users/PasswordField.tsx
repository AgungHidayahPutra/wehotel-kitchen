import { useState } from 'react';

import {
    Eye,
    EyeOff,
} from 'lucide-react';

interface PasswordFieldProps {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
}

export default function PasswordField({
    id,
    label,
    value,
    onChange,
    error,
}: PasswordFieldProps) {
    const [visible, setVisible] =
        useState(false);

    return (
        <div className="master-field">
            <label htmlFor={id}>
                {label}
            </label>

            <div className="account-password-field">
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    value={value}
                    minLength={12}
                    maxLength={72}
                    autoComplete="new-password"
                    required
                    onChange={(event) =>
                        onChange(event.target.value)
                    }
                />

                <button
                    type="button"
                    onClick={() =>
                        setVisible(!visible)
                    }
                    aria-label={
                        visible
                            ? 'Sembunyikan password'
                            : 'Tampilkan password'
                    }
                >
                    {visible ? (
                        <EyeOff size={18} />
                    ) : (
                        <Eye size={18} />
                    )}
                </button>
            </div>

            {error && (
                <small
                    className="master-error"
                    role="alert"
                >
                    {error}
                </small>
            )}
        </div>
    );
}