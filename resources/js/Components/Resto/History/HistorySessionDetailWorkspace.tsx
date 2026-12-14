import {
    ArrowLeft,
    ArrowRight,
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    MapPin,
    UserRound,
    ReceiptText,
    Package,
    ChefHat,
    Coffee,
    Clock3,
    Eye,
    Lock,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

import {
    useSessionDetail,
} from '@/Hooks/useSessionDetail';

import SessionOrderSummary
    from '../Orders/Session/SessionOrderSummary';

import SessionLocationHistory
    from '../Orders/Session/SessionLocationHistory';

import type {
    SessionHistoryItem,
    HistoryStaffOption,
} from '@/types/resto-history';

import '../../../../css/resto-session-detail.css';

/*
|--------------------------------------------------------------------------
| Component Types
|--------------------------------------------------------------------------
*/

interface Props {
    session: SessionHistoryItem;

    staff: HistoryStaffOption[];

    onBack: () => void;

    onViewOrder: (
        orderId: number,
        sessionId: number,
    ) => void;
}

/*
|--------------------------------------------------------------------------
| Formatting Helpers
|--------------------------------------------------------------------------
*/

function formatDateTime(
    value?: string | null,
): string {
    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Waktu tidak tersedia';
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
            hour12: false,
        },
    ).format(date) + ' WIB';
}

function formatNumber(
    value?: number | null,
): string {
    return value === null
        || value === undefined
        ? '—'
        : value.toLocaleString('id-ID');
}

/*
|--------------------------------------------------------------------------
| Read-only Session Detail
|--------------------------------------------------------------------------
*/

export default function HistorySessionDetailWorkspace({
    session,
    staff,
    onBack,
    onViewOrder,
}: Props) {

    const detail =
        useSessionDetail(session.id);

    const data =
        detail.data;

    const currentSession =
        data?.session;

    const orders =
        data?.orders;

    const opener = staff.find(
        item =>
            item.id ===
            currentSession?.opened_by_user_id,
    );

    /*
    |--------------------------------------------------------------------------
    | History Session Status
    |--------------------------------------------------------------------------
    */

    const isCancelled =
        session.is_cancelled
        || Boolean(
            data?.events.data.some(
                event =>
                    event.event_type ===
                    'empty_cancelled',
            ),
        );

    const statusLabel =
        currentSession?.status === 'open'
            ? 'Terbuka'
            : isCancelled
                ? 'Dibatalkan'
                : session.history_status === 'closed'
                    ? 'Ditutup'
                    : 'Berakhir';

    const statusClass =
        currentSession?.status === 'open'
            ? 'bg-emerald-100 text-emerald-700'
            : isCancelled
                ? 'bg-rose-100 text-rose-700'
                : 'bg-slate-100 text-slate-700';

    /*
    |--------------------------------------------------------------------------
    | Shared Styles
    |--------------------------------------------------------------------------
    */

    const actionClass = `
        history-detail-trigger
        inline-flex
        min-h-10
        items-center
        justify-center
        gap-2
        rounded-xl
        border
        border-slate-200
        bg-white
        px-3
        py-2.5
        text-sm
        font-semibold
        text-slate-700
        outline-none
        transition-colors
        hover:border-[#B38C4D]
        hover:text-[#96723A]
        focus-visible:ring-2
        focus-visible:ring-[#B38C4D]/30
        disabled:cursor-not-allowed
        disabled:opacity-50
    `;

    return (
        <section className="min-w-0 space-y-5">

            {/* Navigation */}

            <div className="flex flex-wrap items-center justify-between gap-3">

                <button
                    type="button"
                    className={actionClass}
                    onClick={onBack}
                >
                    <ArrowLeft size={18} />

                    Kembali ke Riwayat
                </button>

                <div className="flex flex-wrap items-center gap-2">

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">

                        <Lock size={13} />

                        Read-only
                    </span>

                    <button
                        type="button"
                        className={actionClass}
                        disabled={detail.loading}
                        onClick={() =>
                            detail.refresh(false)
                        }
                    >
                        <RefreshCw
                            size={16}
                            className={
                                detail.loading
                                    ? 'animate-spin'
                                    : ''
                            }
                        />

                        Perbarui
                    </button>

                </div>

            </div>

            {/* Loading State */}

            {detail.loading && (
                <div
                    role="status"
                    className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-6"
                >
                    <LoaderCircle
                        size={30}
                        className="animate-spin text-[#B38C4D]"
                    />

                    <p className="text-sm font-medium text-slate-500">
                        Memuat detail riwayat sesi...
                    </p>

                </div>
            )}

            {/* Error State */}

            {!detail.loading && detail.error && (
                <div
                    role="alert"
                    className="flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-white p-8 text-center"
                >
                    <AlertCircle
                        size={32}
                        className="text-rose-500"
                    />

                    <h3 className="font-bold text-[#14263D]">
                        Detail sesi belum dapat dimuat
                    </h3>

                    <p className="text-sm text-slate-500">
                        {detail.error}
                    </p>

                    <button
                        type="button"
                        className={actionClass}
                        onClick={() =>
                            detail.refresh(false)
                        }
                    >
                        <RefreshCw size={16} />

                        Coba Lagi
                    </button>

                </div>
            )}

            {/* Session Detail Content */}

            {!detail.loading
                && !detail.error
                && data
                && currentSession
                && orders
                && (
                    <>

                        {/* Session Header */}

                        <section className="min-w-0 rounded-2xl bg-[#14263D] p-5 text-white sm:p-6">

                            <div className="flex flex-wrap items-start justify-between gap-4">

                                <div className="min-w-0">

                                    <p className="text-xs font-semibold tracking-wider text-[#D5B785]">
                                        DETAIL RIWAYAT SESI
                                    </p>

                                    <h2 className="mt-2 break-words text-xl font-bold sm:text-2xl">
                                        {currentSession.guest_name
                                            || 'Tamu tanpa nama'}
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-300">
                                        {currentSession.session_number}
                                    </p>

                                    <div className="mt-4 flex items-center gap-2 text-sm text-slate-200">

                                        <MapPin
                                            size={17}
                                            className="shrink-0 text-[#D5B785]"
                                        />

                                        {currentSession.location
                                            ? `${currentSession.location.code} — ${currentSession.location.name}`
                                            : 'Lokasi tidak tersedia'}

                                    </div>

                                </div>

                                <span
                                    className={`
                                        shrink-0
                                        rounded-full
                                        px-3
                                        py-1.5
                                        text-xs
                                        font-bold
                                        ${statusClass}
                                    `}
                                >
                                    {statusLabel}
                                </span>

                            </div>

                            {/* Session Totals */}

                            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-5">

                                <div className="rounded-xl bg-white/5 p-4">

                                    <div className="flex items-center gap-2 text-xs text-slate-300">

                                        <ReceiptText
                                            size={17}
                                            className="text-[#D5B785]"
                                        />

                                        Total CO

                                    </div>

                                    <p className="mt-2 text-2xl font-bold tabular-nums">
                                        {formatNumber(
                                            currentSession.orders_count,
                                        )}
                                    </p>

                                </div>

                                <div className="rounded-xl bg-white/5 p-4">

                                    <div className="flex items-center gap-2 text-xs text-slate-300">

                                        <Package
                                            size={17}
                                            className="text-[#D5B785]"
                                        />

                                        Qty Pesanan Aktif

                                    </div>

                                    <p className="mt-2 text-2xl font-bold tabular-nums">
                                        {formatNumber(
                                            currentSession.ordered_quantity,
                                        )}
                                    </p>

                                </div>

                            </div>

                        </section>

                        {/* Session Information */}

                        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">

                            <div className="flex items-center gap-3">

                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#96723A]">
                                    <UserRound size={21} />
                                </div>

                                <div>

                                    <h3 className="font-bold text-[#14263D]">
                                        Informasi Sesi
                                    </h3>

                                    <p className="text-xs text-slate-500">
                                        Identitas dan waktu sesi pemesanan.
                                    </p>

                                </div>

                            </div>

                            <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

                                <div>

                                    <dt className="text-xs text-slate-500">
                                        Pembuka Sesi
                                    </dt>

                                    <dd className="mt-1 break-words text-sm font-semibold text-slate-700">

                                        {opener?.name
                                            || 'Petugas tidak tersedia'}

                                        {opener
                                            && !opener.is_active
                                            && (
                                                <span className="ml-1 text-xs font-medium text-slate-400">
                                                    (Nonaktif)
                                                </span>
                                            )}

                                    </dd>

                                </div>

                                <div>

                                    <dt className="text-xs text-slate-500">
                                        Status Sesi
                                    </dt>

                                    <dd className="mt-1 text-sm font-semibold text-slate-700">
                                        {statusLabel}
                                    </dd>

                                </div>

                                <div>

                                    <dt className="text-xs text-slate-500">
                                        Dibuka pada
                                    </dt>

                                    <dd className="mt-1 text-sm font-semibold text-slate-700">
                                        {formatDateTime(
                                            currentSession.opened_at,
                                        )}
                                    </dd>

                                </div>

                                <div>

                                    <dt className="text-xs text-slate-500">
                                        {isCancelled
                                            ? 'Dibatalkan pada'
                                            : 'Waktu sesi berakhir'}
                                    </dt>

                                    <dd className="mt-1 text-sm font-semibold text-slate-700">
                                        {formatDateTime(
                                            currentSession.closed_at,
                                        )}
                                    </dd>

                                </div>

                            </dl>

                        </section>

                        {/* Captain Order List */}

                        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">

                            <div className="flex items-center gap-3">

                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#96723A]">
                                    <ReceiptText size={21} />
                                </div>

                                <div className="min-w-0 flex-1">

                                    <h3 className="font-bold text-[#14263D]">
                                        Daftar Captain Order
                                    </h3>

                                    <p className="text-xs text-slate-500">
                                        Seluruh CO yang tercatat pada sesi ini.
                                    </p>

                                </div>

                                <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">
                                    {formatNumber(orders.total)} CO
                                </span>

                            </div>

                            {orders.data.length === 0 ? (

                                <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 p-8 text-center">

                                    <ReceiptText
                                        size={30}
                                        className="text-slate-300"
                                    />

                                    <strong className="text-sm text-slate-600">
                                        Belum ada Captain Order
                                    </strong>

                                    <p className="text-xs text-slate-500">
                                        Tidak ada pesanan yang tercatat pada sesi ini.
                                    </p>

                                </div>

                            ) : (

                                <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">

                                    {orders.data.map(order => (

                                        <article
                                            key={order.id}
                                            className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 p-4"
                                        >

                                            <div className="flex items-center gap-2">

                                                <ReceiptText
                                                    size={19}
                                                    className="shrink-0 text-[#96723A]"
                                                />

                                                <h4 className="min-w-0 break-words text-sm font-bold text-[#14263D]">
                                                    {order.co_number}
                                                </h4>

                                            </div>

                                            {'status' in order
                                                && order.status === 'cancelled'
                                                && (
                                                    <span className="self-start rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700">
                                                        CO Dibatalkan
                                                    </span>
                                                )}

                                            <div className="space-y-2 text-xs text-slate-500">

                                                <p className="flex items-center gap-2">

                                                    <MapPin
                                                        size={15}
                                                        className="shrink-0"
                                                    />

                                                    {order.location_code
                                                        || '—'}

                                                </p>

                                                <p className="flex items-center gap-2">

                                                    <UserRound
                                                        size={15}
                                                        className="shrink-0"
                                                    />

                                                    {order.writer_name
                                                        || '—'}

                                                </p>

                                                <p className="flex items-center gap-2">

                                                    <Clock3
                                                        size={15}
                                                        className="shrink-0"
                                                    />

                                                    {formatDateTime(
                                                        order.ordered_at,
                                                    )}

                                                </p>

                                            </div>

                                            {/* Original CO Quantity */}

                                            <div className="rounded-xl bg-slate-50 px-3 py-3">

                                                <p className="text-xs text-slate-500">
                                                    Total Qty CO
                                                </p>

                                                <strong className="mt-1 block text-xl tabular-nums text-[#14263D]">
                                                    {formatNumber(
                                                        order.total_quantity,
                                                    )}
                                                </strong>

                                            </div>

                                            <div className="grid grid-cols-2 gap-2">

                                                <div className="rounded-xl border border-slate-100 p-3">

                                                    <div className="flex items-center gap-1.5 text-xs text-slate-500">

                                                        <ChefHat
                                                            size={15}
                                                            className="shrink-0 text-[#96723A]"
                                                        />

                                                        Kitchen

                                                    </div>

                                                    <strong className="mt-1 block text-lg tabular-nums text-[#14263D]">
                                                        {formatNumber(
                                                            order.kitchen_quantity,
                                                        )}
                                                    </strong>

                                                </div>

                                                <div className="rounded-xl border border-slate-100 p-3">

                                                    <div className="flex items-center gap-1.5 text-xs text-slate-500">

                                                        <Coffee
                                                            size={15}
                                                            className="shrink-0 text-[#96723A]"
                                                        />

                                                        Resto

                                                    </div>

                                                    <strong className="mt-1 block text-lg tabular-nums text-[#14263D]">
                                                        {formatNumber(
                                                            order.resto_quantity,
                                                        )}
                                                    </strong>

                                                </div>

                                            </div>

                                            <button
                                                type="button"
                                                aria-label={`Lihat detail ${order.co_number}`}
                                                className={`${actionClass} mt-auto w-full`}
                                                onClick={() =>
                                                    onViewOrder(
                                                        order.id,
                                                        currentSession.id,
                                                    )
                                                }
                                            >
                                                <Eye size={16} />

                                                Lihat Detail CO

                                                <ArrowRight size={15} />

                                            </button>

                                        </article>

                                    ))}

                                </div>

                            )}

                            {/* Captain Order Pagination */}

                            {orders.last_page > 1 && (

                                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">

                                    <p className="text-xs text-slate-500">
                                        {orders.from ?? 0}
                                        {'–'}
                                        {orders.to ?? 0}
                                        {' dari '}
                                        {orders.total}
                                        {' CO'}
                                    </p>

                                    <div className="flex items-center gap-2">

                                        <button
                                            type="button"
                                            aria-label="Halaman CO sebelumnya"
                                            className={actionClass}
                                            disabled={!orders.prev_page_url}
                                            onClick={() =>
                                                detail.changePage(
                                                    orders.prev_page_url,
                                                )
                                            }
                                        >
                                            <ChevronLeft size={18} />
                                        </button>

                                        <span className="text-sm font-semibold text-slate-600">
                                            {orders.current_page}
                                            {' / '}
                                            {orders.last_page}
                                        </span>

                                        <button
                                            type="button"
                                            aria-label="Halaman CO berikutnya"
                                            className={actionClass}
                                            disabled={!orders.next_page_url}
                                            onClick={() =>
                                                detail.changePage(
                                                    orders.next_page_url,
                                                )
                                            }
                                        >
                                            <ChevronRight size={18} />
                                        </button>

                                    </div>

                                </div>

                            )}

                        </section>

                        {/* Session Menu Summary */}

                        <SessionOrderSummary
                            summary={data.menu_summary}
                        />

                        {/* Session Activity History */}

                        <SessionLocationHistory
                            events={data.events}
                            onPage={detail.changePage}
                        />

                    </>
                )}

        </section>
    );
}