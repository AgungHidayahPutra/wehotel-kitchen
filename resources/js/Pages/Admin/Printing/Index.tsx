import { Head, Link } from '@inertiajs/react';

import {
    Activity,
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Database,
    Eye,
    FileText,
    Filter,
    History,
    Printer,
    RefreshCw,
    Search,
    Server,
} from 'lucide-react';

import {
    useEffect,
    useState,
} from 'react';

import type { FormEvent } from 'react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import GatewayMonitor from './GatewayMonitor';

import type {
    GatewayMonitoringData,
} from './GatewayMonitor';

import '../../../../css/print-management.css';

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

type PrintStatus =
    | 'queued'
    | 'claimed'
    | 'dispatching'
    | 'dispatched'
    | 'simulated'
    | 'failed'
    | 'uncertain'
    | 'cancelled';

type PrintView = 'all' | 'queue' | 'history';

interface PrintFilters {
    co_number: string;
    destination: string;
    status: string;
    co_date: string;
}

interface PrintQuery extends PrintFilters {
    view: PrintView;
    page: number;
}

interface PrintSummary {
    total: number;
    active: number;
    dispatched: number;
    simulated: number;
    requires_attention: number;
    by_status: Record<PrintStatus, number>;
}

interface PrintJob {
    id: number;
    captain_order_id: number;
    co_number: string;
    co_date: string;
    destination: 'resto' | 'kitchen';
    status: PrintStatus;
    copy_number: number;
    attempt_count: number;
    gateway_id: string | null;
    driver_mode: string | null;
    printer_name: string | null;
    attempt_status: string | null;
    error_code: string | null;
    created_at: string | null;
    finished_at: string | null;
}

interface PrintManagementResponse {
    summary: PrintSummary;

    gateway_monitoring: GatewayMonitoringData;

    jobs: {
        current_page: number;
        data: PrintJob[];
        per_page: number;
        total: number;
        last_page: number;
        from: number | null;
        to: number | null;
    };
}

/*
|--------------------------------------------------------------------------
| Default Configuration
|--------------------------------------------------------------------------
*/

const EMPTY_FILTERS: PrintFilters = {
    co_number: '',
    destination: '',
    status: '',
    co_date: '',
};

const ACTIVE_STATUSES: PrintStatus[] = [
    'queued',
    'claimed',
    'dispatching',
];

const HISTORY_STATUSES: PrintStatus[] = [
    'dispatched',
    'simulated',
    'failed',
    'uncertain',
    'cancelled',
];

const STATUS_CONFIG: Record<
    PrintStatus,
    {
        label: string;
        description: string;
        color: string;
    }
> = {
    queued: {
        label: 'Menunggu',
        description: 'Menunggu diambil gateway',
        color: 'neutral',
    },

    claimed: {
        label: 'Claimed',
        description: 'Sudah diambil gateway',
        color: 'blue',
    },

    dispatching: {
        label: 'Diproses',
        description: 'Proses pengiriman dokumen',
        color: 'blue',
    },

    dispatched: {
        label: 'Dispatched',
        description: 'Diserahkan ke sistem printer',
        color: 'green',
    },

    simulated: {
        label: 'Simulated',
        description: 'Output simulasi berhasil',
        color: 'purple',
    },

    failed: {
        label: 'Gagal',
        description: 'Pencetakan gagal',
        color: 'red',
    },

    uncertain: {
        label: 'Uncertain',
        description: 'Hasil cetak belum terkonfirmasi',
        color: 'amber',
    },

    cancelled: {
        label: 'Dibatalkan',
        description: 'Print job dibatalkan',
        color: 'neutral',
    },
};

const ALL_STATUSES = Object.keys(
    STATUS_CONFIG
) as PrintStatus[];

/*
|--------------------------------------------------------------------------
| Format Helpers
|--------------------------------------------------------------------------
*/

function formatNumber(value: number): string {
    return new Intl.NumberFormat('id-ID').format(value);
}

function formatCoDate(value: string): string {
    if (!value) {
        return '-';
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);

    if (!match) {
        return value;
    }

    return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatDriver(value: string | null): string {
    switch (value) {
        case 'simulation':
            return 'Simulation';

        case 'windows':
            return 'Windows';

        case 'escpos_usb':
            return 'ESC/POS USB';

        case 'escpos_lan':
            return 'ESC/POS LAN';

        default:
            return value || '-';
    }
}

function buildQueryString(query: PrintQuery): string {
    const params = new URLSearchParams({
        view: query.view,
        page: String(query.page),
    });

    if (query.co_number) {
        params.set('co_number', query.co_number);
    }

    if (query.destination) {
        params.set('destination', query.destination);
    }

    if (query.status) {
        params.set('status', query.status);
    }

    if (query.co_date) {
        params.set('co_date', query.co_date);
    }

    return params.toString();
}

/*
|--------------------------------------------------------------------------
| Status Badge
|--------------------------------------------------------------------------
*/

function StatusBadge({
    status,
}: {
    status: PrintStatus;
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

/*
|--------------------------------------------------------------------------
| Main Dashboard
|--------------------------------------------------------------------------
*/

export default function PrintManagement() {

    const [draft, setDraft] =
        useState<PrintFilters>({ ...EMPTY_FILTERS });

    const [query, setQuery] = useState<PrintQuery>({
        ...EMPTY_FILTERS,
        view: 'all',
        page: 1,
    });

    const [result, setResult] = useState<{
        key: string;
        payload: PrintManagementResponse;
        updatedAt: Date;
    } | null>(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [filterError, setFilterError] =
        useState<string | null>(null);

    const [autoRefresh, setAutoRefresh] =
        useState(true);

    const [refreshVersion, setRefreshVersion] =
        useState(0);

    const queryKey = buildQueryString(query);

    /*
    |--------------------------------------------------------------------------
    | Data Loading and Auto Refresh
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        let stopped = false;

        let timer: number | undefined;

        let activeController: AbortController | null = null;

        function scheduleNextRefresh() {

            if (stopped || !autoRefresh) {
                return;
            }

            timer = window.setTimeout(() => {

                void loadData(false);

            }, 10000);
        }

        async function loadData(initial: boolean) {

            if (stopped) {
                return;
            }

            /*
             * Pause automatic requests when the
             * browser tab is not visible.
             */

            if (!initial && document.hidden) {

                scheduleNextRefresh();

                return;
            }

            const controller = new AbortController();

            activeController = controller;

            let canRetry = true;

            setLoading(true);

            setError(null);

            try {

                const response = await fetch(
                    `/admin/printing/data?${queryKey}`,
                    {
                        method: 'GET',

                        credentials: 'same-origin',

                        cache: 'no-store',

                        headers: {
                            Accept: 'application/json',
                        },

                        signal: controller.signal,
                    }
                );

                if (
                    response.status === 401 ||
                    response.status === 403 ||
                    response.status === 419
                ) {

                    canRetry = false;

                    if (!stopped && !controller.signal.aborted) {
                        setResult(null);
                    }

                    throw new Error(
                        'Sesi login atau hak akses tidak valid. Silakan login kembali.'
                    );
                }

                if (!response.ok) {

                    throw new Error(
                        'Data pencetakan gagal dimuat.'
                    );
                }

                const payload: PrintManagementResponse =
                    await response.json();

                if (
                    stopped ||
                    controller.signal.aborted
                ) {
                    return;
                }

                /*
                 * Queue records may disappear when
                 * their processing has completed.
                 *
                 * Return to the last available page
                 * if the current page no longer exists.
                 */

                if (
                    payload.jobs.current_page >
                    payload.jobs.last_page
                ) {

                    setQuery((previous) => {

                        if (
                            buildQueryString(previous) !==
                            queryKey
                        ) {
                            return previous;
                        }

                        return {
                            ...previous,

                            page: Math.max(
                                1,
                                payload.jobs.last_page
                            ),
                        };
                    });

                    return;
                }

                setResult({
                    key: queryKey,
                    payload,
                    updatedAt: new Date(),
                });

            } catch (err) {

                if (
                    stopped ||
                    controller.signal.aborted
                ) {
                    return;
                }

                setError(
                    err instanceof Error
                        ? err.message
                        : 'Terjadi kesalahan saat memuat data.'
                );

            } finally {

                if (
                    !stopped &&
                    !controller.signal.aborted
                ) {

                    setLoading(false);

                    if (canRetry) {
                        scheduleNextRefresh();
                    }
                }
            }
        }

        void loadData(true);

        return () => {

            stopped = true;

            activeController?.abort();

            if (timer !== undefined) {
                window.clearTimeout(timer);
            }
        };

    }, [
        queryKey,
        autoRefresh,
        refreshVersion,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Filter and Pagination Actions
    |--------------------------------------------------------------------------
    */

    function changeView(view: PrintView) {

        if (query.view === view) {
            return;
        }

        setFilterError(null);

        setDraft((previous) => ({
            ...previous,
            status: '',
        }));

        setQuery((previous) => ({
            ...previous,
            view,
            status: '',
            page: 1,
        }));
    }

    function applyFilters(event: FormEvent<HTMLFormElement>) {

        event.preventDefault();

        const coNumber = draft.co_number.trim();

        if (
            coNumber &&
            !/^[A-Za-z0-9-]+$/.test(coNumber)
        ) {

            setFilterError(
                'Nomor CO hanya boleh berisi huruf, angka, dan tanda hubung.'
            );

            return;
        }

        setFilterError(null);

        const filters: PrintFilters = {
            ...draft,
            co_number: coNumber,
        };

        setDraft(filters);

        setQuery((previous) => ({
            ...previous,
            ...filters,
            page: 1,
        }));
    }

    function resetFilters() {

        setDraft({ ...EMPTY_FILTERS });

        setFilterError(null);

        setQuery((previous) => ({
            ...previous,
            ...EMPTY_FILTERS,
            page: 1,
        }));
    }

    function changePage(page: number) {

        if (page < 1) {
            return;
        }

        setQuery((previous) => ({
            ...previous,
            page,
        }));
    }

    function refreshData() {

        setRefreshVersion(
            (previous) => previous + 1
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Dashboard Data
    |--------------------------------------------------------------------------
    */

    const data =
        result?.key === queryKey
            ? result.payload
            : null;

    const lastUpdated =
        result?.key === queryKey
            ? result.updatedAt
            : null;

    const summary = data?.summary;

    const jobs = data?.jobs.data ?? [];

    const pagination = data?.jobs;

    const availableStatuses =
        query.view === 'queue'
            ? ACTIVE_STATUSES
            : query.view === 'history'
                ? HISTORY_STATUSES
                : ALL_STATUSES;

    const cards = [
        {
            label: 'Total Print Job',
            value: summary?.total,
            description: 'Seluruh aktivitas pencetakan',
            icon: Printer,
            color: 'navy',
        },

        {
            label: 'Antrean Aktif',
            value: summary?.active,
            description: 'Menunggu atau sedang diproses',
            icon: Clock3,
            color: 'blue',
        },

        {
            label: 'Dispatched',
            value: summary?.dispatched,
            description: 'Diserahkan ke sistem printer',
            icon: CheckCircle2,
            color: 'green',
        },

        {
            label: 'Simulated',
            value: summary?.simulated,
            description: 'Output simulasi berhasil',
            icon: FileText,
            color: 'purple',
        },

        {
            label: 'Perlu Perhatian',
            value: summary?.requires_attention,
            description: 'Failed dan uncertain jobs',
            icon: AlertTriangle,
            color: 'amber',
        },
    ];

    const tabs: {
        id: PrintView;
        label: string;
    }[] = [
            {
                id: 'all',
                label: 'Semua Print Job',
            },
            {
                id: 'queue',
                label: 'Antrean Aktif',
            },
            {
                id: 'history',
                label: 'Riwayat Pencetakan',
            },
        ];

    /*
    |--------------------------------------------------------------------------
    | Render
    |--------------------------------------------------------------------------
    */

    return (
        <KitchenLayout
            title="Print Management"
            subtitle="Monitoring aktivitas pencetakan Captain Order"
        >
            <Head title="Print Management" />

            <div className="print-management">

                {/* Hero */}

                <section className="pm-hero">

                    <div className="pm-hero-content">

                        <div className="pm-eyebrow">
                            <Activity size={15} />
                            PRINTING MANAGEMENT
                        </div>

                        <h2>
                            Pusat Monitoring Pencetakan
                        </h2>

                        <p>
                            Pantau antrean, aktivitas, dan
                            riwayat pencetakan Captain Order
                            Resto serta Kitchen dalam satu halaman.
                        </p>

                        <div className="pm-hero-meta">

                            <span>
                                <Database size={15} />
                                Data pencetakan
                            </span>

                            <span>
                                <Server size={15} />
                                Resto & Kitchen
                            </span>

                        </div>

                    </div>

                    <div className="pm-hero-icon">
                        <Printer
                            size={76}
                            strokeWidth={1.3}
                        />
                    </div>

                </section>

                {/* Toolbar */}

                <div className="pm-toolbar">

                    <div>

                        <h3>Ringkasan Pencetakan</h3>

                        <p>
                            {lastUpdated
                                ? `Terakhir diperbarui: ${lastUpdated.toLocaleTimeString(
                                    'id-ID',
                                    {
                                        timeZone: 'Asia/Jakarta',
                                    }
                                )
                                } WIB`
                                : 'Data belum dimuat'
                            }
                        </p>

                        <p>
                            Ringkasan mengikuti filter
                            nomor CO, tujuan, dan tanggal.
                        </p>

                    </div>

                    <div className="pm-toolbar-actions">

                        <label className="pm-auto-refresh">

                            <input
                                type="checkbox"
                                checked={autoRefresh}
                                onChange={(event) =>
                                    setAutoRefresh(
                                        event.target.checked
                                    )
                                }
                            />

                            Auto Refresh (10 detik)

                        </label>

                        <button
                            type="button"
                            className="pm-refresh-button"
                            onClick={refreshData}
                            disabled={loading}
                        >

                            <RefreshCw
                                size={17}
                                className={
                                    loading ? 'pm-spin' : ''
                                }
                            />

                            {loading
                                ? 'Memuat...'
                                : 'Refresh Data'
                            }

                        </button>

                    </div>

                </div>

                {/* Error State */}

                {error && (

                    <div
                        className="pm-error"
                        role="alert"
                    >

                        <AlertCircle size={20} />

                        <div>

                            <strong>Data gagal dimuat</strong>

                            <p>{error}</p>

                            {data && (
                                <p>
                                    Data sebelumnya masih
                                    ditampilkan.
                                </p>
                            )}

                        </div>

                    </div>

                )}

                {/* Summary */}

                <section className="pm-summary-grid">

                    {cards.map((card) => {

                        const Icon = card.icon;

                        return (

                            <article
                                key={card.label}
                                className="pm-summary-card"
                            >

                                <div
                                    className={
                                        `pm-card-icon pm-icon--${card.color}`
                                    }
                                >
                                    <Icon size={23} />
                                </div>

                                <div className="pm-card-label">
                                    {card.label}
                                </div>

                                <div className="pm-card-value">

                                    {typeof card.value === 'number'
                                        ? formatNumber(card.value)
                                        : '—'
                                    }

                                </div>

                                <p>{card.description}</p>

                            </article>

                        );

                    })}

                </section>

                {/* Gateway Monitoring */}

                <GatewayMonitor
                    data={
                        data?.gateway_monitoring ?? null
                    }
                    stale={Boolean(error)}
                />

                {/* Status Distribution */}

                <section className="pm-panel">

                    <div className="pm-panel-header">

                        <div className="pm-panel-title">

                            <div className="pm-panel-icon">
                                <Activity size={20} />
                            </div>

                            <div>

                                <h3>Distribusi Status</h3>

                                <p>
                                    Jumlah print job berdasarkan
                                    status saat ini
                                </p>

                            </div>

                        </div>

                    </div>

                    {summary ? (

                        <div className="pm-status-list">

                            {ALL_STATUSES.map((status) => {

                                const count =
                                    summary.by_status[status] ?? 0;

                                const percentage =
                                    summary.total > 0
                                        ? count / summary.total * 100
                                        : 0;

                                const config =
                                    STATUS_CONFIG[status];

                                return (

                                    <div
                                        className="pm-distribution-row"
                                        key={status}
                                    >

                                        <div
                                            className="pm-distribution-label"
                                        >

                                            <StatusBadge
                                                status={status}
                                            />

                                            <small>
                                                {config.description}
                                            </small>

                                        </div>

                                        <div
                                            className="pm-progress-track"
                                            role="progressbar"
                                            aria-label={config.label}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-valuenow={
                                                Math.round(percentage)
                                            }
                                        >

                                            <div
                                                className={
                                                    `pm-progress-fill pm-progress--${config.color}`
                                                }
                                                style={{
                                                    width: `${percentage}%`,
                                                }}
                                            />

                                        </div>

                                        <strong>
                                            {formatNumber(count)}
                                        </strong>

                                        <span
                                            className="pm-percentage"
                                        >
                                            {percentage.toFixed(1)}%
                                        </span>

                                    </div>

                                );

                            })}

                        </div>

                    ) : (

                        <div className="pm-empty">

                            <Activity size={35} />

                            <p>
                                {loading
                                    ? 'Memuat distribusi status...'
                                    : 'Data belum tersedia.'
                                }
                            </p>

                        </div>

                    )}

                </section>

                {/* Print Queue and History */}

                <section
                    className="pm-panel"
                    aria-busy={loading}
                >

                    <div className="pm-panel-header">

                        <div className="pm-panel-title">

                            <div className="pm-panel-icon">
                                <History size={20} />
                            </div>

                            <div>

                                <h3>
                                    Antrean & Riwayat Pencetakan
                                </h3>

                                <p>
                                    Monitoring seluruh print job
                                    Captain Order
                                </p>

                            </div>

                        </div>

                        <span className="pm-record-count">

                            {pagination
                                ? `${formatNumber(pagination.total)} job`
                                : '—'
                            }

                        </span>

                    </div>

                    {/* Tabs */}

                    <div
                        className="pm-tabs"
                        role="group"
                        aria-label="Jenis print job"
                    >

                        {tabs.map((tab) => (

                            <button
                                key={tab.id}
                                type="button"
                                aria-pressed={query.view === tab.id}
                                className={
                                    `pm-tab ${query.view === tab.id
                                        ? 'pm-tab--active'
                                        : ''
                                    }`
                                }
                                onClick={() => changeView(tab.id)}
                            >

                                {tab.label}

                            </button>

                        ))}

                    </div>

                    {/* Filters */}

                    <form
                        className="pm-filter-form"
                        onSubmit={applyFilters}
                    >

                        <div className="pm-filter-heading">

                            <Filter size={17} />

                            Filter Print Job

                        </div>

                        <div className="pm-filter-grid">

                            <div className="pm-filter-field">

                                <label htmlFor="pm-co-number">
                                    Nomor CO
                                </label>

                                <div className="pm-search-input">

                                    <Search size={16} />

                                    <input
                                        id="pm-co-number"
                                        type="text"
                                        placeholder="Cari nomor CO..."
                                        maxLength={100}
                                        value={draft.co_number}
                                        onChange={(event) =>
                                            setDraft((previous) => ({
                                                ...previous,
                                                co_number: event.target.value,
                                            }))
                                        }
                                    />

                                </div>

                            </div>

                            <div className="pm-filter-field">

                                <label htmlFor="pm-destination">
                                    Tujuan
                                </label>

                                <select
                                    id="pm-destination"
                                    value={draft.destination}
                                    onChange={(event) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            destination: event.target.value,
                                        }))
                                    }
                                >

                                    <option value="">
                                        Semua Tujuan
                                    </option>

                                    <option value="resto">
                                        Resto
                                    </option>

                                    <option value="kitchen">
                                        Kitchen
                                    </option>

                                </select>

                            </div>

                            <div className="pm-filter-field">

                                <label htmlFor="pm-status">
                                    Status
                                </label>

                                <select
                                    id="pm-status"
                                    value={draft.status}
                                    onChange={(event) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            status: event.target.value,
                                        }))
                                    }
                                >

                                    <option value="">
                                        Semua Status
                                    </option>

                                    {availableStatuses.map(
                                        (status) => (

                                            <option
                                                key={status}
                                                value={status}
                                            >

                                                {STATUS_CONFIG[status].label}

                                            </option>

                                        )
                                    )}

                                </select>

                            </div>

                            <div className="pm-filter-field">

                                <label htmlFor="pm-co-date">
                                    Tanggal CO
                                </label>

                                <input
                                    id="pm-co-date"
                                    type="date"
                                    value={draft.co_date}
                                    onChange={(event) =>
                                        setDraft((previous) => ({
                                            ...previous,
                                            co_date: event.target.value,
                                        }))
                                    }
                                />

                            </div>

                        </div>

                        {filterError && (

                            <p
                                className="pm-filter-error"
                                role="alert"
                            >
                                {filterError}
                            </p>

                        )}

                        <div className="pm-filter-actions">

                            <button
                                type="submit"
                                className="pm-primary-button"
                            >
                                <Search size={16} />
                                Terapkan Filter
                            </button>

                            <button
                                type="button"
                                className="pm-refresh-button"
                                onClick={resetFilters}
                            >
                                Reset Filter
                            </button>

                        </div>

                    </form>

                    {/* Print Job Table */}

                    {jobs.length > 0 ? (

                        <div className="pm-table-wrapper">

                            <table className="pm-table">

                                <thead>

                                    <tr>
                                        <th>Print Job</th>
                                        <th>Nomor CO</th>
                                        <th>Tanggal CO</th>
                                        <th>Tujuan</th>
                                        <th>Status</th>
                                        <th>Salinan</th>
                                        <th>Attempt</th>
                                        <th>Driver</th>
                                        <th>Gateway</th>
                                        <th>Aksi</th>
                                    </tr>

                                </thead>

                                <tbody>

                                    {jobs.map((job) => (

                                        <tr key={job.id}>

                                            <td>
                                                <strong>#{job.id}</strong>
                                            </td>

                                            <td>
                                                <span className="pm-co-number">
                                                    {job.co_number}
                                                </span>
                                            </td>

                                            <td>
                                                {formatCoDate(job.co_date)}
                                            </td>

                                            <td>

                                                <span
                                                    className={
                                                        `pm-destination pm-destination--${job.destination}`
                                                    }
                                                >

                                                    {job.destination}

                                                </span>

                                            </td>

                                            <td>
                                                <StatusBadge status={job.status} />
                                            </td>

                                            <td>

                                                {job.copy_number === 1
                                                    ? 'Original'
                                                    : `Copy ${job.copy_number}`
                                                }

                                            </td>

                                            <td>{job.attempt_count}</td>

                                            <td>
                                                {formatDriver(job.driver_mode)}
                                            </td>

                                            <td>

                                                <span className="pm-gateway-name">
                                                    {job.gateway_id || '-'}
                                                </span>

                                            </td>

                                            <td>

                                                <Link
                                                    href={`/admin/printing/${job.id}`}
                                                    className="pm-detail-button"
                                                    aria-label={`Lihat detail print job ${job.id}`}
                                                >

                                                    <Eye size={15} />

                                                    Detail

                                                </Link>

                                            </td>

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                        </div>

                    ) : (

                        <div className="pm-empty">

                            {query.view === 'queue'
                                ? <Clock3 size={42} />
                                : <Printer size={42} />
                            }

                            <h4>

                                {loading
                                    ? 'Memuat print job...'
                                    : error
                                        ? 'Data tidak tersedia'
                                        : query.view === 'queue'
                                            ? 'Tidak ada antrean yang sesuai'
                                            : 'Tidak ada print job yang sesuai'
                                }

                            </h4>

                            <p>

                                {loading
                                    ? 'Mengambil data dari server.'
                                    : error
                                        ? 'Coba gunakan tombol Refresh Data.'
                                        : 'Periksa kembali filter yang digunakan.'
                                }

                            </p>

                        </div>

                    )}

                    {/* Pagination */}

                    {pagination && (

                        <div className="pm-pagination">

                            <div className="pm-pagination-info">

                                Menampilkan{' '}

                                <strong>
                                    {pagination.from ?? 0}
                                    {' - '}
                                    {pagination.to ?? 0}
                                </strong>

                                {' '}dari{' '}

                                <strong>
                                    {formatNumber(pagination.total)}
                                </strong>

                                {' '}print job.

                            </div>

                            <div className="pm-pagination-controls">

                                <button
                                    type="button"
                                    className="pm-pagination-button"
                                    disabled={
                                        pagination.current_page <= 1
                                    }
                                    onClick={() =>
                                        changePage(
                                            pagination.current_page - 1
                                        )
                                    }
                                >

                                    <ChevronLeft size={17} />

                                    Sebelumnya

                                </button>

                                <span className="pm-page-number">

                                    {pagination.current_page}
                                    {' / '}
                                    {pagination.last_page}

                                </span>

                                <button
                                    type="button"
                                    className="pm-pagination-button"
                                    disabled={
                                        pagination.current_page >=
                                        pagination.last_page
                                    }
                                    onClick={() =>
                                        changePage(
                                            pagination.current_page + 1
                                        )
                                    }
                                >

                                    Berikutnya

                                    <ChevronRight size={17} />

                                </button>

                            </div>

                        </div>

                    )}

                </section>

                {/* Information */}

                <div className="pm-information">

                    <AlertCircle size={18} />

                    <p>

                        Status <strong>Dispatched</strong> menunjukkan
                        dokumen telah diserahkan ke sistem
                        pencetakan Windows, bukan konfirmasi
                        kertas sudah tercetak secara fisik.

                    </p>

                </div>

            </div>

        </KitchenLayout>
    );
}