import {
    ChevronLeft,
    ChevronRight,
    History,
} from 'lucide-react';

import {
    Link,
} from '@inertiajs/react';

interface RecoveryRecord {
    id: number;

    print_job_id: number;

    destination: 'resto' | 'kitchen';

    copy_number: number;

    attempt_number: number;

    action: string;

    previous_status: string;

    new_status: string;

    reason: string;

    performed_by_username: string;

    created_at: string | null;
}

export interface RecoveryHistoryData {
    items: RecoveryRecord[];

    total: number;

    current_page: number;

    last_page: number;

    per_page: number;
}

interface Props {
    history: RecoveryHistoryData;

    refreshing?: boolean;

    onPageChange: (page: number) => void;
}

const ACTION_LABELS: Record<string, string> = {

    retry_failed: 'Retry Pencetakan Gagal',

    retry_uncertain: 'Retry Hasil Tidak Terkonfirmasi',

    confirm_completed: 'Konfirmasi Hasil Pencetakan',
};

const STATUS_LABELS: Record<string, string> = {

    failed: 'Gagal',

    uncertain: 'Belum Terkonfirmasi',

    queued: 'Menunggu',

    dispatched: 'Dispatched',

    simulated: 'Simulasi Berhasil',
};

function formatDateTime(
    value: string | null,
): string {

    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return date.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    }) + ' WIB';
}

export default function RecoveryHistory({
    history,
    refreshing = false,
    onPageChange,
}: Props) {

    if (history.total === 0) {
        return null;
    }

    return (
        <section className="pm-panel">

            <div className="pm-panel-header">

                <div className="pm-panel-title">

                    <div className="pm-panel-icon">
                        <History size={21} />
                    </div>

                    <div>
                        <h3>Riwayat Recovery</h3>

                        <p>
                            Tindakan pemulihan pencetakan
                            pada Captain Order ini
                        </p>
                    </div>

                </div>

                <span className="pm-record-count">
                    {history.total} tindakan
                </span>

            </div>

            <div className="pm-attempt-list">

                {history.items.map(record => (

                    <article
                        key={record.id}
                        className="pm-attempt-card"
                    >

                        <div className="pm-attempt-header">

                            <div>
                                <h4>
                                    {ACTION_LABELS[record.action]
                                        ?? record.action}
                                </h4>

                                <p>
                                    {formatDateTime(
                                        record.created_at,
                                    )}
                                </p>
                            </div>

                            <span className="pm-status pm-status--green">
                                Tercatat
                            </span>

                        </div>

                        <dl className="pm-detail-fields">

                            <div className="pm-detail-field">
                                <dt>Print Job</dt>

                                <dd>
                                    <Link
                                        href={`/admin/printing/${record.print_job_id}`}
                                        className="pm-back-link"
                                    >
                                        #{record.print_job_id}
                                    </Link>
                                </dd>
                            </div>

                            <div className="pm-detail-field">
                                <dt>Tujuan Cetak</dt>

                                <dd>
                                    {record.destination.toUpperCase()}
                                </dd>
                            </div>

                            <div className="pm-detail-field">
                                <dt>Nomor Salinan</dt>

                                <dd>
                                    {record.copy_number === 1
                                        ? 'Original'
                                        : `Copy ${record.copy_number}`}
                                </dd>
                            </div>

                            <div className="pm-detail-field">
                                <dt>Percobaan</dt>

                                <dd>
                                    #{record.attempt_number}
                                </dd>
                            </div>

                            <div className="pm-detail-field">
                                <dt>Status Sebelumnya</dt>

                                <dd>
                                    {STATUS_LABELS[
                                        record.previous_status
                                    ] ?? record.previous_status}
                                </dd>
                            </div>

                            <div className="pm-detail-field">
                                <dt>Status Hasil Recovery</dt>

                                <dd>
                                    {STATUS_LABELS[
                                        record.new_status
                                    ] ?? record.new_status}
                                </dd>
                            </div>

                            <div className="pm-detail-field">
                                <dt>Admin</dt>

                                <dd>
                                    {record.performed_by_username}
                                </dd>
                            </div>

                        </dl>

                        <div className="pm-recovery-reason">

                            <strong>
                                Alasan Recovery
                            </strong>

                            <p>{record.reason}</p>

                        </div>

                    </article>
                ))}

            </div>

            {history.last_page > 1 && (

                <div className="pm-recovery-pagination">

                    <button
                        type="button"
                        className="pm-refresh-button"
                        disabled={
                            refreshing
                            || history.current_page <= 1
                        }
                        onClick={() =>
                            onPageChange(
                                history.current_page - 1,
                            )
                        }
                    >
                        <ChevronLeft size={17} />

                        Sebelumnya
                    </button>

                    <span>
                        Halaman {history.current_page}
                        {' dari '}
                        {history.last_page}
                    </span>

                    <button
                        type="button"
                        className="pm-refresh-button"
                        disabled={
                            refreshing
                            || history.current_page
                            >= history.last_page
                        }
                        onClick={() =>
                            onPageChange(
                                history.current_page + 1,
                            )
                        }
                    >
                        Berikutnya

                        <ChevronRight size={17} />
                    </button>

                </div>

            )}

        </section>
    );
}