import {
    useEffect,
    useState,
} from 'react';

import {
    Search,
    RefreshCw,
    Filter,
    X,
    Users,
    UserRound,
    MapPin,
    ReceiptText,
    Clock3,
    ChevronLeft,
    ChevronRight,
    AlertCircle,
    LoaderCircle,
    History,
    CircleCheck,
    CircleX,
    Lock,
    Package,
    Eye,
    ArrowRight,
} from 'lucide-react';

import {
    useSessionHistory,
} from '@/Hooks/useSessionHistory';

import type {
    OrderLocationOption,
} from '@/types/orders';

import type {
    SessionHistoryItem,
    SessionHistoryStatus,
    HistoryStaffOption,
} from '@/types/resto-history';

import HistoryLocationFilter
    from './HistoryLocationFilter';

import HistoryStatusFilter
    from './HistoryStatusFilter';

import HistoryPeriodFilter
    from './HistoryPeriodFilter';

import HistoryStaffFilter
    from './HistoryStaffFilter';

import HistorySummary
    from './HistorySummary';

interface Props {
    locations: OrderLocationOption[];

    staff: HistoryStaffOption[];

    onViewSession: (
        session: SessionHistoryItem,
    ) => void;
}

/*
|--------------------------------------------------------------------------
| Formatting Helpers
|--------------------------------------------------------------------------
*/

function formatDateTime(
    value: string | null,
): string {
    if (!value) {
        return 'Tidak tersedia';
    }

    const date = new Date(value);

    if (
        Number.isNaN(date.getTime())
    ) {
        return 'Tidak tersedia';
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
    value: number,
): string {
    return new Intl.NumberFormat(
        'id-ID',
    ).format(value);
}

/*
|--------------------------------------------------------------------------
| Session Status
|--------------------------------------------------------------------------
*/

const STATUS_CONFIG = {
    open: {
        label: 'Terbuka',

        icon: CircleCheck,

        className:
            'border-emerald-200 bg-emerald-50 text-emerald-700',
    },

    cancelled: {
        label: 'Dibatalkan',

        icon: CircleX,

        className:
            'border-rose-200 bg-rose-50 text-rose-700',
    },

    closed: {
        label: 'Ditutup',

        icon: Lock,

        className:
            'border-slate-200 bg-slate-100 text-slate-600',
    },
};

function SessionStatus({
    status,
}: {
    status: SessionHistoryStatus;
}) {
    const config =
        STATUS_CONFIG[status];

    const Icon =
        config.icon;

    return (
        <span
            className={`
                inline-flex
                shrink-0
                items-center
                gap-1.5
                rounded-full
                border
                px-2.5
                py-1.5
                text-xs
                font-semibold
                ${config.className}
            `}
        >
            <Icon size={13} />

            {config.label}
        </span>
    );
}

/*
|--------------------------------------------------------------------------
| Session History Card
|--------------------------------------------------------------------------
*/

function SessionHistoryCard({
    session,
    opener,
    onViewDetail,
}: {
    session: SessionHistoryItem;

    opener?: HistoryStaffOption;

    onViewDetail: () => void;
}) {
    return (
        <article
            className="
                flex
                min-w-0
                flex-col
                gap-4
                rounded-2xl
                border
                border-slate-200
                bg-white
                p-4
                shadow-sm
                transition-shadow
                hover:shadow-md
                sm:p-5
            "
        >
            {/* Guest Identity */}

            <div
                className="
                    flex
                    items-start
                    gap-3
                "
            >
                <div
                    className="
                        flex
                        h-12
                        w-12
                        shrink-0
                        items-center
                        justify-center
                        rounded-xl
                        bg-[#F3EBDD]
                        text-[#96723A]
                    "
                >
                    <UserRound size={24} />
                </div>

                <div
                    className="
                        min-w-0
                        flex-1
                    "
                >
                    <h3
                        className="
                            break-words
                            text-base
                            font-bold
                            text-[#14263D]
                        "
                    >
                        {session.guest_name
                            || 'Tamu tanpa nama'}
                    </h3>

                    <p
                        className="
                            mt-1
                            text-xs
                            font-medium
                            text-slate-500
                        "
                    >
                        {session.session_number}
                    </p>
                </div>

                <SessionStatus
                    status={
                        session.history_status
                    }
                />
            </div>

            {/* Location */}

            <div
                className="
                    flex
                    min-w-0
                    items-center
                    gap-2
                    rounded-xl
                    bg-slate-50
                    px-3
                    py-3
                    text-sm
                    text-slate-700
                "
            >
                <MapPin
                    size={18}
                    className="
                        shrink-0
                        text-[#96723A]
                    "
                />

                <span className="break-words">
                    {session.location
                        ? `${session.location.code} — ${session.location.name}`
                        : 'Lokasi tidak tersedia'}
                </span>
            </div>

            {/* Quantity Summary */}

            <div
                className="
                    grid
                    grid-cols-2
                    gap-3
                "
            >
                <div
                    className="
                        rounded-xl
                        border
                        border-slate-200
                        p-3
                    "
                >
                    <div
                        className="
                            flex
                            items-center
                            gap-1.5
                            text-xs
                            text-slate-500
                        "
                    >
                        <ReceiptText size={15} />

                        Captain Order
                    </div>

                    <strong
                        className="
                            mt-1
                            block
                            text-2xl
                            font-bold
                            text-[#14263D]
                        "
                    >
                        {formatNumber(
                            session.orders_count,
                        )}
                    </strong>
                </div>

                <div
                    className="
                        rounded-xl
                        border
                        border-slate-200
                        p-3
                    "
                >
                    <div
                        className="
                            flex
                            items-center
                            gap-1.5
                            text-xs
                            text-slate-500
                        "
                    >
                        <Package size={15} />

                        Total Qty
                    </div>

                    <strong
                        className="
                            mt-1
                            block
                            text-2xl
                            font-bold
                            text-[#14263D]
                        "
                    >
                        {formatNumber(
                            session.ordered_quantity,
                        )}
                    </strong>
                </div>
            </div>

            {/* Session Time */}

            <div
                className="
                    mt-auto
                    space-y-3
                    border-t
                    border-slate-100
                    pt-4
                "
            >
                <div
                    className="
                        flex
                        items-start
                        gap-2
                    "
                >
                    <Clock3
                        size={16}
                        className="
                            mt-0.5
                            shrink-0
                            text-slate-400
                        "
                    />

                    <div>
                        <p
                            className="
                                text-xs
                                text-slate-500
                            "
                        >
                            Dibuka pada
                        </p>

                        <p
                            className="
                                mt-0.5
                                text-sm
                                font-medium
                                text-slate-700
                            "
                        >
                            {formatDateTime(
                                session.opened_at,
                            )}
                        </p>
                    </div>
                </div>

                {session.closed_at && (
                    <div
                        className="
                            flex
                            items-start
                            gap-2
                        "
                    >
                        <Clock3
                            size={16}
                            className="
                                mt-0.5
                                shrink-0
                                text-slate-400
                            "
                        />

                        <div>
                            <p
                                className="
                                    text-xs
                                    text-slate-500
                                "
                            >
                                {session.is_cancelled
                                    ? 'Dibatalkan pada'
                                    : 'Ditutup pada'}
                            </p>

                            <p
                                className="
                                    mt-0.5
                                    text-sm
                                    font-medium
                                    text-slate-700
                                "
                            >
                                {formatDateTime(
                                    session.closed_at,
                                )}
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* Session Opening Staff */}

            <div className="flex items-start gap-2">
                <UserRound
                    size={16}
                    className="mt-0.5 shrink-0 text-slate-400"
                />

                <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                        Dibuka oleh
                    </p>

                    <p className="mt-0.5 break-words text-sm font-semibold text-slate-700">
                        {opener?.name
                            ?? 'Petugas tidak tersedia'}

                        {opener && !opener.is_active && (
                            <span className="ml-1 text-xs font-normal text-slate-500">
                                (Nonaktif)
                            </span>
                        )}
                    </p>
                </div>
            </div>

            {/* View Session Detail */}

            <div className="border-t border-slate-100 pt-3">

                <button
                    type="button"
                    aria-label={`Lihat detail ${session.session_number}`}
                    onClick={onViewDetail}
                    className="
            history-detail-trigger
            flex
            min-h-10
            w-full
            items-center
            justify-center
            gap-2
            rounded-xl
            border
            border-[#B38C4D]/30
            bg-[#F3EBDD]/40
            px-3
            py-2.5
            text-sm
            font-semibold
            text-[#96723A]
            outline-none
            transition-colors
            hover:border-[#B38C4D]
            hover:bg-[#F3EBDD]
            focus-visible:ring-2
            focus-visible:ring-[#B38C4D]/30
        "
                >
                    <Eye
                        size={17}
                        className="shrink-0"
                    />

                    <span>
                        Lihat Detail Sesi
                    </span>

                    <ArrowRight
                        size={16}
                        className="shrink-0"
                    />
                </button>

            </div>

        </article>
    );
}

/*
|--------------------------------------------------------------------------
| Session History Workspace
|--------------------------------------------------------------------------
*/

export default function SessionHistoryWorkspace({
    locations,
    staff,
    onViewSession,
}: Props) {

    const history =
        useSessionHistory();

    const [keyword, setKeyword] =
        useState('');

    const data =
        history.data;

    const {
        updateFilters,
    } = history;

    const appliedKeyword =
        history.filters.q;

    /*
    |--------------------------------------------------------------------------
    | Automatic Search With Debounce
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
            window.clearTimeout(
                timeout,
            );
        };

    }, [
        keyword,
        appliedKeyword,
        updateFilters,
    ]);

    const hasFilters =
        history.filters.q !== ''
        || history.filters.status !== 'all'
        || history.filters.location_id !== null
        || history.filters.opened_by_user_id !== null
        || history.filters.period !== 'all';

    const inputClassName = `
        h-11
        w-full
        min-w-0
        rounded-xl
        border
        border-slate-200
        bg-white
        px-3
        text-sm
        text-slate-700
        outline-none
        transition
        focus:border-[#B38C4D]
        focus:ring-2
        focus:ring-[#B38C4D]/20
    `;

    function reset() {
        setKeyword('');

        history.resetFilters();
    }

    return (
        <section
            className="
                min-w-0
                space-y-5
            "
        >
            {/* Search & Filters */}

            <div
                className="
                    rounded-2xl
                    border
                    border-slate-200
                    bg-white
                    p-4
                    shadow-sm
                    sm:p-5
                "
            >
                <div
                    className="
                        mb-4
                        flex
                        flex-wrap
                        items-center
                        justify-between
                        gap-3
                    "
                >
                    <div
                        className="
                            flex
                            items-center
                            gap-2
                        "
                    >
                        <Filter
                            size={19}
                            className="text-[#96723A]"
                        />

                        <h2
                            className="
                                font-bold
                                text-[#14263D]
                            "
                        >
                            Pencarian & Filter
                        </h2>
                    </div>

                    {(hasFilters || keyword) && (
                        <button
                            type="button"
                            onClick={reset}
                            className="
                                inline-flex
                                items-center
                                gap-1.5
                                rounded-lg
                                px-2
                                py-2
                                text-xs
                                font-semibold
                                text-slate-500
                                hover:bg-slate-100
                            "
                        >
                            <X size={14} />

                            Reset Filter
                        </button>
                    )}
                </div>

                {/* Live Search */}

                <div
                    className="
        relative
        min-w-0
    "
                >
                    <Search
                        size={19}
                        className="
            pointer-events-none
            absolute
            left-3
            top-1/2
            -translate-y-1/2
            text-slate-400
        "
                    />

                    <input
                        type="text"
                        value={keyword}
                        maxLength={150}
                        aria-label="Cari riwayat sesi"
                        placeholder="Cari nama tamu, nomor sesi, atau CO..."
                        onChange={event =>
                            setKeyword(
                                event.target.value,
                            )
                        }
                        className={`
            ${inputClassName}
            pl-10
            pr-11
        `}
                    />

                    {keyword !== '' && (
                        <button
                            type="button"
                            aria-label="Hapus pencarian"
                            onClick={() => {
                                setKeyword('');

                                history.updateFilters({
                                    q: '',
                                });
                            }}
                            className="
                                absolute
                                right-2
                                top-1/2
                                flex
                                h-8
                                w-8
                                -translate-y-1/2
                                items-center
                                justify-center
                                rounded-lg
                                text-slate-400
                                transition
                                hover:bg-slate-100
                                hover:text-slate-700
                            "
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
                            history.updateFilters({
                                ...dateFilters,

                                q: keyword.trim(),
                            })
                        }
                    />
                </div>

                {/* Filter Fields */}

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">

                    {/* Session Status */}

                    <HistoryStatusFilter<
                        SessionHistoryStatus | 'all'
                    >
                        label="Status Sesi"

                        value={history.filters.status}

                        options={[
                            {
                                value: 'all',
                                label: 'Semua Status',
                            },
                            {
                                value: 'open',
                                label: 'Terbuka',
                            },
                            {
                                value: 'cancelled',
                                label: 'Dibatalkan',
                            },
                            {
                                value: 'closed',
                                label: 'Ditutup',
                            },
                        ]}

                        onChange={status =>
                            history.updateFilters({
                                q: keyword.trim(),

                                status,
                            })
                        }
                    />

                    {/* Session Location */}

                    <HistoryLocationFilter
                        locations={locations}

                        value={history.filters.location_id}

                        onChange={locationId =>
                            history.updateFilters({
                                q: keyword.trim(),

                                location_id: locationId,
                            })
                        }

                        label="Lokasi Sesi"
                    />

                    {/* Session Opening Staff */}

                    <HistoryStaffFilter
                        staff={staff}

                        value={
                            history.filters.opened_by_user_id
                        }

                        onChange={userId =>
                            history.updateFilters({
                                q: keyword.trim(),

                                opened_by_user_id: userId,
                            })
                        }

                        label="Petugas Pembuka Sesi"
                    />
                </div>

                <p
                    className="
                        mt-3
                        text-xs
                        leading-relaxed
                        text-slate-500
                    "
                >
                    Tanggal berdasarkan waktu pembukaan sesi
                    (WIB). Filter lokasi menggunakan lokasi
                    terakhir pada sesi tamu.
                </p>
            </div>

            {/* Filtered Session Summary */}

            <HistorySummary
                loading={history.loading}

                error={history.error}

                items={[
                    {
                        label: 'Total Sesi',

                        value:
                            data?.summary.total_sessions
                            ?? null,

                        icon: Users,
                    },

                    {
                        label: 'Terbuka',

                        value:
                            data?.summary.open_sessions
                            ?? null,

                        icon: CircleCheck,
                    },

                    {
                        label: 'Dibatalkan',

                        value:
                            data?.summary.cancelled_sessions
                            ?? null,

                        icon: CircleX,
                    },

                    {
                        label: 'Ditutup',

                        value:
                            data?.summary.closed_sessions
                            ?? null,

                        icon: Lock,
                    },
                ]}
            />

            {/* List Header */}

            <div
                className="
                    flex
                    flex-wrap
                    items-center
                    justify-between
                    gap-3
                "
            >
                <div>
                    <div
                        className="
                            flex
                            items-center
                            gap-2
                        "
                    >
                        <Users
                            size={21}
                            className="text-[#96723A]"
                        />

                        <h2
                            className="
                                text-lg
                                font-bold
                                text-[#14263D]
                            "
                        >
                            Daftar Riwayat Sesi
                        </h2>
                    </div>

                    <p
                        className="
                            mt-1
                            text-sm
                            text-slate-500
                        "
                        aria-live="polite"
                    >
                        {history.loading
                            ? 'Memuat data riwayat...'
                            : data
                                ? `${formatNumber(data.total)} sesi ditemukan`
                                : 'Data belum tersedia'}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={history.refresh}
                    disabled={history.loading}
                    className="
                        inline-flex
                        items-center
                        gap-2
                        rounded-xl
                        border
                        border-slate-200
                        bg-white
                        px-4
                        py-2.5
                        text-sm
                        font-semibold
                        text-[#14263D]
                        transition
                        hover:border-[#B38C4D]
                        disabled:cursor-not-allowed
                        disabled:opacity-50
                    "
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
                    className="
                        flex
                        min-h-64
                        flex-col
                        items-center
                        justify-center
                        gap-3
                        rounded-2xl
                        border
                        border-slate-200
                        bg-white
                        p-6
                        text-center
                    "
                >
                    <LoaderCircle
                        size={34}
                        className="
                            animate-spin
                            text-[#B38C4D]
                        "
                    />

                    <strong
                        className="text-[#14263D]"
                    >
                        Memuat riwayat sesi
                    </strong>

                    <p
                        className="
                            text-sm
                            text-slate-500
                        "
                    >
                        Mengambil data dari server.
                    </p>
                </div>
            )}

            {/* Error State */}

            {!history.loading
                && history.error && (
                    <div
                        role="alert"
                        className="
                            rounded-2xl
                            border
                            border-amber-200
                            bg-amber-50
                            p-5
                        "
                    >
                        <div
                            className="
                                flex
                                items-start
                                gap-3
                            "
                        >
                            <AlertCircle
                                size={23}
                                className="
                                    shrink-0
                                    text-amber-700
                                "
                            />

                            <div>
                                <strong
                                    className="text-amber-900"
                                >
                                    Riwayat belum dapat dimuat
                                </strong>

                                <p
                                    className="
                                        mt-1
                                        text-sm
                                        text-amber-800
                                    "
                                >
                                    {history.error}
                                </p>

                                <button
                                    type="button"
                                    onClick={
                                        history.refresh
                                    }
                                    className="
                                        mt-4
                                        inline-flex
                                        items-center
                                        gap-2
                                        rounded-xl
                                        bg-[#14263D]
                                        px-4
                                        py-2.5
                                        text-sm
                                        font-semibold
                                        text-white
                                    "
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
                    <div
                        className="
                            flex
                            min-h-64
                            flex-col
                            items-center
                            justify-center
                            gap-3
                            rounded-2xl
                            border
                            border-dashed
                            border-slate-300
                            bg-white
                            p-6
                            text-center
                        "
                    >
                        <div
                            className="
                                flex
                                h-16
                                w-16
                                items-center
                                justify-center
                                rounded-2xl
                                bg-[#F3EBDD]
                                text-[#96723A]
                            "
                        >
                            <History size={30} />
                        </div>

                        <strong
                            className="text-[#14263D]"
                        >
                            Tidak ada sesi ditemukan
                        </strong>

                        <p
                            className="
                                max-w-sm
                                text-sm
                                text-slate-500
                            "
                        >
                            {hasFilters
                                ? 'Coba gunakan kata kunci atau filter lainnya.'
                                : 'Riwayat sesi akan muncul setelah petugas membuka sesi pemesanan.'}
                        </p>

                        {hasFilters && (
                            <button
                                type="button"
                                onClick={reset}
                                className="
                                    rounded-xl
                                    bg-[#14263D]
                                    px-4
                                    py-2.5
                                    text-sm
                                    font-semibold
                                    text-white
                                "
                            >
                                Reset Filter
                            </button>
                        )}
                    </div>
                )}

            {/* Session List */}

            {!history.loading
                && !history.error
                && data
                && data.data.length > 0 && (
                    <div
                        className="
                            grid
                            grid-cols-1
                            gap-4
                            md:grid-cols-2
                            2xl:grid-cols-3
                        "
                    >
                        {data.data.map(session => (

                            <SessionHistoryCard
                                key={session.id}

                                session={session}

                                opener={staff.find(
                                    item =>
                                        item.id ===
                                        session.opened_by_user_id,
                                )}

                                onViewDetail={() =>
                                    onViewSession(session)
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
                    <div
                        className="
                            flex
                            flex-wrap
                            items-center
                            justify-between
                            gap-3
                            rounded-2xl
                            border
                            border-slate-200
                            bg-white
                            p-4
                        "
                    >
                        <div>
                            <p
                                className="
                                    text-sm
                                    font-semibold
                                    text-[#14263D]
                                "
                            >
                                Halaman {data.current_page}
                                {' dari '}
                                {data.last_page}
                            </p>

                            <p
                                className="
                                    mt-0.5
                                    text-xs
                                    text-slate-500
                                "
                            >
                                Menampilkan {data.from ?? 0}
                                {'–'}
                                {data.to ?? 0}
                                {' dari '}
                                {data.total} sesi
                            </p>
                        </div>

                        <div
                            className="
                                flex
                                items-center
                                gap-2
                            "
                        >
                            <button
                                type="button"
                                aria-label="Halaman sebelumnya"
                                disabled={
                                    data.current_page <= 1
                                }
                                onClick={() =>
                                    history.changePage(
                                        data.current_page - 1,
                                    )
                                }
                                className="history-pagination-button"
                            >
                                <ChevronLeft size={20} />
                            </button>

                            <span
                                className="
                                    flex
                                    h-10
                                    min-w-10
                                    items-center
                                    justify-center
                                    rounded-xl
                                    bg-[#14263D]
                                    px-3
                                    text-sm
                                    font-semibold
                                    text-white
                                "
                            >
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
                                className="history-pagination-button"
                            >
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    </div>
                )}
        </section>
    );
}