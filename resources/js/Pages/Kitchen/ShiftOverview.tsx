import {
    Head,
    Link,
} from '@inertiajs/react';

import {
    AlertCircle,
    ArrowUpRight,
    CalendarClock,
    CheckCircle2,
    Clock3,
    RefreshCw,
    Users,
} from 'lucide-react';

import KitchenLayout
    from '@/Layouts/KitchenLayout';

import {
    useKitchenShiftOverview,
} from '@/Hooks/useKitchenShiftOverview';

import {
    formatOperationalDate,
    formatReleaseDateTime,
} from '@/Components/Kitchen/Expenditures/releasePresentation';

import type {
    KitchenShiftOverviewResponse,
    KitchenShiftWindow,
    KitchenShiftTimingStatus,
} from '@/types/kitchen-shift-overview';

import '../../../css/kitchen-shift-overview.css';

const timingLabels: Record<
    KitchenShiftTimingStatus,
    string
> = {
    upcoming: 'Akan Datang',
    active: 'Aktif',
    elapsed: 'Jam Shift Berlalu',
};

const rosterLabels = {
    ready: 'Roster Tersedia',
    missing: 'Roster Belum Tersedia',
    requires_review: 'Roster Perlu Ditinjau',
};

function formatClock(value: string): string {

    return new Intl.DateTimeFormat(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        },
    ).format(new Date(value));
}

function formatMoment(value: string): string {

    return new Intl.DateTimeFormat(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        },
    ).format(new Date(value)) + ' WIB';
}

/*
|--------------------------------------------------------------------------
| Current Shift
|--------------------------------------------------------------------------
*/

function CurrentShift({
    data,
}: {
    data: KitchenShiftOverviewResponse;
}) {

    const context = data.context;

    const shift = context.reporting_shift;

    return (
        <section className="kso-hero">

            <div className="kso-hero-heading">

                <div className="kso-hero-title">

                    <div className="kso-hero-icon">
                        <CalendarClock size={28} />
                    </div>

                    <div>
                        <span>
                            Shift pelaporan saat ini
                        </span>

                        <h2>{shift.shift_name}</h2>
                    </div>

                </div>

                <span className="kso-current-badge">
                    <span />
                    Aktif
                </span>

            </div>

            <div className="kso-context-grid">

                <div className="kso-context-item">
                    <span>Tanggal operasional</span>

                    <strong>
                        {formatOperationalDate(
                            context.operational_date,
                        )}
                    </strong>
                </div>

                <div className="kso-context-item">
                    <span>Jam shift pelaporan</span>

                    <strong>
                        {formatClock(shift.starts_at)}
                        {' – '}
                        {formatClock(shift.ends_at)}
                        {' WIB'}
                    </strong>
                </div>

                <div className="kso-context-item">
                    <span>Petugas pencatat</span>

                    <strong>
                        {context.recorder.employee_name}
                    </strong>
                </div>

                <div className="kso-context-item">
                    <span>Shift kerja aktif</span>

                    <strong>
                        {context.working_shifts
                            .map(
                                (item) => item.shift_name,
                            )
                            .join(', ') || '—'}
                    </strong>
                </div>

            </div>

            <div className="kso-team">

                <div className="kso-team-heading">

                    <h3>
                        <Users size={20} />

                        Petugas Terjadwal
                    </h3>

                    <span
                        className={
                            `kso-roster-badge ${context.roster.status
                            }`
                        }
                    >
                        {
                            rosterLabels[
                            context.roster.status
                            ]
                        }
                    </span>

                </div>

                {context.scheduled_employees.length > 0 ? (

                    <div className="kso-team-list">

                        {context.scheduled_employees.map(
                            (employee) => (

                                <div
                                    className="kso-team-member"
                                    key={employee.employee_id}
                                >

                                    <div className="kso-avatar">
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
                                                    (item) =>
                                                        item.shift_name,
                                                )
                                                .join(', ')}
                                        </small>
                                    </div>

                                </div>
                            ),
                        )}

                    </div>

                ) : (

                    <p className="kso-team-empty">

                        {context.roster.status === 'ready'
                            ? 'Belum ada petugas yang dijadwalkan pada jam ini.'
                            : 'Informasi petugas terjadwal belum tersedia.'}

                    </p>

                )}

            </div>

            {context.warnings.length > 0 && (

                <div className="kso-hero-warning">

                    <AlertCircle size={20} />

                    <ul>
                        {context.warnings.map(
                            (warning, index) => (
                                <li key={index}>
                                    {warning}
                                </li>
                            ),
                        )}
                    </ul>

                </div>

            )}

        </section>
    );
}

/*
|--------------------------------------------------------------------------
| Shift Window Card
|--------------------------------------------------------------------------
*/

function ShiftWindowCard({
    window,
    rosterReady,
}: {
    window: KitchenShiftWindow;
    rosterReady: boolean;
}) {

    return (
        <article
            className={[
                'kso-window-card',
                window.is_current_reporting_window
                    ? 'current'
                    : '',
            ].filter(Boolean).join(' ')}
        >

            <div className="kso-window-heading">

                <div>
                    <span className="kso-window-code">
                        {window.shift_code}
                    </span>

                    <h3>{window.shift_name}</h3>
                </div>

                <span
                    className={
                        `kso-timing-badge ${window.timing_status
                        }`
                    }
                >
                    {timingLabels[window.timing_status]}
                </span>

            </div>

            <div className="kso-window-type">

                {window.is_reporting
                    ? 'Shift Pelaporan'
                    : 'Shift Kerja Pendukung'}

            </div>

            <div className="kso-window-time">

                <Clock3 size={18} />

                <div>
                    <span>Mulai</span>

                    <strong>
                        {formatMoment(window.starts_at)}
                    </strong>
                </div>

                <div>
                    <span>Selesai</span>

                    <strong>
                        {formatMoment(window.ends_at)}
                    </strong>
                </div>

            </div>

            <div className="kso-window-team">

                <h4>
                    <Users size={17} />

                    Petugas Terjadwal

                    <span className="kso-employee-count">
                        {window.scheduled_employees.length}
                    </span>
                </h4>

                {window.scheduled_employees.length > 0 ? (

                    <div className="kso-window-employees">

                        {window.scheduled_employees.map(
                            (employee) => (

                                <div
                                    className="kso-employee"
                                    key={employee.employee_id}
                                >

                                    <div className="kso-avatar">
                                        {employee.employee_name
                                            .charAt(0)
                                            .toUpperCase()}
                                    </div>

                                    <div className="kso-employee-copy">

                                        <strong>
                                            {employee.employee_name}
                                        </strong>

                                        <small>
                                            {employee.employee_code}
                                        </small>

                                    </div>

                                    {employee.is_recorder && (
                                        <span className="kso-you">
                                            Anda
                                        </span>
                                    )}

                                </div>
                            ),
                        )}

                    </div>

                ) : (

                    <div className="kso-window-empty">

                        {rosterReady
                            ? 'Belum ada petugas yang dijadwalkan.'
                            : 'Roster belum tersedia atau perlu ditinjau.'}

                    </div>

                )}

            </div>

            {window.is_current_reporting_window && (

                <div className="kso-current-note">

                    <CheckCircle2 size={16} />

                    Shift pelaporan yang sedang berlaku

                </div>

            )}

        </article>
    );
}

/*
|--------------------------------------------------------------------------
| Daily Shift Schedule
|--------------------------------------------------------------------------
*/

function ShiftSchedule({
    data,
}: {
    data: KitchenShiftOverviewResponse;
}) {

    return (
        <section className="kso-section">

            <div className="kso-section-heading">

                <div>

                    <h2>Jadwal Shift Operasional</h2>

                    <p>
                        {formatMoment(
                            data.operational_day.starts_at,
                        )}

                        {' — '}

                        {formatMoment(
                            data.operational_day.ends_at,
                        )}
                    </p>

                </div>

                <span className="kso-muted">
                    {data.windows.length} jadwal shift
                </span>

            </div>

            <div className="kso-window-grid">

                {data.windows.map(
                    (window) => (

                        <ShiftWindowCard
                            key={window.window_id}
                            window={window}
                            rosterReady={
                                data.context.roster.status === 'ready'
                            }
                        />

                    ),
                )}

            </div>

            <p className="kso-schedule-note">

                Informasi petugas merupakan jadwal kerja
                dan bukan bukti kehadiran.

            </p>

        </section>
    );
}

/*
|--------------------------------------------------------------------------
| Reporting Shift Summary
|--------------------------------------------------------------------------
*/

function ReportingSummary({
    data,
}: {
    data: KitchenShiftOverviewResponse;
}) {

    const summary =
        data.operational_day_summary;

    return (
        <section className="kso-panel">

            <div className="kso-section-heading">

                <div>
                    <h2>
                        Rekap Pengeluaran per Shift
                    </h2>

                    <p>
                        Tanggal operasional{' '}

                        {formatOperationalDate(
                            data.operational_day.date,
                        )}
                    </p>
                </div>

                <Link
                    href="/kitchen/expenditures"
                    className="kso-link"
                >
                    Data Pengeluaran

                    <ArrowUpRight size={17} />
                </Link>

            </div>

            <div className="kso-summary-grid">

                <div className="kso-summary-item">

                    <span>Captain Order</span>

                    <strong>
                        {summary.order_count}
                    </strong>

                    <small>CO dengan pengeluaran</small>

                </div>

                <div className="kso-summary-item">

                    <span>Transaksi Pengeluaran</span>

                    <strong>
                        {summary.release_count}
                    </strong>

                    <small>Catatan pengeluaran</small>

                </div>

                <div className="kso-summary-item green">

                    <span>Total Makanan Keluar</span>

                    <strong>
                        {summary.total_quantity}
                    </strong>

                    <small>Porsi makanan</small>

                </div>

            </div>

            <div className="kso-table-scroll">

                <table className="kso-table">

                    <thead>
                        <tr>
                            <th>Shift Pelaporan</th>

                            <th className="numeric">
                                CO
                            </th>

                            <th className="numeric">
                                Transaksi
                            </th>

                            <th className="numeric">
                                Porsi Keluar
                            </th>
                        </tr>
                    </thead>

                    <tbody>

                        {data.reporting_summaries.map(
                            (row) => (

                                <tr key={row.shift_id}>

                                    <td>

                                        <div className="kso-table-shift">

                                            <strong>
                                                {row.shift_name
                                                    ?? row.shift_code
                                                    ?? '—'}
                                            </strong>

                                            {row.is_current_reporting_shift && (

                                                <span className="kso-timing-badge active">
                                                    Aktif
                                                </span>

                                            )}

                                            {!row.is_in_current_schedule && (

                                                <span className="kso-timing-badge elapsed">
                                                    Historis
                                                </span>

                                            )}

                                        </div>

                                        <small>
                                            {row.shift_code ?? '—'}
                                        </small>

                                    </td>

                                    <td className="numeric">
                                        {row.order_count}
                                    </td>

                                    <td className="numeric">
                                        {row.release_count}
                                    </td>

                                    <td className="numeric kso-quantity">
                                        {row.total_quantity}
                                    </td>

                                </tr>
                            ),
                        )}

                    </tbody>

                    <tfoot>

                        <tr>

                            <td>
                                Total Hari Operasional
                            </td>

                            <td className="numeric">
                                {summary.order_count}
                            </td>

                            <td className="numeric">
                                {summary.release_count}
                            </td>

                            <td className="numeric">
                                {summary.total_quantity}
                            </td>

                        </tr>

                    </tfoot>

                </table>

            </div>

            <p className="kso-summary-note">

                Satu CO dapat memiliki pengeluaran pada
                beberapa shift. Total CO harian menghitung
                setiap CO hanya satu kali.

            </p>

        </section>
    );
}

/*
|--------------------------------------------------------------------------
| Kitchen Shift Overview Page
|--------------------------------------------------------------------------
*/

export default function ShiftOverview() {

    const {
        data,
        refreshing,
        error,
        refresh,
    } = useKitchenShiftOverview();

    return (
        <KitchenLayout
            title="Sesi Shift"
            subtitle="Jadwal kerja dan ringkasan pengeluaran makanan berdasarkan shift."
        >

            <Head title="Sesi Shift Kitchen" />

            <div className="kso-workspace">

                <div className="kso-toolbar">

                    <span className="kso-muted">

                        {data
                            ? `Diperbarui: ${formatReleaseDateTime(
                                data.generated_at,
                            )
                            }`
                            : 'Informasi shift operasional'}

                    </span>

                    <button
                        type="button"
                        className="kso-refresh-button"
                        onClick={refresh}
                        disabled={refreshing}
                    >
                        <RefreshCw
                            size={17}
                            className={
                                refreshing
                                    ? 'kso-spinning'
                                    : undefined
                            }
                        />

                        {refreshing
                            ? 'Memuat...'
                            : 'Refresh'}

                    </button>

                </div>

                {error && (

                    <div
                        className="kso-error"
                        role="alert"
                    >
                        <AlertCircle size={22} />

                        <div>
                            <strong>
                                {data
                                    ? 'Pembaruan data gagal'
                                    : 'Informasi shift tidak tersedia'}
                            </strong>

                            <p>{error}</p>

                            {data && (

                                <p>
                                    Menampilkan data terakhir
                                    yang berhasil dimuat.
                                </p>

                            )}
                        </div>

                    </div>

                )}

                {!data && refreshing && (

                    <div className="kso-loading">

                        <RefreshCw
                            size={28}
                            className="kso-spinning"
                        />

                        Memuat informasi sesi shift...

                    </div>

                )}

                {data && (

                    <>

                        <CurrentShift data={data} />

                        <ShiftSchedule data={data} />

                        <ReportingSummary data={data} />

                    </>

                )}

            </div>

        </KitchenLayout>
    );
}