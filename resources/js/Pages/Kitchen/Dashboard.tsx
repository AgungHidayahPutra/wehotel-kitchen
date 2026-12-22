import {
    Head,
    Link,
} from '@inertiajs/react';

import {
    ChefHat,
    Utensils,
    CalendarClock,
    ClipboardList,
    ArrowUpRight,
    RefreshCw,
    Clock,
    MapPin,
    Users,
    AlertCircle,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import {
    useAuthenticatedUser,
} from '@/Hooks/useAuth';

import useKitchenDashboard from
    '@/Hooks/useKitchenDashboard';

import {
    formatOperationalDate,
    formatReleaseDateTime,
} from '@/Components/Kitchen/Expenditures/releasePresentation';

import '../../../css/kitchen-dashboard.css';

const ROSTER_LABELS = {

    ready: 'Roster Tersedia',

    missing: 'Roster Belum Tersedia',

    requires_review: 'Roster Perlu Ditinjau',
};

function formatClock(value: string): string {

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return new Intl.DateTimeFormat(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        },
    )
        .format(date)
        .replace(':', '.');
}

function formatQuantity(
    value: number | null | undefined,
): string {

    return value === null || value === undefined
        ? '—'
        : value.toLocaleString('id-ID');
}

export default function Dashboard() {

    const user = useAuthenticatedUser();

    const {
        data,
        error,
        loading,
        refreshing,
        refresh,
    } = useKitchenDashboard();

    const context = data?.context;

    const daySummary =
        data?.operational_day_summary;

    const shiftSummary =
        data?.shift_summary;

    const backlog =
        data?.backlog;

    const metrics = [

        {
            label: 'CO Belum Selesai',

            value: backlog?.order_count,

            description: 'Seluruh tanggal CO',

            icon: ClipboardList,

            color: 'gold',
        },

        {
            label: 'Sisa Makanan',

            value: backlog?.remaining_quantity,

            description: 'Porsi belum keluar',

            icon: ChefHat,

            color: 'navy',
        },

        {
            label: 'Keluar Shift Ini',

            value: shiftSummary?.total_quantity,

            description: shiftSummary
                ? `${shiftSummary.release_count} transaksi pengeluaran`
                : 'Shift belum tersedia',

            icon: Utensils,

            color: 'green',
        },

        {
            label: 'Keluar Hari Ini',

            value: daySummary?.total_quantity,

            description: daySummary
                ? `${daySummary.order_count} CO telah dilayani`
                : 'Tanggal operasional belum tersedia',

            icon: CalendarClock,

            color: 'green',
        },
    ];

    return (

        <KitchenLayout
            title="Dashboard Kitchen"
            subtitle="Pantau pesanan, shift kerja, dan aktivitas pengeluaran makanan."
        >

            <Head title="Dashboard Kitchen" />

            <div className="kdb-layout">

                {/* Current Shift Overview */}

                <section className="kdb-hero">

                    <div className="kdb-hero-top">

                        <div>

                            <h2>
                                Selamat datang, {user.name}.
                            </h2>

                            <p>
                                Pantau aktivitas Kitchen
                                dalam satu workspace.
                            </p>

                        </div>

                        <Link
                            href="/kitchen/display"
                            className="kdb-gold-button"
                        >
                            <ChefHat size={20} />
                            Kitchen Display
                            <ArrowUpRight size={17} />
                        </Link>

                    </div>

                    {context ? (

                        <>

                            <div className="kdb-shift-grid">

                                <div>

                                    <small>
                                        Shift pelaporan saat ini
                                    </small>

                                    <strong>
                                        {context.reporting_shift.shift_name}
                                    </strong>

                                </div>

                                <div>

                                    <small>
                                        Tanggal operasional
                                    </small>

                                    <strong>
                                        {formatOperationalDate(
                                            context.operational_date,
                                        )}
                                    </strong>

                                </div>

                                <div>

                                    <small>
                                        Jam shift
                                    </small>

                                    <strong>

                                        {formatClock(
                                            context.reporting_shift.starts_at,
                                        )}

                                        {' – '}

                                        {formatClock(
                                            context.reporting_shift.ends_at,
                                        )}

                                        {' WIB'}

                                    </strong>

                                </div>

                                <div>

                                    <small>
                                        Petugas pencatat
                                    </small>

                                    <strong>
                                        {context.recorder.employee_name}
                                    </strong>

                                </div>

                            </div>

                            {/* Current Roster */}

                            <div className="kdb-roster">

                                <div className="kdb-roster-heading">

                                    <div>

                                        <h3>
                                            <Users size={19} />
                                            Petugas Terjadwal
                                        </h3>

                                        {context.working_shifts.length > 0 && (

                                            <p>

                                                Shift kerja aktif:{' '}

                                                {context.working_shifts
                                                    .map(
                                                        (shift) =>
                                                            shift.shift_name,
                                                    )
                                                    .join(', ')}

                                            </p>

                                        )}

                                    </div>

                                    <span
                                        className={
                                            `kdb-roster-badge kdb-roster--${context.roster.status}`
                                        }
                                    >
                                        {ROSTER_LABELS[
                                            context.roster.status
                                        ]}
                                    </span>

                                </div>

                                {context.scheduled_employees.length > 0 ? (

                                    <div className="kdb-employee-list">

                                        {context.scheduled_employees.map(
                                            (employee) => (

                                                <div
                                                    className="kdb-employee"
                                                    key={employee.employee_id}
                                                >

                                                    <div
                                                        className="kdb-employee-avatar"
                                                    >
                                                        {employee.employee_name
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>

                                                    <div>

                                                        <strong>
                                                            {employee.employee_name}
                                                        </strong>

                                                        <small>
                                                            {employee.working_shifts
                                                                .map(
                                                                    (shift) =>
                                                                        shift.shift_name,
                                                                )
                                                                .join(', ')}
                                                        </small>

                                                    </div>

                                                </div>

                                            ),
                                        )}

                                    </div>

                                ) : (

                                    <p className="kdb-roster-empty">

                                        {context.roster.status === 'ready'
                                            ? 'Belum ada petugas yang dijadwalkan pada jam ini.'
                                            : 'Informasi petugas terjadwal belum tersedia.'}

                                    </p>

                                )}

                                {context.warnings.length > 0 && (

                                    <div className="kdb-shift-warning">

                                        <AlertCircle size={19} />

                                        <div>

                                            {context.warnings.map(
                                                (warning, index) => (

                                                    <p key={index}>
                                                        {warning}
                                                    </p>

                                                ),
                                            )}

                                        </div>

                                    </div>

                                )}

                            </div>

                        </>

                    ) : (

                        <div
                            className="kdb-shift-warning"
                            role="status"
                        >

                            <AlertCircle size={19} />

                            <p>

                                {loading
                                    ? 'Memuat informasi shift...'
                                    : data?.context_warning
                                    || 'Informasi shift belum dapat dimuat.'}

                            </p>

                        </div>

                    )}

                </section>

                {/* Dashboard Status */}

                <div className="kdb-section-heading">

                    <div>

                        <h2>Ringkasan Operasional</h2>

                        <p>

                            {data
                                ? `Diperbarui: ${formatReleaseDateTime(data.generated_at)}`
                                : 'Memuat data operasional...'}

                        </p>

                    </div>

                    <button
                        type="button"
                        className="kdb-button"
                        onClick={refresh}
                        disabled={refreshing}
                    >
                        <RefreshCw
                            size={18}
                            className={
                                refreshing
                                    ? 'kdb-spinning'
                                    : ''
                            }
                        />

                        {refreshing
                            ? 'Memperbarui...'
                            : 'Refresh'}

                    </button>

                </div>

                {error && (

                    <div
                        className="kdb-error"
                        role="alert"
                    >

                        <AlertCircle size={20} />

                        <div>

                            <strong>
                                {data
                                    ? 'Gagal memperbarui data'
                                    : 'Dashboard tidak dapat dimuat'}
                            </strong>

                            <p>{error}</p>

                            {data && (
                                <p>
                                    Data terakhir tetap
                                    ditampilkan.
                                </p>
                            )}

                        </div>

                        <button
                            type="button"
                            className="kdb-button"
                            onClick={refresh}
                            disabled={refreshing}
                        >
                            Coba Lagi
                        </button>

                    </div>

                )}

                {/* Summary Cards */}

                <section
                    className="kdb-metrics"
                    aria-label="Ringkasan operasional Kitchen"
                >

                    {metrics.map((metric) => {

                        const Icon = metric.icon;

                        return (

                            <article
                                className="kdb-metric-card"
                                key={metric.label}
                            >

                                <div
                                    className={
                                        `kdb-metric-icon kdb-icon--${metric.color}`
                                    }
                                >
                                    <Icon size={24} />
                                </div>

                                <div>

                                    <small>
                                        {metric.label}
                                    </small>

                                    <strong>
                                        {formatQuantity(
                                            metric.value,
                                        )}
                                    </strong>

                                    <p>
                                        {metric.description}
                                    </p>

                                </div>

                            </article>

                        );
                    })}

                </section>

                {/* Outstanding Orders and Recent Releases */}

                <div className="kdb-content-grid">

                    {/* Outstanding Orders */}

                    <section className="kdb-panel">

                        <div className="kdb-panel-heading">

                            <div>

                                <h2>
                                    CO Belum Selesai Terbaru
                                </h2>

                                <p>
                                    Maksimal lima CO dari
                                    seluruh tanggal pesanan.
                                </p>

                            </div>

                            <Link
                                href="/kitchen/display"
                                className="kdb-panel-link"
                            >
                                Kitchen Display
                                <ArrowUpRight size={16} />
                            </Link>

                        </div>

                        {loading && (

                            <div className="kdb-empty">
                                Memuat antrean pesanan...
                            </div>

                        )}

                        {!loading && !data && (

                            <div className="kdb-empty">
                                Data antrean belum dapat dimuat.
                            </div>

                        )}

                        {backlog && backlog.orders.length === 0 && (

                            <div className="kdb-empty">

                                <ChefHat size={32} />

                                <strong>
                                    Semua CO telah diselesaikan
                                    atau dibatalkan.
                                </strong>

                                <p>
                                    Tidak ada makanan
                                    yang masih harus dikeluarkan.
                                </p>

                            </div>

                        )}

                        <div className="kdb-order-list">

                            {backlog?.orders.map((order) => {

                                const releasedPercent =
                                    order.total_quantity > 0
                                        ? Math.min(
                                            100,
                                            order.released_quantity
                                            / order.total_quantity
                                            * 100,
                                        )
                                        : 0;

                                const cancelledPercent =
                                    order.total_quantity > 0
                                        ? Math.min(
                                            100 - releasedPercent,
                                            order.cancelled_quantity
                                            / order.total_quantity
                                            * 100,
                                        )
                                        : 0;

                                return (

                                    <article
                                        key={order.id}
                                        className="kdb-order"
                                    >

                                        <div className="kdb-order-top">

                                            <div>

                                                <strong>
                                                    {order.co_number}
                                                </strong>

                                                <p>

                                                    <MapPin size={15} />

                                                    {order.location_code}
                                                    {' — '}
                                                    {order.location_name}

                                                </p>

                                            </div>

                                            <span className="kdb-remaining-badge">
                                                Sisa {order.remaining_quantity} porsi
                                            </span>

                                        </div>

                                        <div className="kdb-order-time">

                                            <Clock size={15} />

                                            {order.ordered_at
                                                ? formatReleaseDateTime(
                                                    order.ordered_at,
                                                )
                                                : '—'}

                                        </div>

                                        <div
                                            className="kdb-progress-track"
                                            aria-hidden="true"
                                        >

                                            <div
                                                className="kdb-progress-released"
                                                style={{
                                                    width: `${releasedPercent}%`,
                                                }}
                                            />

                                            <div
                                                className="kdb-progress-cancelled"
                                                style={{
                                                    width: `${cancelledPercent}%`,
                                                }}
                                            />

                                        </div>

                                        <div className="kdb-order-quantities">

                                            <span>
                                                Pesanan {order.total_quantity}
                                            </span>

                                            <span>
                                                Keluar {order.released_quantity}
                                            </span>

                                            {order.cancelled_quantity > 0 && (

                                                <span>
                                                    Batal {order.cancelled_quantity}
                                                </span>

                                            )}

                                        </div>

                                    </article>

                                );
                            })}

                        </div>

                        {data && (

                            <div className="kdb-panel-footer">

                                <Link
                                    href="/kitchen/production-history"
                                    className="kdb-panel-link"
                                >
                                    Lihat Riwayat Produksi
                                    <ArrowUpRight size={16} />
                                </Link>

                            </div>

                        )}

                    </section>

                    {/* Recent Releases */}

                    <section className="kdb-panel">

                        <div className="kdb-panel-heading">

                            <div>

                                <h2>
                                    Pengeluaran Terbaru
                                </h2>

                                <p>

                                    {context
                                        ? `Tanggal operasional ${formatOperationalDate(context.operational_date)}`
                                        : 'Tanggal operasional belum tersedia'}

                                </p>

                            </div>

                            <Link
                                href="/kitchen/expenditures"
                                className="kdb-panel-link"
                            >
                                Data Pengeluaran
                                <ArrowUpRight size={16} />
                            </Link>

                        </div>

                        {loading && (

                            <div className="kdb-empty">
                                Memuat pengeluaran makanan...
                            </div>

                        )}

                        {data && !context && (

                            <div className="kdb-empty">
                                Tanggal operasional belum
                                dapat ditentukan.
                            </div>

                        )}

                        {data && context && data.recent_releases.length === 0 && (

                            <div className="kdb-empty">

                                <Utensils size={32} />

                                <strong>
                                    Belum ada pengeluaran
                                </strong>

                                <p>
                                    Transaksi makanan keluar
                                    akan muncul di sini.
                                </p>

                            </div>

                        )}

                        {!loading && !data && (

                            <div className="kdb-empty">
                                Data pengeluaran belum dapat dimuat.
                            </div>

                        )}

                        <div className="kdb-release-list">

                            {data?.recent_releases.map(
                                (release) => (

                                    <article
                                        key={release.id}
                                        className="kdb-release"
                                    >

                                        <div className="kdb-release-icon">
                                            <Utensils size={21} />
                                        </div>

                                        <div className="kdb-release-copy">

                                            <strong>
                                                {release.menu_name}
                                            </strong>

                                            <span>
                                                {release.co_number}
                                            </span>

                                            <p>

                                                {release.released_at
                                                    ? formatReleaseDateTime(
                                                        release.released_at,
                                                    )
                                                    : '—'}

                                            </p>

                                            <p>

                                                {release.shift_name}

                                                {release.recorder.employee_name
                                                    ? ` · ${release.recorder.employee_name}`
                                                    : ''}

                                            </p>

                                        </div>

                                        <span className="kdb-release-quantity">
                                            +{release.quantity} porsi
                                        </span>

                                    </article>

                                ),
                            )}

                        </div>

                        {daySummary && (

                            <div className="kdb-day-total">

                                <span>
                                    Total makanan keluar
                                    hari operasional
                                </span>

                                <strong>
                                    {formatQuantity(
                                        daySummary.total_quantity,
                                    )} porsi
                                </strong>

                            </div>

                        )}

                    </section>

                </div>

            </div>

        </KitchenLayout>

    );
}