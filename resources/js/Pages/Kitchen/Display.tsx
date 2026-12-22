import RecordingContextPanel from '@/Components/Kitchen/Shift/RecordingContextPanel';

import {
    useEffect,
    useState,
} from 'react';

import type {
    FormEvent,
} from 'react';

import {
    Head,
} from '@inertiajs/react';

import {
    ChefHat,
    ClipboardList,
    Search,
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    MapPin,
    Clock3,
    ChevronLeft,
    ChevronRight,
    Eye,
} from 'lucide-react';

import KitchenLayout
    from '@/Layouts/KitchenLayout';

import CaptainOrderDetailDialog
    from '@/Components/Kitchen/Orders/CaptainOrderDetailDialog';

import FoodReleaseProgress, {
    FoodReleaseStatus,
} from '@/Components/Kitchen/Orders/FoodReleaseProgress';

import {
    fetchKitchenCaptainOrders,
} from '@/Services/kitchenOrderApi';

import type {
    KitchenOrderFilters,
    KitchenOrderListResponse,
} from '@/types/kitchen-orders';

import '../../../css/kitchen-display.css';

const initialFilters: KitchenOrderFilters = {
    q: '',
    date: '',
    page: 1,
};

function formatDateTime(
    value: string | null,
): string {

    if (!value) {
        return '—';
    }

    return new Date(value).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }) + ' WIB';
}

export default function Display() {

    const [result, setResult] =
        useState<KitchenOrderListResponse | null>(
            null,
        );

    const [filters, setFilters] =
        useState<KitchenOrderFilters>(
            initialFilters,
        );

    const [search, setSearch] =
        useState('');

    const [date, setDate] =
        useState('');

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState('');

    const [revision, setRevision] =
        useState(0);

    const [selectedOrderId, setSelectedOrderId] =
        useState<number | null>(null);

    /*
    |--------------------------------------------------------------------------
    | Fetch Captain Orders
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller =
            new AbortController();

        setLoading(true);
        setError('');
        setResult(null);

        fetchKitchenCaptainOrders(
            filters,
            controller.signal,
        )
            .then(response => {

                if (!controller.signal.aborted) {
                    setResult(response);
                }
            })
            .catch((exception: unknown) => {

                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Pesanan Kitchen gagal dimuat.',
                );
            })
            .finally(() => {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => {
            controller.abort();
        };

    }, [
        filters,
        revision,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Filters
    |--------------------------------------------------------------------------
    */

    function applyFilters(
        event: FormEvent<HTMLFormElement>,
    ): void {

        event.preventDefault();

        setFilters({
            q: search.trim(),
            date,
            page: 1,
        });
    }

    function resetFilters(): void {

        setSearch('');
        setDate('');

        setFilters({
            ...initialFilters,
        });
    }

    const pagination = result?.pagination;

    const orders = result?.orders ?? [];

    return (
        <KitchenLayout
            title="Kitchen Display"
            subtitle="Penerimaan Captain Order khusus Kitchen."
        >
            <Head title="Kitchen Display" />

            <RecordingContextPanel />

            <div className="kds-orders">
                <section className="panel kds-toolbar">

                    <div className="kds-toolbar-heading">
                        <div className="kds-heading-icon">
                            <ChefHat size={26} />
                        </div>

                        <div>
                            <h2>Captain Order Kitchen</h2>

                            <p>
                                Daftar pesanan tujuan Kitchen.
                            </p>
                        </div>

                        <button
                            type="button"
                            className="kds-button"
                            disabled={loading}
                            onClick={() =>
                                setRevision(
                                    value => value + 1,
                                )
                            }
                        >
                            <RefreshCw
                                size={17}
                                className={
                                    loading
                                        ? 'kds-spinner'
                                        : undefined
                                }
                            />

                            Refresh
                        </button>
                    </div>

                    <form
                        className="kds-filters"
                        onSubmit={applyFilters}
                    >
                        <label>
                            <span>Pencarian</span>

                            <div className="kds-search-input">
                                <Search size={18} />

                                <input
                                    type="search"
                                    value={search}
                                    maxLength={150}
                                    placeholder="Nomor CO atau lokasi"
                                    onChange={event =>
                                        setSearch(
                                            event.target.value,
                                        )
                                    }
                                />
                            </div>
                        </label>

                        <label>
                            <span>Tanggal CO</span>

                            <input
                                type="date"
                                value={date}
                                onChange={event =>
                                    setDate(
                                        event.target.value,
                                    )
                                }
                            />
                        </label>

                        <button
                            type="submit"
                            className="kds-button kds-button-primary"
                            disabled={loading}
                        >
                            <Search size={17} />

                            Cari
                        </button>

                        <button
                            type="button"
                            className="kds-button"
                            onClick={resetFilters}
                        >
                            Reset
                        </button>
                    </form>
                </section>

                <div className="kds-section-heading">
                    <h2>Daftar Captain Order</h2>

                    {pagination && (
                        <small>
                            {pagination.total}
                            {' CO ditemukan'}
                        </small>
                    )}
                </div>

                {loading && (
                    <div className="panel kds-empty">
                        <LoaderCircle
                            size={34}
                            className="kds-spinner"
                        />

                        <strong>
                            Memuat pesanan Kitchen
                        </strong>
                    </div>
                )}

                {error && !loading && (
                    <div
                        className="panel kds-error"
                        role="alert"
                    >
                        <AlertCircle size={26} />

                        <strong>
                            Pesanan gagal dimuat
                        </strong>

                        <p>{error}</p>

                        <button
                            type="button"
                            className="kds-button"
                            onClick={() =>
                                setRevision(
                                    value => value + 1,
                                )
                            }
                        >
                            <RefreshCw size={17} />

                            Coba Lagi
                        </button>
                    </div>
                )}

                {!loading && !error && (
                    <>
                        {orders.length === 0 ? (
                            <div className="panel kds-empty">
                                <ClipboardList size={38} />

                                <strong>
                                    Tidak ada Captain Order
                                </strong>

                                <p>
                                    Tidak ditemukan pesanan
                                    Kitchen yang sesuai.
                                </p>
                            </div>
                        ) : (
                            <div className="kds-order-grid">
                                {orders.map(order => (
                                    <article
                                        key={order.id}
                                        className="panel kds-order-card"
                                    >
                                        <div className="kds-card-header">
                                            <div>
                                                <small>
                                                    Captain Order
                                                </small>

                                                <h3>
                                                    {order.co_number}
                                                </h3>
                                            </div>

                                            <FoodReleaseStatus
                                                status={order.release_status}
                                            />
                                        </div>

                                        <div className="kds-card-location">
                                            <MapPin size={19} />

                                            <div>
                                                <strong>
                                                    {order.location_code}
                                                    {' — '}
                                                    {order.location_name}
                                                </strong>

                                                <span>
                                                    {order.guest_name
                                                        || 'Tamu tanpa nama'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="kds-card-time">
                                            <Clock3 size={16} />

                                            {formatDateTime(
                                                order.ordered_at,
                                            )}
                                        </div>

                                        <div className="kds-card-release">
                                            <small className="kds-card-menu-count">
                                                {order.items_count} jenis menu
                                            </small>

                                            <FoodReleaseProgress
                                                total={order.total_quantity}
                                                released={order.released_quantity}
                                                remaining={order.remaining_quantity}
                                                status={order.release_status}
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            className="kds-button kds-button-primary kds-card-action"
                                            onClick={() =>
                                                setSelectedOrderId(
                                                    order.id,
                                                )
                                            }
                                        >
                                            <Eye size={18} />

                                            Lihat Detail CO
                                        </button>
                                    </article>
                                ))}
                            </div>
                        )}

                        {pagination
                            && pagination.last_page > 1
                            && (
                                <div className="kds-pagination">
                                    <button
                                        type="button"
                                        className="kds-button"
                                        disabled={
                                            pagination.current_page <= 1
                                        }
                                        onClick={() =>
                                            setFilters(previous => ({
                                                ...previous,

                                                page: previous.page - 1,
                                            }))
                                        }
                                    >
                                        <ChevronLeft size={17} />

                                        Sebelumnya
                                    </button>

                                    <span>
                                        Halaman {pagination.current_page}
                                        {' dari '}
                                        {pagination.last_page}
                                    </span>

                                    <button
                                        type="button"
                                        className="kds-button"
                                        disabled={
                                            pagination.current_page
                                            >= pagination.last_page
                                        }
                                        onClick={() =>
                                            setFilters(previous => ({
                                                ...previous,

                                                page: previous.page + 1,
                                            }))
                                        }
                                    >
                                        Berikutnya

                                        <ChevronRight size={17} />
                                    </button>
                                </div>
                            )}
                    </>
                )}
            </div>

            {selectedOrderId !== null && (
                <CaptainOrderDetailDialog
                    key={selectedOrderId}
                    orderId={selectedOrderId}
                    onUpdated={() =>
                        setRevision(value => value + 1)
                    }
                    onClose={() =>
                        setSelectedOrderId(null)
                    }
                />
            )}
        </KitchenLayout>
    );
}