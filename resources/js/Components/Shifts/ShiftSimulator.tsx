import { useState } from 'react';

import type { FormEvent } from 'react';

import {
    Calculator,
    Clock3,
    CalendarDays,
    LoaderCircle,
} from 'lucide-react';

import type { ReportingShift } from '@/types/shifts';

import {
    formatDate,
    formatDateTime,
} from '@/utils/shiftTime';

interface Props {
    serverNow: string;
}

interface ResolveResponse {
    resolved: boolean;
    data: ReportingShift | null;
}

export default function ShiftSimulator({
    serverNow,
}: Props) {
    const [date, setDate] = useState(
        serverNow.slice(0, 10),
    );

    const [time, setTime] = useState(
        serverNow.slice(11, 16),
    );

    const [loading, setLoading] = useState(false);

    const [result, setResult] =
        useState<ResolveResponse | null>(null);

    const [error, setError] = useState('');

    async function simulate(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (!date || !time || loading) {
            return;
        }

        setLoading(true);
        setError('');
        setResult(null);

        try {
            const params = new URLSearchParams({
                at: `${date} ${time}`,
            });

            const response = await fetch(
                `/admin/shifts/resolve?${params.toString()}`,
                {
                    credentials: 'same-origin',
                    cache: 'no-store',

                    headers: {
                        Accept: 'application/json',
                    },
                },
            );

            if (!response.ok) {
                if (
                    response.status === 401
                    || response.status === 403
                    || response.status === 419
                ) {
                    throw new Error(
                        'Akses tidak tersedia. Silakan periksa sesi login.',
                    );
                }

                throw new Error(
                    'Simulasi gagal. Periksa tanggal dan jam yang dimasukkan.',
                );
            }

            const data: ResolveResponse =
                await response.json();

            setResult(data);
        } catch (exception) {
            setError(
                exception instanceof Error
                    ? exception.message
                    : 'Terjadi kesalahan saat melakukan simulasi.',
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <article className="panel shift-simulation-panel">
            <div className="shift-section-heading">
                <div>
                    <h2>Simulasi Shift Otomatis</h2>

                    <p>
                        Periksa shift laporan berdasarkan
                        tanggal dan jam pencatatan.
                    </p>
                </div>

                <Calculator size={25} />
            </div>

            <form
                className="shift-simulation-form"
                onSubmit={simulate}
            >
                <div className="shift-form-grid">
                    <div className="master-field">
                        <label htmlFor="simulation-date">
                            Tanggal pencatatan
                        </label>

                        <input
                            id="simulation-date"
                            type="date"
                            required
                            disabled={loading}
                            value={date}
                            onChange={event => {
                                setDate(event.target.value);
                                setResult(null);
                                setError('');
                            }}
                        />
                    </div>

                    <div className="master-field">
                        <label htmlFor="simulation-time">
                            Jam pencatatan (WIB)
                        </label>

                        <input
                            id="simulation-time"
                            type="time"
                            required
                            disabled={loading}
                            value={time}
                            onChange={event => {
                                setTime(event.target.value);
                                setResult(null);
                                setError('');
                            }}
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    className="master-button"
                    disabled={loading}
                >
                    {loading
                        ? <LoaderCircle
                            size={18}
                            className="master-spinner"
                        />
                        : <Calculator size={18} />}

                    {loading
                        ? 'Memproses...'
                        : 'Jalankan Simulasi'}
                </button>
            </form>

            {error && (
                <div className="account-error" role="alert">
                    {error}
                </div>
            )}

            {result && !result.resolved && (
                <div className="account-warning" role="status">
                    Belum ada jadwal yang dipublikasikan
                    dan berlaku pada waktu tersebut.
                </div>
            )}

            {result?.resolved && result.data && (
                <div className="shift-simulation-result" role="status">
                    <span>HASIL SIMULASI</span>

                    <h2>{result.data.shift_name} Shift</h2>

                    <div className="shift-result-details">
                        <div>
                            <CalendarDays size={21} />

                            <div>
                                <small>Tanggal operasional</small>

                                <strong>
                                    {formatDate(result.data.operational_date)}
                                </strong>
                            </div>
                        </div>

                        <div>
                            <Clock3 size={21} />

                            <div>
                                <small>Shift dimulai</small>

                                <strong>
                                    {formatDateTime(result.data.starts_at)}
                                    {' WIB'}
                                </strong>
                            </div>
                        </div>

                        <div>
                            <Clock3 size={21} />

                            <div>
                                <small>Shift berakhir</small>

                                <strong>
                                    {formatDateTime(result.data.ends_at)}
                                    {' WIB'}
                                </strong>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <small className="master-hint">
                Simulasi hanya membaca konfigurasi yang
                telah dipublikasikan. Tidak membuat transaksi
                atau mengubah data apa pun.
            </small>
        </article>
    );
}