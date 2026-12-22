import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    X,
    Clock,
    Utensils,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    AlertCircle,
} from 'lucide-react';

import {
    fetchKitchenProductionDetail,
    fetchKitchenProductionReleases,
} from '@/Services/kitchenProductionApi';

import {
    ProductionProgress,
    ProductionStatusBadge,
} from './ProductionProgress';

import {
    formatOperationalDate,
    formatReleaseDateTime,
} from '@/Components/Kitchen/Expenditures/releasePresentation';

import type {
    KitchenProductionOrderDetail,
} from '@/types/kitchen-production';

import type {
    KitchenFoodReleaseListResponse,
} from '@/types/kitchen-food-releases';

interface Props {
    orderId: number;
    onClose: () => void;
}

const ROSTER_LABELS: Record<string, string> = {
    ready: 'Roster Tersedia',
    missing: 'Roster Belum Tersedia',
    requires_review: 'Roster Perlu Ditinjau',
    unknown: 'Status Roster Tidak Diketahui',
};

export default function ProductionHistoryDetailDialog({
    orderId,
    onClose,
}: Props) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const [order, setOrder] =
        useState<KitchenProductionOrderDetail | null>(null);

    const [timeline, setTimeline] =
        useState<KitchenFoodReleaseListResponse | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [timelineLoading, setTimelineLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [timelineError, setTimelineError] =
        useState<string | null>(null);

    const [page, setPage] =
        useState(1);

    const [revision, setRevision] =
        useState(0);

    /*
    |--------------------------------------------------------------------------
    | Native Dialog
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        if (!dialog.open) {
            dialog.showModal();
        }

        return () => {

            if (dialog.open) {
                dialog.close();
            }
        };

    }, []);

    /*
    |--------------------------------------------------------------------------
    | Load Captain Order
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller = new AbortController();

        setLoading(true);

        setError(null);

        setOrder(null);

        async function load() {

            try {

                const response =
                    await fetchKitchenProductionDetail(
                        orderId,
                        controller.signal,
                    );

                if (!controller.signal.aborted) {
                    setOrder(response.order);
                }

            } catch (exception) {

                if (!controller.signal.aborted) {

                    setError(
                        exception instanceof Error
                            ? exception.message
                            : 'Detail produksi tidak dapat dimuat.',
                    );
                }

            } finally {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => controller.abort();

    }, [orderId, revision]);

    /*
    |--------------------------------------------------------------------------
    | Load Food Release Timeline
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller = new AbortController();

        setTimelineLoading(true);

        setTimelineError(null);

        setTimeline(null);

        async function load() {

            try {

                const response =
                    await fetchKitchenProductionReleases(
                        orderId,
                        page,
                        controller.signal,
                    );

                if (!controller.signal.aborted) {
                    setTimeline(response);
                }

            } catch (exception) {

                if (!controller.signal.aborted) {

                    setTimelineError(
                        exception instanceof Error
                            ? exception.message
                            : 'Riwayat pengeluaran tidak dapat dimuat.',
                    );
                }

            } finally {

                if (!controller.signal.aborted) {
                    setTimelineLoading(false);
                }
            }
        }

        void load();

        return () => controller.abort();

    }, [orderId, page, revision]);

    function refresh() {

        setRevision(
            (current) => current + 1,
        );
    }

    return (
        <dialog
            ref={dialogRef}
            className="kph-detail-dialog"
            aria-labelledby="kph-detail-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
        >

            <header className="kph-dialog-header">

                <div>
                    <h2 id="kph-detail-title">
                        Detail Produksi
                    </h2>

                    {order && (
                        <p>{order.co_number}</p>
                    )}
                </div>

                <button
                    type="button"
                    className="kph-icon-button"
                    aria-label="Tutup modal"
                    onClick={onClose}
                >
                    <X size={22} />
                </button>

            </header>

            <div className="kph-dialog-body">

                {loading && (
                    <div
                        className="kph-empty"
                        role="status"
                    >
                        Memuat detail produksi...
                    </div>
                )}

                {error && (
                    <div
                        className="kph-error"
                        role="alert"
                    >
                        <AlertCircle size={19} />

                        <span>{error}</span>

                        <button
                            type="button"
                            className="kph-button"
                            onClick={refresh}
                        >
                            Coba Lagi
                        </button>
                    </div>
                )}

                {order && !loading && (

                    <>

                        <div className="kph-detail-info">

                            <div>
                                <small>Nama tamu</small>
                                <strong>
                                    {order.guest_name || '—'}
                                </strong>
                            </div>

                            <div>
                                <small>Lokasi pesanan</small>
                                <strong>
                                    {order.location_code}
                                    {' — '}
                                    {order.location_name}
                                </strong>
                            </div>

                            <div>
                                <small>Penulis CO</small>
                                <strong>
                                    {order.writer_name}
                                </strong>
                            </div>

                            <div>
                                <small>Waktu CO</small>
                                <strong>
                                    {order.ordered_at
                                        ? formatReleaseDateTime(
                                            order.ordered_at,
                                        )
                                        : '—'}
                                </strong>
                            </div>

                        </div>

                        <section className="kph-detail-section">

                            <div className="kph-section-heading">

                                <h3>Progres Produksi</h3>

                                <ProductionStatusBadge
                                    status={
                                        order.production_status
                                    }
                                />

                            </div>

                            <ProductionProgress
                                progress={order}
                            />

                        </section>

                        <section className="kph-detail-section">

                            <div className="kph-section-heading">

                                <h3>
                                    <Utensils size={19} />
                                    Rincian Makanan
                                </h3>

                                <small>
                                    {order.items_count} baris menu
                                </small>

                            </div>

                            <div className="kph-table-scroll">

                                <table className="kph-detail-table">

                                    <thead>
                                        <tr>
                                            <th>Menu</th>
                                            <th>Pesanan</th>
                                            <th>Keluar</th>
                                            <th>Batal</th>
                                            <th>Sisa</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {order.items.map((item) => (

                                            <tr key={item.id}>

                                                <td>

                                                    <strong>
                                                        {item.menu_name}
                                                    </strong>

                                                    <small>
                                                        {item.menu_code}
                                                    </small>

                                                    {item.is_cancelled && (
                                                        <span
                                                            className="kph-status kph-status--cancelled"
                                                        >
                                                            Dibatalkan
                                                        </span>
                                                    )}

                                                    {item.notes && (
                                                        <small>
                                                            Catatan: {item.notes}
                                                        </small>
                                                    )}

                                                </td>

                                                <td>{item.quantity}</td>

                                                <td className="kph-text-green">
                                                    {item.released_quantity}
                                                </td>

                                                <td>
                                                    {item.cancelled_quantity}
                                                </td>

                                                <td>
                                                    {item.remaining_quantity}
                                                </td>

                                            </tr>

                                        ))}
                                    </tbody>

                                    <tfoot>
                                        <tr>
                                            <td>Total</td>

                                            <td>
                                                {order.total_quantity}
                                            </td>

                                            <td>
                                                {order.released_quantity}
                                            </td>

                                            <td>
                                                {order.cancelled_quantity}
                                            </td>

                                            <td>
                                                {order.remaining_quantity}
                                            </td>
                                        </tr>
                                    </tfoot>

                                </table>

                            </div>

                        </section>

                        {order.notes && (

                            <div className="kph-order-note">

                                <strong>
                                    Catatan Pesanan
                                </strong>

                                <p>{order.notes}</p>

                            </div>

                        )}

                        <section className="kph-detail-section">

                            <div className="kph-section-heading">

                                <h3>
                                    <Clock size={19} />
                                    Riwayat Pengeluaran
                                </h3>

                                <button
                                    type="button"
                                    className="kph-icon-button"
                                    aria-label="Refresh detail produksi"
                                    onClick={refresh}
                                    disabled={
                                        loading || timelineLoading
                                    }
                                >
                                    <RefreshCw size={18} />
                                </button>

                            </div>

                            {timelineLoading && (

                                <div
                                    className="kph-empty"
                                    role="status"
                                >
                                    Memuat riwayat pengeluaran...
                                </div>

                            )}

                            {timelineError && (

                                <div
                                    className="kph-error"
                                    role="alert"
                                >
                                    <AlertCircle size={19} />

                                    <span>{timelineError}</span>

                                    <button
                                        type="button"
                                        className="kph-button"
                                        onClick={refresh}
                                    >
                                        Coba Lagi
                                    </button>
                                </div>

                            )}

                            {timeline && (

                                <>

                                    <p className="kph-muted">

                                        {timeline.summary.release_count}
                                        {' transaksi · '}

                                        {timeline.summary.total_quantity}
                                        {' porsi makanan keluar'}

                                    </p>

                                    {timeline.releases.length === 0 && (

                                        <div className="kph-empty">
                                            Belum ada pengeluaran makanan.
                                        </div>

                                    )}

                                    <div className="kph-release-list">

                                        {timeline.releases.map(
                                            (release) => (

                                                <article
                                                    key={release.id}
                                                    className="kph-release-event"
                                                >

                                                    <div
                                                        className="kph-release-header"
                                                    >

                                                        <div>

                                                            <strong>
                                                                {release.menu_name}
                                                            </strong>

                                                            <small>
                                                                {release.released_at
                                                                    ? formatReleaseDateTime(
                                                                        release.released_at,
                                                                    )
                                                                    : '—'}
                                                            </small>

                                                        </div>

                                                        <span
                                                            className="kph-release-qty"
                                                        >
                                                            +{release.quantity}
                                                            {' porsi'}
                                                        </span>

                                                    </div>

                                                    <div
                                                        className="kph-release-meta"
                                                    >

                                                        <div>
                                                            <small>
                                                                Tanggal operasional
                                                            </small>

                                                            <strong>
                                                                {release.operational_date
                                                                    ? formatOperationalDate(
                                                                        release.operational_date,
                                                                    )
                                                                    : '—'}
                                                            </strong>
                                                        </div>

                                                        <div>
                                                            <small>
                                                                Shift pelaporan
                                                            </small>

                                                            <strong>
                                                                {release.shift_name}
                                                            </strong>
                                                        </div>

                                                        <div>
                                                            <small>
                                                                Petugas pencatat
                                                            </small>

                                                            <strong>
                                                                {release.recorder.employee_name
                                                                    || '—'}
                                                            </strong>

                                                            {release.recorder.employee_code && (
                                                                <small>
                                                                    {release.recorder.employee_code}
                                                                </small>
                                                            )}

                                                            {release.recorder.is_scheduled === false && (
                                                                <small>
                                                                    Tidak tercantum dalam roster
                                                                </small>
                                                            )}
                                                        </div>

                                                        <div>
                                                            <small>
                                                                Petugas terjadwal
                                                            </small>

                                                            <strong>
                                                                {release.scheduled_employees.length > 0
                                                                    ? release.scheduled_employees
                                                                        .map(
                                                                            (employee) =>
                                                                                employee.employee_name,
                                                                        )
                                                                        .join(', ')
                                                                    : '—'}
                                                            </strong>

                                                            <small>
                                                                {ROSTER_LABELS[
                                                                    release.roster_status
                                                                ] ?? ROSTER_LABELS.unknown}
                                                            </small>
                                                        </div>

                                                    </div>

                                                    {release.warnings.length > 0 && (

                                                        <div
                                                            className="kph-release-warning"
                                                        >

                                                            {release.warnings.map(
                                                                (warning, index) => (
                                                                    <p key={index}>
                                                                        {warning}
                                                                    </p>
                                                                ),
                                                            )}

                                                        </div>

                                                    )}

                                                </article>

                                            ),
                                        )}

                                    </div>

                                    {timeline.pagination.last_page > 1 && (

                                        <div className="kph-pagination">

                                            <button
                                                type="button"
                                                className="kph-button"
                                                disabled={page <= 1}
                                                onClick={() =>
                                                    setPage(
                                                        (current) =>
                                                            current - 1,
                                                    )
                                                }
                                            >
                                                <ChevronLeft size={18} />
                                                Sebelumnya
                                            </button>

                                            <span>
                                                {page}
                                                {' / '}
                                                {timeline.pagination.last_page}
                                            </span>

                                            <button
                                                type="button"
                                                className="kph-button"
                                                disabled={
                                                    page >= timeline.pagination.last_page
                                                }
                                                onClick={() =>
                                                    setPage(
                                                        (current) =>
                                                            current + 1,
                                                    )
                                                }
                                            >
                                                Berikutnya
                                                <ChevronRight size={18} />
                                            </button>

                                        </div>

                                    )}

                                    {timeline.releases.length > 0 && (
                                        <p className="kph-muted">
                                            Informasi roster merupakan
                                            jadwal saat pengeluaran
                                            dicatat, bukan bukti kehadiran.
                                        </p>
                                    )}

                                </>

                            )}

                        </section>

                    </>

                )}

            </div>

            <footer className="kph-dialog-footer">

                <button
                    type="button"
                    className="kph-button kph-button-primary"
                    onClick={onClose}
                >
                    <X size={18} />
                    Tutup
                </button>

            </footer>

        </dialog>
    );
}