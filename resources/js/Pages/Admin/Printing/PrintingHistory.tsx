import { Link } from '@inertiajs/react';

import {
    ChevronLeft,
    ChevronRight,
    Clock3,
    Eye,
    History,
    Printer,
} from 'lucide-react';

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

interface PrintingActivity {
    id: number;
    captain_order_id: number;
    destination: 'resto' | 'kitchen';
    activity: 'automatic' | 'reprint';
    status: string;
    requested_by_username: string | null;
    reason: string | null;
    attempt_count: number;
    created_at: string | null;
    finished_at: string | null;
}

export interface PrintingHistoryData {
    items: PrintingActivity[];
    total: number;
    current_page: number;
    last_page: number;
    per_page: number;
    from: number | null;
    to: number | null;
}

interface Props {
    history: PrintingHistoryData;
    currentJobId: number;
    coNumber: string | null;
    refreshing?: boolean;
    onPageChange: (page: number) => void;
}

/*
|--------------------------------------------------------------------------
| Status Configuration
|--------------------------------------------------------------------------
*/

const STATUS_CONFIG: Record<
    string,
    {
        label: string;
        color: string;
    }
> = {

    queued: {
        label: 'Menunggu',
        color: 'neutral',
    },

    claimed: {
        label: 'Claimed',
        color: 'blue',
    },

    dispatching: {
        label: 'Diproses',
        color: 'blue',
    },

    dispatched: {
        label: 'Dispatched',
        color: 'green',
    },

    simulated: {
        label: 'Simulated',
        color: 'purple',
    },

    failed: {
        label: 'Gagal',
        color: 'red',
    },

    uncertain: {
        label: 'Uncertain',
        color: 'amber',
    },

    cancelled: {
        label: 'Dibatalkan',
        color: 'neutral',
    },
};

/*
|--------------------------------------------------------------------------
| Format Helpers
|--------------------------------------------------------------------------
*/

function formatDateTime(
    value: string | null
): string {

    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return new Intl.DateTimeFormat(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        }
    ).format(date) + ' WIB';
}

function StatusBadge({
    status,
}: {
    status: string;
}) {

    const config = STATUS_CONFIG[status];

    return (

        <span
            className={
                `pm-status pm-status--${config?.color ?? 'neutral'
                }`
            }
        >

            <span className="pm-status-dot" />

            {config?.label ?? status}

        </span>
    );
}

/*
|--------------------------------------------------------------------------
| Printing History
|--------------------------------------------------------------------------
*/

export default function PrintingHistory({
    history,
    currentJobId,
    coNumber,
    refreshing = false,
    onPageChange,
}: Props) {

    return (

        <section
            className="pm-panel pm-printing-history"
            aria-busy={refreshing}
        >

            <div className="pm-panel-header">

                <div className="pm-panel-title">

                    <div className="pm-panel-icon">
                        <History size={20} />
                    </div>

                    <div>

                        <h3>
                            Riwayat Aktivitas Pencetakan
                        </h3>

                        <p>
                            Seluruh aktivitas cetak CO
                            {' '}
                            {coNumber ?? '—'}
                        </p>

                    </div>

                </div>

                <span className="pm-record-count">

                    {history.total} aktivitas

                </span>

            </div>

            {history.items.length > 0 ? (

                <>

                    <div className="pm-table-wrapper">

                        <table className="pm-table pm-history-table">

                            <thead>

                                <tr>

                                    <th>Waktu Permintaan</th>

                                    <th>Tujuan</th>

                                    <th>Aktivitas</th>

                                    <th>Diminta Oleh</th>

                                    <th>Status</th>

                                    <th>Aksi</th>

                                </tr>

                            </thead>

                            <tbody>

                                {history.items.map((item) => (

                                    <tr key={item.id}>

                                        <td>

                                            <div className="pm-history-time">

                                                <strong>

                                                    {formatDateTime(
                                                        item.created_at
                                                    )}

                                                </strong>

                                                {item.finished_at && (

                                                    <small>

                                                        Selesai:
                                                        {' '}

                                                        {formatDateTime(
                                                            item.finished_at
                                                        )}

                                                    </small>

                                                )}

                                            </div>

                                        </td>

                                        <td>

                                            <span
                                                className={
                                                    `pm-destination pm-destination--${item.destination}`
                                                }
                                            >

                                                {item.destination.toUpperCase()}

                                            </span>

                                        </td>

                                        <td className="pm-history-activity">

                                            <div className="pm-history-activity-title">

                                                <Printer size={15} />

                                                <strong>

                                                    {item.activity === 'automatic'

                                                        ? 'Cetak Otomatis'

                                                        : 'Cetak Ulang'
                                                    }

                                                </strong>

                                            </div>

                                            {item.reason && (

                                                <p className="pm-history-reason">

                                                    Alasan: {item.reason}

                                                </p>

                                            )}

                                        </td>

                                        <td>

                                            {item.requested_by_username ?? '—'}

                                        </td>

                                        <td>

                                            <div className="pm-history-status">

                                                <StatusBadge
                                                    status={item.status}
                                                />

                                                <small>

                                                    {item.attempt_count} attempt

                                                </small>

                                            </div>

                                        </td>

                                        <td>

                                            {item.id === currentJobId ? (

                                                <span className="pm-history-current">

                                                    Sedang dibuka

                                                </span>

                                            ) : (

                                                <Link
                                                    href={`/admin/printing/${item.id}`}
                                                    className="pm-detail-button"
                                                >

                                                    <Eye size={15} />

                                                    Detail

                                                </Link>

                                            )}

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                    <div className="pm-pagination">

                        <div className="pm-pagination-info">

                            Menampilkan
                            {' '}

                            <strong>

                                {history.from ?? 0}
                                {' – '}
                                {history.to ?? 0}

                            </strong>

                            {' '}dari{' '}

                            <strong>
                                {history.total}
                            </strong>

                            {' '}aktivitas

                        </div>

                        <div className="pm-pagination-controls">

                            <button
                                type="button"
                                className="pm-pagination-button"
                                disabled={
                                    refreshing ||
                                    history.current_page <= 1
                                }
                                onClick={() =>
                                    onPageChange(
                                        history.current_page - 1
                                    )
                                }
                            >

                                <ChevronLeft size={15} />

                                Sebelumnya

                            </button>

                            <span className="pm-page-number">

                                {history.current_page}
                                {' / '}
                                {history.last_page}

                            </span>

                            <button
                                type="button"
                                className="pm-pagination-button"
                                disabled={
                                    refreshing ||
                                    history.current_page >=
                                    history.last_page
                                }
                                onClick={() =>
                                    onPageChange(
                                        history.current_page + 1
                                    )
                                }
                            >

                                Berikutnya

                                <ChevronRight size={15} />

                            </button>

                        </div>

                    </div>

                </>

            ) : (

                <div className="pm-empty">

                    <Clock3 size={38} />

                    <h4>

                        Belum ada aktivitas pencetakan

                    </h4>

                    <p>

                        Riwayat pencetakan akan muncul
                        ketika print job tersedia.

                    </p>

                </div>

            )}

            <div className="pm-gateway-information">

                <History size={17} />

                <p>

                    Riwayat ini mencakup pencetakan
                    Resto dan Kitchen untuk Captain
                    Order yang sama.

                    {' '}

                    Pencetakan ulang tidak mengubah
                    jumlah pesanan maupun status
                    sesi tamu.

                </p>

            </div>

        </section>
    );
}