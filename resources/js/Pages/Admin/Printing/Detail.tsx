import { Head, Link, router } from '@inertiajs/react';

import {
    AlertCircle,
    AlertTriangle,
    ArrowLeft,
    Clock3,
    FileText,
    History,
    Info,
    Printer,
    RefreshCw,
    Server,
} from 'lucide-react';

import { useState } from 'react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import ReprintPanel from './ReprintPanel';

import PrintingHistory from './PrintingHistory';

import RecoveryPanel from './RecoveryPanel';

import RecoveryHistory from './RecoveryHistory';

import type {
    RecoveryAvailability,
} from './RecoveryPanel';

import type {
    RecoveryHistoryData,
} from './RecoveryHistory';

import type {
    PrintingHistoryData,
} from './PrintingHistory';

import type {
    ReprintAvailability,
} from './ReprintPanel';

import '../../../../css/print-management.css';

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

interface PrintJob {
    id: number;
    captain_order_id: number;

    co_number: string | null;
    co_date: string | null;
    session_number: string | null;

    location_code: string | null;
    location_name: string | null;
    guest_name: string | null;
    writer_name: string | null;

    total_quantity: number;

    destination: 'resto' | 'kitchen';
    status: string;
    copy_number: number;

    reprint_of_job_id: number | null;

    reprint_reason: string | null;

    payload_version: number;

    attempt_count: number;

    requested_by_user_id: number;
    requested_by_username: string | null;

    created_at: string | null;
    available_at: string | null;
    claim_expires_at: string | null;
    finished_at: string | null;
}

interface PrintAttempt {
    id: number;
    attempt_number: number;

    gateway_id: string;
    driver_mode: string;
    printer_name: string | null;

    status: string;
    spooler_job_id: string | null;
    error_code: string | null;

    started_at: string | null;
    dispatch_started_at: string | null;
    finished_at: string | null;
}

interface Props {
    job: PrintJob;

    attempts: PrintAttempt[];

    reprint: ReprintAvailability;

    printing_history: PrintingHistoryData;

    recovery: RecoveryAvailability;

    recovery_history: RecoveryHistoryData;

    receipt: {
        columns: number;
        text: string | null;
        error: string | null;
    };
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
        description: string;
    }
> = {

    queued: {
        label: 'Menunggu',
        color: 'neutral',
        description: 'Menunggu diambil oleh gateway.',
    },

    claimed: {
        label: 'Claimed',
        color: 'blue',
        description: 'Print job sudah diambil oleh gateway.',
    },

    dispatching: {
        label: 'Diproses',
        color: 'blue',
        description: 'Dokumen sedang diproses.',
    },

    dispatched: {
        label: 'Dispatched',
        color: 'green',
        description: 'Dokumen telah diserahkan ke sistem printer.',
    },

    simulated: {
        label: 'Simulated',
        color: 'purple',
        description: 'Output simulasi berhasil dibuat.',
    },

    failed: {
        label: 'Gagal',
        color: 'red',
        description: 'Print job mengalami kegagalan.',
    },

    uncertain: {
        label: 'Uncertain',
        color: 'amber',
        description: 'Hasil pencetakan belum dapat dikonfirmasi.',
    },

    cancelled: {
        label: 'Dibatalkan',
        color: 'neutral',
        description: 'Print job telah dibatalkan.',
    },

    expired: {
        label: 'Expired',
        color: 'amber',
        description: 'Masa claim telah berakhir.',
    },
};

/*
|--------------------------------------------------------------------------
| Format Helpers
|--------------------------------------------------------------------------
*/

function formatDateTime(value: string | null): string {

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
            month: '2-digit',
            year: 'numeric',

            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',

            hour12: false,
        }
    ).format(date) + ' WIB';
}

function formatCoDate(value: string | null): string {

    if (!value) {
        return '—';
    }

    const match =
        /^(\d{4})-(\d{2})-(\d{2})/.exec(value);

    return match
        ? `${match[3]}/${match[2]}/${match[1]}`
        : value;
}

function formatDriver(value: string): string {

    switch (value) {

        case 'simulation':
            return 'Simulation';

        case 'windows':
            return 'Windows Printer';

        case 'escpos_usb':
            return 'ESC/POS USB';

        case 'escpos_lan':
            return 'ESC/POS LAN';

        default:
            return value || '—';
    }
}

/*
|--------------------------------------------------------------------------
| Shared Components
|--------------------------------------------------------------------------
*/

function StatusBadge({
    status,
}: {
    status: string;
}) {

    const config = STATUS_CONFIG[status];

    return (
        <span
            className={
                `pm-status pm-status--${config?.color ?? 'neutral'}`
            }
            title={config?.description}
        >
            <span className="pm-status-dot" />

            {config?.label ?? status}
        </span>
    );
}

function DetailField({
    label,
    value,
}: {
    label: string;
    value: string | number | null | undefined;
}) {

    return (
        <div className="pm-detail-field">

            <dt>{label}</dt>

            <dd>
                {value === null ||
                    value === undefined ||
                    value === ''
                    ? '—'
                    : value
                }
            </dd>

        </div>
    );
}

/*
|--------------------------------------------------------------------------
| Print Job Detail
|--------------------------------------------------------------------------
*/

export default function PrintJobDetail({
    job,
    attempts,
    receipt,
    reprint,
    printing_history,
    recovery,
    recovery_history,
}: Props) {

    const [refreshing, setRefreshing] =
        useState(false);

    const latestAttempt =
        attempts[attempts.length - 1] ?? null;

    const statusConfig =
        STATUS_CONFIG[job.status];

    const location = [
        job.location_code,
        job.location_name,
    ].filter(Boolean).join(' - ');

    function loadDetail(
        page: number,
        recoveryPage: number = recovery_history.current_page,
    ) {

        setRefreshing(true);

        router.reload({

            data: {
                history_page: page,

                recovery_page: recoveryPage,
            },

            only: [
                'job',
                'attempts',
                'receipt',
                'reprint',
                'printing_history',
                'recovery',
                'recovery_history',
            ],

            onFinish: () => {
                setRefreshing(false);
            },
        });
    }

    function refreshDetail() {

        loadDetail(1, 1);
    }

    return (
        <KitchenLayout
            title="Detail Print Job"
            subtitle={`Informasi pencetakan #${job.id}`}
        >

            <Head title={`Print Job #${job.id}`} />

            <div className="print-management">

                {/* Navigation */}

                <div className="pm-detail-navigation">

                    <Link
                        href="/admin/printing"
                        className="pm-back-link"
                    >
                        <ArrowLeft size={18} />

                        Kembali ke Manajemen Printer

                    </Link>

                    <button
                        type="button"
                        className="pm-refresh-button"
                        onClick={refreshDetail}
                        disabled={refreshing}
                    >

                        <RefreshCw
                            size={17}
                            className={
                                refreshing ? 'pm-spin' : ''
                            }
                        />

                        {refreshing
                            ? 'Memuat...'
                            : 'Refresh Detail'
                        }

                    </button>

                </div>

                {/* Job Header */}

                <section className="pm-detail-hero">

                    <div className="pm-detail-hero-main">

                        <div className="pm-eyebrow">
                            <Printer size={15} />

                            PRINT JOB DETAIL
                        </div>

                        <h2>
                            Print Job #{job.id}
                        </h2>

                        <p>
                            {job.co_number || 'Captain Order'}
                        </p>

                        <div className="pm-detail-hero-tags">

                            <span>
                                {job.destination.toUpperCase()}
                            </span>

                            <span>
                                {job.copy_number === 1
                                    ? 'Original'
                                    : `Copy ${job.copy_number}`
                                }
                            </span>

                        </div>

                    </div>

                    <div className="pm-detail-hero-status">

                        <span>Status Print Job</span>

                        <StatusBadge status={job.status} />

                        <p>
                            {statusConfig?.description}
                        </p>

                    </div>

                </section>

                {/* Warning */}

                {(
                    job.status === 'failed' ||
                    job.status === 'uncertain'
                ) && (

                        <div
                            className="pm-detail-warning"
                            role="alert"
                        >

                            <AlertTriangle size={21} />

                            <div>

                                <strong>
                                    Print job memerlukan perhatian
                                </strong>

                                <p>

                                    {job.status === 'uncertain'
                                        ? 'Pastikan kondisi hasil cetak sebelum melakukan pencetakan ulang.'
                                        : 'Periksa riwayat attempt dan kondisi gateway.'
                                    }

                                </p>

                            </div>

                        </div>

                    )}

                {/* Manual Reprint */}

                <ReprintPanel
                    key={job.id}
                    job={job}
                    reprint={reprint}
                    refreshing={refreshing}
                    onRefresh={refreshDetail}
                />

                <RecoveryPanel
                    key={`${recovery.actor_id}:${job.captain_order_id}:${job.destination}`}
                    captainOrderId={job.captain_order_id}
                    destination={job.destination}
                    coNumber={job.co_number}
                    recovery={recovery}
                    refreshing={refreshing}
                    onRefresh={refreshDetail}
                />

                {/* Captain Order Printing History */}

                <PrintingHistory
                    history={printing_history}
                    currentJobId={job.id}
                    coNumber={job.co_number}
                    refreshing={refreshing}
                    onPageChange={loadDetail}
                />

                <RecoveryHistory
                    history={recovery_history}
                    refreshing={refreshing}
                    onPageChange={page =>
                        loadDetail(
                            printing_history.current_page,
                            page,
                        )
                    }
                />

                {/* Order Information and Receipt */}

                <div className="pm-detail-grid">

                    <div className="pm-detail-stack">

                        {/* Captain Order */}

                        <section className="pm-panel">

                            <div className="pm-panel-header">

                                <div className="pm-panel-title">

                                    <div className="pm-panel-icon">
                                        <FileText size={20} />
                                    </div>

                                    <div>

                                        <h3>
                                            Informasi Captain Order
                                        </h3>

                                        <p>
                                            Snapshot pesanan asli
                                        </p>

                                    </div>

                                </div>

                            </div>

                            <dl className="pm-detail-fields">

                                <DetailField
                                    label="Nomor CO"
                                    value={job.co_number}
                                />

                                <DetailField
                                    label="Tanggal CO"
                                    value={formatCoDate(job.co_date)}
                                />

                                <DetailField
                                    label="Nomor Sesi"
                                    value={job.session_number}
                                />

                                <DetailField
                                    label="Lokasi"
                                    value={location}
                                />

                                <DetailField
                                    label="Nama Tamu"
                                    value={job.guest_name}
                                />

                                <DetailField
                                    label="Penulis CO"
                                    value={job.writer_name}
                                />

                                <DetailField
                                    label="Total Qty pada Struk"
                                    value={job.total_quantity}
                                />

                                <DetailField
                                    label="Tujuan Cetak"
                                    value={
                                        job.destination.toUpperCase()
                                    }
                                />

                            </dl>

                        </section>

                        {/* Print Information */}

                        <section className="pm-panel">

                            <div className="pm-panel-header">

                                <div className="pm-panel-title">

                                    <div className="pm-panel-icon">
                                        <Server size={20} />
                                    </div>

                                    <div>

                                        <h3>
                                            Informasi Pencetakan
                                        </h3>

                                        <p>
                                            Print job dan attempt terakhir
                                        </p>

                                    </div>

                                </div>

                            </div>

                            <dl className="pm-detail-fields">

                                <DetailField
                                    label="Print Job ID"
                                    value={`#${job.id}`}
                                />

                                <DetailField
                                    label="Nomor Salinan"
                                    value={job.copy_number}
                                />

                                <DetailField
                                    label="Diminta Oleh"
                                    value={job.requested_by_username}
                                />

                                <DetailField
                                    label="Payload Version"
                                    value={job.payload_version}
                                />

                                <DetailField
                                    label="Jumlah Attempt"
                                    value={job.attempt_count}
                                />

                                <DetailField
                                    label="Gateway ID"
                                    value={latestAttempt?.gateway_id}
                                />

                                <DetailField
                                    label="Driver"
                                    value={
                                        latestAttempt
                                            ? formatDriver(
                                                latestAttempt.driver_mode
                                            )
                                            : null
                                    }
                                />

                                <DetailField
                                    label="Nama Printer"
                                    value={latestAttempt?.printer_name}
                                />

                                <DetailField
                                    label="Spooler Job ID"
                                    value={latestAttempt?.spooler_job_id}
                                />

                                <DetailField
                                    label="Error Code"
                                    value={latestAttempt?.error_code}
                                />

                            </dl>

                        </section>

                    </div>

                    {/* Receipt Preview */}

                    <section className="pm-panel pm-receipt-panel">

                        <div className="pm-panel-header">

                            <div className="pm-panel-title">

                                <div className="pm-panel-icon">
                                    <Printer size={20} />
                                </div>

                                <div>

                                    <h3>Receipt Preview</h3>

                                    <p>
                                        Format {receipt.columns} kolom
                                    </p>

                                </div>

                            </div>

                            <span className="pm-record-count">
                                READ ONLY
                            </span>

                        </div>

                        {receipt.text !== null ? (

                            <div className="pm-receipt-stage">

                                <div className="pm-receipt-paper">

                                    <pre>{receipt.text}</pre>

                                </div>

                            </div>

                        ) : (

                            <div className="pm-empty">

                                <AlertCircle size={38} />

                                <h4>
                                    Preview tidak tersedia
                                </h4>

                                <p>
                                    {receipt.error}
                                </p>

                            </div>

                        )}

                        <div className="pm-receipt-footer">

                            <Info size={16} />

                            <p>

                                Preview menggunakan payload
                                yang tersimpan saat print job
                                dibuat. Membuka halaman ini
                                tidak menjalankan printer.

                            </p>

                        </div>

                    </section>

                </div>

                {/* Print Job Timeline */}

                <section className="pm-panel">

                    <div className="pm-panel-header">

                        <div className="pm-panel-title">

                            <div className="pm-panel-icon">
                                <Clock3 size={20} />
                            </div>

                            <div>

                                <h3>Timeline Pencetakan</h3>

                                <p>
                                    Waktu setiap tahapan print job
                                </p>

                            </div>

                        </div>

                    </div>

                    <dl className="pm-detail-fields">

                        <DetailField
                            label="Print Job Dibuat"
                            value={formatDateTime(job.created_at)}
                        />

                        <DetailField
                            label="Tersedia Sejak"
                            value={formatDateTime(job.available_at)}
                        />

                        <DetailField
                            label="Claim Terakhir"
                            value={
                                formatDateTime(
                                    latestAttempt?.started_at ?? null
                                )
                            }
                        />

                        <DetailField
                            label="Dispatch Dimulai"
                            value={
                                formatDateTime(
                                    latestAttempt?.dispatch_started_at ?? null
                                )
                            }
                        />

                        <DetailField
                            label="Claim Berakhir"
                            value={
                                formatDateTime(
                                    job.claim_expires_at
                                )
                            }
                        />

                        <DetailField
                            label="Print Job Selesai"
                            value={
                                formatDateTime(job.finished_at)
                            }
                        />

                    </dl>

                </section>

                {/* Attempt History */}

                <section className="pm-panel">

                    <div className="pm-panel-header">

                        <div className="pm-panel-title">

                            <div className="pm-panel-icon">
                                <History size={20} />
                            </div>

                            <div>

                                <h3>Riwayat Percobaan Cetak</h3>

                                <p>
                                    Seluruh attempt yang tercatat
                                </p>

                            </div>

                        </div>

                        <span className="pm-record-count">
                            {attempts.length} attempt
                        </span>

                    </div>

                    {attempts.length > 0 ? (

                        <div className="pm-attempt-list">

                            {attempts.map((attempt) => (

                                <article
                                    key={attempt.id}
                                    className="pm-attempt-card"
                                >

                                    <div className="pm-attempt-header">

                                        <div>

                                            <h4>
                                                Attempt #{attempt.attempt_number}
                                            </h4>

                                            <p>
                                                {attempt.gateway_id}
                                            </p>

                                        </div>

                                        <StatusBadge
                                            status={attempt.status}
                                        />

                                    </div>

                                    <dl className="pm-detail-fields">

                                        <DetailField
                                            label="Driver"
                                            value={
                                                formatDriver(
                                                    attempt.driver_mode
                                                )
                                            }
                                        />

                                        <DetailField
                                            label="Printer"
                                            value={attempt.printer_name}
                                        />

                                        <DetailField
                                            label="Claim Dimulai"
                                            value={
                                                formatDateTime(
                                                    attempt.started_at
                                                )
                                            }
                                        />

                                        <DetailField
                                            label="Dispatch Dimulai"
                                            value={
                                                formatDateTime(
                                                    attempt.dispatch_started_at
                                                )
                                            }
                                        />

                                        <DetailField
                                            label="Attempt Selesai"
                                            value={
                                                formatDateTime(
                                                    attempt.finished_at
                                                )
                                            }
                                        />

                                        <DetailField
                                            label="Spooler Job ID"
                                            value={attempt.spooler_job_id}
                                        />

                                    </dl>

                                    {attempt.error_code && (

                                        <div className="pm-attempt-error">

                                            <AlertTriangle size={16} />

                                            <span>
                                                Error Code:
                                                {' '}
                                                {attempt.error_code}
                                            </span>

                                        </div>

                                    )}

                                </article>

                            ))}

                        </div>

                    ) : (

                        <div className="pm-empty">

                            <Clock3 size={40} />

                            <h4>Belum ada attempt</h4>

                            <p>
                                Print job belum pernah
                                diambil oleh gateway.
                            </p>

                        </div>

                    )}

                </section>

                {/* Information */}

                <div className="pm-information">

                    <AlertCircle size={18} />

                    <p>

                        Status <strong>Dispatched</strong> tidak
                        menjamin kertas sudah keluar dari printer.

                        {' '}

                        Status <strong>Simulated</strong> berarti
                        output simulasi berhasil dibuat tanpa
                        pencetakan fisik.

                    </p>

                </div>

            </div>

        </KitchenLayout>
    );
}