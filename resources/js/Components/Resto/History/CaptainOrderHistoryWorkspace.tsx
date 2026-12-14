import {
    useEffect,
    useState,
} from 'react';

import {
    Search,
    Filter,
    X,
    RefreshCw,
    ReceiptText,
    ChevronLeft,
    ChevronRight,
    AlertCircle,
    LoaderCircle,
    History,
    Package,
    ChefHat,
    Coffee,
} from 'lucide-react';

import {
    useCaptainOrderHistory,
} from '@/Hooks/useCaptainOrderHistory';

import HistoryLocationFilter
    from './HistoryLocationFilter';

import HistoryStatusFilter
    from './HistoryStatusFilter';

import CaptainOrderHistoryCard
    from './CaptainOrderHistoryCard';

import type {
    OrderLocationOption,
} from '@/types/orders';

import type {
    CaptainOrderHistoryItem,
    CaptainOrderHistoryStatus,
    HistoryStaffOption,
} from '@/types/resto-history';

import HistoryPeriodFilter
    from './HistoryPeriodFilter';

import HistoryStaffFilter
    from './HistoryStaffFilter';

import HistorySummary
    from './HistorySummary';

interface Props {
    locations: OrderLocationOption[];

    staff: HistoryStaffOption[];

    onViewOrder: (
        order: CaptainOrderHistoryItem,
    ) => void;
}

const INPUT_CLASS = `
    h-11 w-full min-w-0 rounded-xl
    border border-slate-200 bg-white
    px-3 text-sm text-slate-700
    outline-none transition
    focus:border-[#B38C4D]
    focus:ring-2 focus:ring-[#B38C4D]/20
`;

const PAGE_BUTTON_CLASS =
    'history-pagination-button';

/*
|--------------------------------------------------------------------------
| Captain Order History Workspace
|--------------------------------------------------------------------------
*/

export default function CaptainOrderHistoryWorkspace({
    locations,
    staff,
    onViewOrder,
}: Props) {
    const history =
        useCaptainOrderHistory();

    const [keyword, setKeyword] =
        useState('');

    const {
        updateFilters,
    } = history;

    const appliedKeyword =
        history.filters.q;

    const data =
        history.data;

    const hasFilters =
        history.filters.q !== ''
        || history.filters.status !== 'all'
        || history.filters.location_id !== null
        || history.filters.session_id !== null
        || history.filters.created_by_user_id !== null
        || history.filters.period !== 'all';

    /*
    |--------------------------------------------------------------------------
    | Live Search — 350ms Debounce
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        const normalizedKeyword =
            keyword.trim();

        if (
            normalizedKeyword === appliedKeyword
        ) {
            return;
        }

        const timeout =
            window.setTimeout(() => {
                updateFilters({
                    q: normalizedKeyword,
                });
            }, 350);

        return () => {
            window.clearTimeout(timeout);
        };

    }, [
        keyword,
        appliedKeyword,
        updateFilters,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Reset & Refresh
    |--------------------------------------------------------------------------
    */

    function reset() {
        setKeyword('');

        history.resetFilters();
    }

    function refresh() {
        if (
            keyword.trim() !== appliedKeyword
        ) {
            updateFilters({
                q: keyword.trim(),
            });

            return;
        }

        history.refresh();
    }

    return (
        <section className="min-w-0 space-y-5">

            {/* Search & Filters */}

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">

                {/* Filter Header */}

                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                    <div className="flex items-center gap-2">
                        <Filter
                            size={19}
                            className="text-[#96723A]"
                        />

                        <h2 className="font-bold text-[#14263D]">
                            Pencarian & Filter
                        </h2>
                    </div>

                    {(hasFilters || keyword) && (
                        <button
                            type="button"
                            onClick={reset}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                        >
                            <X size={14} />

                            Reset Filter
                        </button>
                    )}
                </div>

                {/* Live Search */}

                <div className="relative min-w-0">
                    <Search
                        size={19}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                        type="text"
                        value={keyword}
                        maxLength={150}
                        aria-label="Cari Captain Order"
                        placeholder="Cari nomor CO, sesi, tamu, atau penulis CO..."
                        onChange={event =>
                            setKeyword(
                                event.target.value,
                            )
                        }
                        className={`${INPUT_CLASS} pl-10 pr-11`}
                    />

                    {keyword !== '' && (
                        <button
                            type="button"
                            aria-label="Hapus pencarian"
                            onClick={() => {
                                setKeyword('');

                                updateFilters({
                                    q: '',
                                });
                            }}
                            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                            <X size={17} />
                        </button>
                    )}
                </div>

                {/* Date Period Filter */}

                <div className="mt-4">
                    <HistoryPeriodFilter
                        value={history.filters}

                        onChange={dateFilters =>
                            updateFilters({
                                ...dateFilters,

                                q: keyword.trim(),
                            })
                        }
                    />
                </div>

                {/* Filter Fields */}

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">

                    {/* Captain Order Status */}

                    <HistoryStatusFilter<
                        CaptainOrderHistoryStatus | 'all'
                    >
                        label="Status CO"

                        value={history.filters.status}

                        options={[
                            {
                                value: 'all',
                                label: 'Semua Status',
                            },
                            {
                                value: 'submitted',
                                label: 'Diterbitkan',
                            },
                            {
                                value: 'cancelled',
                                label: 'Dibatalkan',
                            },
                        ]}

                        onChange={status =>
                            updateFilters({
                                q: keyword.trim(),

                                status,
                            })
                        }
                    />

                    {/* Historical Location */}

                    <HistoryLocationFilter
                        locations={locations}

                        value={history.filters.location_id}

                        onChange={locationId =>
                            updateFilters({
                                q: keyword.trim(),

                                location_id: locationId,
                            })
                        }

                        label="Lokasi CO"
                    />

                    {/* Captain Order Writer */}

                    <HistoryStaffFilter
                        staff={staff}

                        value={
                            history.filters.created_by_user_id
                        }

                        onChange={userId =>
                            updateFilters({
                                q: keyword.trim(),

                                created_by_user_id: userId,
                            })
                        }

                        label="Penulis CO"
                    />
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                    Tanggal berdasarkan tanggal penerbitan
                    Captain Order (WIB). Filter lokasi
                    menggunakan lokasi saat CO diterbitkan,
                    bukan lokasi terakhir sesi.
                </p>
            </div>

            {/* Filtered Captain Order Summary */}

            <HistorySummary
                loading={history.loading}

                error={history.error}

                items={[
                    {
                        label: 'Total CO',

                        value:
                            data?.summary.total_orders
                            ?? null,

                        icon: ReceiptText,
                    },

                    {
                        label: 'Total Qty',

                        value:
                            data?.summary.total_quantity
                            ?? null,

                        icon: Package,
                    },

                    {
                        label: 'Qty Kitchen',

                        value:
                            data?.summary.kitchen_quantity
                            ?? null,

                        icon: ChefHat,
                    },

                    {
                        label: 'Qty Resto',

                        value:
                            data?.summary.resto_quantity
                            ?? null,

                        icon: Coffee,
                    },
                ]}
            />

            {/* List Header */}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <ReceiptText
                            size={21}
                            className="text-[#96723A]"
                        />

                        <h2 className="text-lg font-bold text-[#14263D]">
                            Daftar Captain Order
                        </h2>
                    </div>

                    <p
                        className="mt-1 text-sm text-slate-500"
                        aria-live="polite"
                    >
                        {history.loading
                            ? 'Memuat data riwayat...'
                            : data
                                ? `${data.total.toLocaleString('id-ID')} CO ditemukan`
                                : 'Data belum tersedia'}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={refresh}
                    disabled={history.loading}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#14263D] transition hover:border-[#B38C4D] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <RefreshCw
                        size={16}
                        className={
                            history.loading
                                ? 'animate-spin'
                                : ''
                        }
                    />

                    Perbarui Data
                </button>
            </div>

            {/* Loading State */}

            {history.loading && (
                <div
                    role="status"
                    className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center"
                >
                    <LoaderCircle
                        size={34}
                        className="animate-spin text-[#B38C4D]"
                    />

                    <strong className="text-[#14263D]">
                        Memuat riwayat Captain Order
                    </strong>

                    <p className="text-sm text-slate-500">
                        Mengambil data dari server.
                    </p>
                </div>
            )}

            {/* Error State */}

            {!history.loading
                && history.error && (
                    <div
                        role="alert"
                        className="rounded-2xl border border-amber-200 bg-amber-50 p-5"
                    >
                        <div className="flex items-start gap-3">
                            <AlertCircle
                                size={23}
                                className="shrink-0 text-amber-700"
                            />

                            <div className="min-w-0">
                                <strong className="text-amber-900">
                                    Riwayat belum dapat dimuat
                                </strong>

                                <p className="mt-1 break-words text-sm text-amber-800">
                                    {history.error}
                                </p>

                                <button
                                    type="button"
                                    onClick={refresh}
                                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#14263D] px-4 py-2.5 text-sm font-semibold text-white"
                                >
                                    <RefreshCw size={16} />

                                    Coba Lagi
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            {/* Empty State */}

            {!history.loading
                && !history.error
                && data
                && data.data.length === 0 && (
                    <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">

                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3EBDD] text-[#96723A]">
                            <History size={30} />
                        </div>

                        <strong className="text-[#14263D]">
                            Tidak ada Captain Order ditemukan
                        </strong>

                        <p className="max-w-sm text-sm text-slate-500">
                            {hasFilters
                                ? 'Coba gunakan kata kunci atau filter lainnya.'
                                : 'Riwayat akan muncul setelah Captain Order diterbitkan.'}
                        </p>

                        {hasFilters && (
                            <button
                                type="button"
                                onClick={reset}
                                className="rounded-xl bg-[#14263D] px-4 py-2.5 text-sm font-semibold text-white"
                            >
                                Reset Filter
                            </button>
                        )}
                    </div>
                )}

            {/* Captain Order List */}

            {!history.loading
                && !history.error
                && data
                && data.data.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">

                        {data.data.map(order => (
                            <CaptainOrderHistoryCard
                                key={order.id}

                                order={order}

                                onViewDetail={() =>
                                    onViewOrder(order)
                                }
                            />
                        ))}

                    </div>
                )}

            {/* Pagination */}

            {!history.loading
                && !history.error
                && data
                && data.total > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">

                        <div>
                            <p className="text-sm font-semibold text-[#14263D]">
                                Halaman {data.current_page}
                                {' dari '}
                                {data.last_page}
                            </p>

                            <p className="mt-0.5 text-xs text-slate-500">
                                Menampilkan {data.from ?? 0}
                                {'–'}
                                {data.to ?? 0}
                                {' dari '}
                                {data.total} CO
                            </p>
                        </div>

                        <div className="flex items-center gap-2">

                            <button
                                type="button"
                                aria-label="Halaman sebelumnya"
                                disabled={data.current_page <= 1}
                                onClick={() =>
                                    history.changePage(
                                        data.current_page - 1,
                                    )
                                }
                                className={PAGE_BUTTON_CLASS}
                            >
                                <ChevronLeft size={20} />
                            </button>

                            <span className="flex h-10 min-w-10 items-center justify-center rounded-xl bg-[#14263D] px-3 text-sm font-semibold text-white">
                                {data.current_page}
                            </span>

                            <button
                                type="button"
                                aria-label="Halaman berikutnya"
                                disabled={
                                    data.current_page
                                    >= data.last_page
                                }
                                onClick={() =>
                                    history.changePage(
                                        data.current_page + 1,
                                    )
                                }
                                className={PAGE_BUTTON_CLASS}
                            >
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    </div>
                )}
        </section>
    );
}