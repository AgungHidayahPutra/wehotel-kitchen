import { useState } from 'react';

import type { FormEvent } from 'react';

import { Head, useForm } from '@inertiajs/react';

import {
    Eye,
    EyeOff,
    ArrowRight,
    ShieldCheck,
    Utensils,
} from 'lucide-react';

import Brand from '@/Components/Brand';

import type { LoginFormData } from '@/types';

export default function Login() {
    const {
        data,
        setData,
        post,
        processing,
        errors,
        reset,
    } = useForm<LoginFormData>({
        username: '',
        password: '',
    });

    const [showPassword, setShowPassword] =
        useState<boolean>(false);

    const submit = (
        event: FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault();

        if (processing) {
            return;
        }

        post('/login', {
            onFinish: () => {
                reset('password');
            },
        });
    };

    return (
        <main className="login-layout">
            <Head title="Masuk" />

            <section className="login-brand">
                <Brand />

                <div className="login-intro">
                    <span className="eyebrow">
                        WE HOTEL · INTERNAL SYSTEM
                    </span>

                    <h1>
                        Every order.
                        <br />

                        Every shift.
                        <br />

                        <em>In sync.</em>
                    </h1>

                    <p>
                        Ruang kerja digital untuk
                        pemesanan resto, operasional
                        kitchen, dan pelaporan
                        Food & Beverage.
                    </p>

                    <div className="login-emblem">
                        <Utensils
                            size={90}
                            strokeWidth={1}
                        />
                    </div>
                </div>

                <div className="login-footer">
                    Food & Beverage Department
                </div>
            </section>

            <section className="login-main">
                <div className="login-form">
                    <div className="eyebrow">
                        SELAMAT DATANG
                    </div>

                    <h2>
                        Masuk ke WE KITCHEN
                    </h2>

                    <p>
                        Gunakan akun yang diberikan
                        oleh administrator hotel.
                    </p>

                    <form onSubmit={submit}>
                        <label htmlFor="username">
                            Username
                        </label>

                        <input
                            id="username"
                            name="username"
                            type="text"
                            autoComplete="username"
                            autoCapitalize="none"
                            spellCheck={false}
                            autoFocus
                            value={data.username}
                            onChange={(event) => {
                                setData(
                                    'username',
                                    event.target.value,
                                );
                            }}
                            required
                            placeholder="Masukkan username"
                            aria-invalid={
                                Boolean(errors.username)
                            }
                        />

                        {errors.username && (
                            <p
                                className="error"
                                role="alert"
                            >
                                {errors.username}
                            </p>
                        )}

                        <label htmlFor="password">
                            Password
                        </label>

                        <div className="password-field">
                            <input
                                id="password"
                                name="password"
                                type={
                                    showPassword
                                        ? 'text'
                                        : 'password'
                                }
                                autoComplete="current-password"
                                value={data.password}
                                onChange={(event) => {
                                    setData(
                                        'password',
                                        event.target.value,
                                    );
                                }}
                                required
                                placeholder="Masukkan password"
                                aria-invalid={
                                    Boolean(errors.password)
                                }
                            />

                            <button
                                type="button"
                                className="icon-btn"
                                aria-label={
                                    showPassword
                                        ? 'Sembunyikan password'
                                        : 'Tampilkan password'
                                }
                                onClick={() => {
                                    setShowPassword(
                                        (current) => !current,
                                    );
                                }}
                            >
                                {showPassword ? (
                                    <EyeOff size={19} />
                                ) : (
                                    <Eye size={19} />
                                )}
                            </button>
                        </div>

                        {errors.password && (
                            <p
                                className="error"
                                role="alert"
                            >
                                {errors.password}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="primary"
                            disabled={processing}
                        >
                            {processing
                                ? 'Memproses...'
                                : 'Masuk'}

                            <ArrowRight size={18} />
                        </button>
                    </form>

                    <div className="security-note">
                        <ShieldCheck size={18} />

                        Akses internal untuk
                        petugas berwenang.
                    </div>
                </div>
            </section>
        </main>
    );
}