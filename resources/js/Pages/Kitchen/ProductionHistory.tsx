import {
    useState,
} from 'react';

import { Head } from '@inertiajs/react';

import {
    Filter,
    Search,
    RefreshCw,
    RotateCcw,
    ReceiptText,
    Clock,
    CheckCircle2,
    XCircle,
    MapPin,
    Eye,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import useKitchenProductionHistory from
    '@/Hooks/useKitchenProductionHistory';

import {
    ProductionProgress,
    ProductionStatusBadge,
    PRODUCTION_STATUS_LABELS,
} from '@/Components/Kitchen/Production/ProductionProgress';

import ProductionHistoryDetailDialog from
    '@/Components/Kitchen/Production/ProductionHistoryDetailDialog';

import {
    formatReleaseDateTime,
} from '@/Components/Kitchen/Expenditures/releasePresentation';

import type {
    KitchenProductionStatus,
} from '@/types/kitchen-production';

import '../../../css/kitchen-production-history.css';

export default function ProductionHistory() {

    const history =
        useKitchenProductionHistory();

    const [selectedOrderId, setSelectedOrderId] =
        useState<number | null>(null);

    const { result, draft } = history;

    const summary = result?.summary;

    const pagination = result?.pagination;

    const statuses = Object.entries(
        PRODUCTION_STATUS_LABELS,
    );

    const summaryCards = [

        {
            label: 'Total CO',

            value: summary?.order_count ?? 0,

            icon: ReceiptText,

            color: 'navy',
        },

        {
            label: 'Belum Selesai',

            value:
                (summary?.pending_count ?? 0)
                + (summary?.partial_count ?? 0),

            icon: Clock,

            color: 'gold',
        },

        {
            label: 'Selesai',

            value: summary?.completed_count ?? 0,

            icon: CheckCircle2,

            color: 'green',
        },

        {
            label: 'Dibatalkan',

            value: summary?.cancelled_count ?? 0,

            icon: XCircle,

            color: 'red',
        },
    ];

    return (

        <KitchenLayout
            title="Riwayat Produksi"
            subtitle="Pemantauan progres dan riwayat pengeluaran Captain Order Kitchen."
        >

            <Head title="Riwayat Produksi Kitchen" />

            <div className="kph-layout">

                {/* Filter Panel */}

                <section className="kph-panel">

                    <div className="kph-panel-heading">

                        <div className="kph-heading-main">

                            <div className="kph-heading-icon">
                                <Filter size={24} />
                            </div>

                            <div>

                                <h2>Filter Produksi</h2>

                                <p>
                                    Pencarian berdasarkan tanggal CO
                                    dan progres pengeluaran.
                                </p>

                            </div>

                        </div>

                        <button
                            type="button"
                            className="kph-button"
                            onClick={history.refresh}
                            disabled={history.loading}
                        >
                            <RefreshCw size={18} />
                            Refresh
                        </button>

                    </div>

                    <form
                        onSubmit={(event) => {

                            event.preventDefault();

                            history.applyFilters();
                        }}
                    >

                        <div className="kph-filter-grid">

                            <label className="kph-field">

                                <span>Dari tanggal CO</span>

                                <input
                                    type="date"
                                    value={draft.date_from}
                                    onChange={(event) =>
                                        history.updateFilter(
                                            'date_from',
                                            event.target.value,
                                        )
                                    }
                                />

                            </label>

                            <label className="kph-field">

                                <span>Sampai tanggal CO</span>

                                <input
                                    type="date"
                                    value={draft.date_to}
                                    onChange={(event) =>
                                        history.updateFilter(
                                            'date_to',
                                            event.target.value,
                                        )
                                    }
                                />

                            </label>

                            <label className="kph-field">

                                <span>Status produksi</span>

                                <select
                                    value={draft.production_status}
                                    onChange={(event) =>
                                        history.updateFilter(
                                            'production_status',
                                            event.target.value as
                                            KitchenProductionStatus | '',
                                        )
                                    }
                                >
                                    <option value="">
                                        Semua status
                                    </option>

                                    {statuses.map(
                                        ([value, label]) => (

                                            <option
                                                key={value}
                                                value={value}
                                            >
                                                {label}
                                            </option>

                                        ),
                                    )}

                                </select>

                            </label>

                            <label
                                className="kph-field kph-search-field"
                            >

                                <span>Pencarian</span>

                                <div className="kph-search">

                                    <Search size={19} />

                                    <input
                                        type="search"
                                        placeholder="Nomor CO, lokasi, atau nama makanan"
                                        maxLength={150}
                                        value={draft.q}
                                        onChange={(event) =>
                                            history.updateFilter(
                                                'q',
                                                event.target.value,
                                            )
                                        }
                                    />

                                </div>

                            </label>

                        </div>

                        {history.filterError && (

                            <p
                                className="kph-form-error"
                                role="alert"
                            >
                                {history.filterError}
                            </p>

                        )}

                        <div className="kph-filter-footer">

                            <div>

                                <p className="kph-muted">
                                    Kosongkan kedua tanggal untuk
                                    melihat seluruh riwayat CO.
                                </p>

                                {history.hasUnappliedFilters && (

                                    <p className="kph-filter-warning">
                                        Filter belum diterapkan.
                                    </p>

                                )}

                            </div>

                            <div className="kph-filter-actions">

                                <button
                                    type="button"
                                    className="kph-button"
                                    onClick={history.resetFilters}
                                >
                                    <RotateCcw size={18} />
                                    Reset
                                </button>

                                <button
                                    type="submit"
                                    className="kph-button kph-button-primary"
                                >
                                    <Search size={18} />
                                    Terapkan Filter
                                </button>

                            </div>

                        </div>

                    </form>

                </section>

                {/* Loading and Error */}

                {history.loading && (

                    <section
                        className="kph-panel kph-empty"
                        role="status"
                    >
                        Memuat riwayat produksi...
                    </section>

                )}

                {history.error && (

                    <section
                        className="kph-panel kph-error"
                        role="alert"
                    >
                        <span>{history.error}</span>

                        <button
                            type="button"
                            className="kph-button"
                            onClick={history.refresh}
                        >
                            Coba Lagi
                        </button>
                    </section>

                )}

                {result && !history.loading && (

                    <>

                        {/* Summary Cards */}

                        <section
                            className="kph-summary-grid"
                            aria-label="Ringkasan produksi"
                        >

                            {summaryCards.map((card) => {

                                const Icon = card.icon;

                                return (

                                    <article
                                        key={card.label}
                                        className="kph-summary-card"
                                    >

                                        <div
                                            className={
                                                `kph-summary-icon kph-icon--${card.color}`
                                            }
                                        >
                                            <Icon size={23} />
                                        </div>

                                        <div>

                                            <small>
                                                {card.label}
                                            </small>

                                            <strong>
                                                {card.value}
                                            </strong>

                                        </div>

                                    </article>

                                );
                            })}

                        </section>

                        {/* Quantity Summary */}

                        {summary && (

                            <section
                                className="kph-panel kph-quantity-summary"
                            >

                                <div className="kph-section-heading">
                                    <h3>Ringkasan Porsi Makanan</h3>
                                </div>

                                <ProductionProgress
                                    progress={summary}
                                />

                            </section>

                        )}

                        {/* Production List */}

                        <section>

                            <div
                                className="kph-list-heading"
                            >

                                <h2>Daftar Produksi</h2>

                                <span className="kph-muted">

                                    {pagination?.total ?? 0}
                                    {' CO ditemukan'}

                                </span>

                            </div>

                            {result.orders.length === 0 && (

                                <div className="kph-panel kph-empty">
                                    Tidak ada CO yang sesuai dengan filter.
                                </div>

                            )}

                            <div className="kph-order-grid">

                                {result.orders.map((order) => (

                                    <article
                                        className="kph-order-card"
                                        key={order.id}
                                    >

                                        <div className="kph-order-header">

                                            <div>

                                                <small>
                                                    Captain Order
                                                </small>

                                                <h3>
                                                    {order.co_number}
                                                </h3>

                                            </div>

                                            <ProductionStatusBadge
                                                status={
                                                    order.production_status
                                                }
                                            />

                                        </div>

                                        <div className="kph-order-location">

                                            <MapPin size={19} />

                                            <div>

                                                <strong>
                                                    {order.location_code}
                                                    {' — '}
                                                    {order.location_name}
                                                </strong>

                                                {order.guest_name && (

                                                    <small>
                                                        {order.guest_name}
                                                    </small>

                                                )}

                                            </div>

                                        </div>

                                        <div className="kph-order-date">

                                            <Clock size={17} />

                                            <span>
                                                {order.ordered_at
                                                    ? formatReleaseDateTime(
                                                        order.ordered_at,
                                                    )
                                                    : '—'}
                                            </span>

                                        </div>

                                        <ProductionProgress
                                            progress={order}
                                        />

                                        <button
                                            type="button"
                                            className="kph-button kph-button-primary kph-detail-button"
                                            onClick={() =>
                                                setSelectedOrderId(
                                                    order.id,
                                                )
                                            }
                                        >
                                            <Eye size={19} />
                                            Lihat Detail Produksi
                                        </button>

                                    </article>

                                ))}

                            </div>

                        </section>

                        {/* Pagination */}

                        {pagination && (

                            <div className="kph-panel kph-pagination">

                                <span className="kph-muted">

                                    {result.orders.length > 0
                                        ? `Menampilkan ${(pagination.current_page - 1) * pagination.per_page + 1}–${(pagination.current_page - 1) * pagination.per_page + result.orders.length} dari ${pagination.total} CO`
                                        : 'Tidak ada CO pada halaman ini'}

                                </span>

                                <div className="kph-pagination-actions">

                                    <button
                                        type="button"
                                        className="kph-button"
                                        disabled={
                                            pagination.current_page <= 1
                                        }
                                        onClick={() =>
                                            history.goToPage(
                                                pagination.current_page - 1,
                                            )
                                        }
                                    >
                                        <ChevronLeft size={18} />
                                        Sebelumnya
                                    </button>

                                    <span>
                                        {pagination.current_page}
                                        {' / '}
                                        {pagination.last_page}
                                    </span>

                                    <button
                                        type="button"
                                        className="kph-button"
                                        disabled={
                                            pagination.current_page
                                            >= pagination.last_page
                                        }
                                        onClick={() =>
                                            history.goToPage(
                                                pagination.current_page + 1,
                                            )
                                        }
                                    >
                                        Berikutnya
                                        <ChevronRight size={18} />
                                    </button>

                                </div>

                            </div>

                        )}

                    </>

                )}

            </div>

            {selectedOrderId !== null && (

                <ProductionHistoryDetailDialog
                    key={selectedOrderId}
                    orderId={selectedOrderId}
                    onClose={() =>
                        setSelectedOrderId(null)
                    }
                />

            )}

        </KitchenLayout>

    );
}