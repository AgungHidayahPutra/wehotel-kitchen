import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    ArrowLeft,
    ArrowDown,
    MapPin,
    UserRound,
    RefreshCw,
    LayoutGrid,
    SearchX,
    AlertCircle,
    LoaderCircle,
    ChevronLeft,
    ChevronRight,
    ShoppingCart,
} from 'lucide-react';

import RestoMenuFilters from './RestoMenuFilters';
import RestoMenuCard from './RestoMenuCard';

import OrderCartPanel from '../Cart/OrderCartPanel';

import OrderCheckoutPanel
    from '../Cart/OrderCheckoutPanel';

import {
    useOrderSubmit,
} from '@/Hooks/useOrderSubmit';

import {
    useOrderCart,
} from '@/Hooks/useOrderCart';

import {
    getOrderMenu,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    OrderMenuFilters,
    OrderMenuPage,
    OrderMenuFilterOptions,
} from '@/types/order-menu';

import {
    DEFAULT_ORDER_MENU_FILTERS,
} from '@/types/order-menu';

interface Props {
    session: OrderSession;

    username: string;

    onBack: () => void;
}

export default function RestoMenuWorkspace({
    session,
    username,
    onBack,
}: Props) {
    const headingRef =
        useRef<HTMLDivElement>(null);

    const cart = useOrderCart(
        username,
        session.id,
    );

    const submission = useOrderSubmit(
        username,
        session,
        cart,
    );

    const menuLocked =
        submission.locked
        || session.status !== 'open';

    const [filters, setFilters] =
        useState<OrderMenuFilters>({
            ...DEFAULT_ORDER_MENU_FILTERS,
        });

    const [options, setOptions] =
        useState<OrderMenuFilterOptions>({
            categories: [],
            groups: [],
        });

    const [result, setResult] =
        useState<OrderMenuPage | null>(null);

    const [selectedMenuId, setSelectedMenuId] =
        useState<number | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState('');

    const [revision, setRevision] =
        useState(0);

    /*
    |--------------------------------------------------------------------------
    | Initial Scroll
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        window.scrollTo({
            top: 0,
            behavior: 'instant',
        });
    }, []);

    /*
    |--------------------------------------------------------------------------
    | Load Menu Catalog
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        const controller =
            new AbortController();

        setLoading(true);
        setError('');
        setResult(null);

        const timer = window.setTimeout(() => {
            getOrderMenu(
                filters,
                controller.signal,
            )
                .then(response => {
                    if (controller.signal.aborted) {
                        return;
                    }

                    setOptions(response.options);

                    if (
                        filters.page > response.last_page
                    ) {
                        setFilters(previous => ({
                            ...previous,

                            page: Math.max(
                                1,
                                response.last_page,
                            ),
                        }));

                        return;
                    }

                    setResult(response);
                })
                .catch((exception: unknown) => {
                    if (controller.signal.aborted) {
                        return;
                    }

                    setError(
                        exception instanceof Error
                            ? exception.message
                            : 'Daftar menu gagal dimuat.',
                    );
                })
                .finally(() => {
                    if (!controller.signal.aborted) {
                        setLoading(false);
                    }
                });
        }, 250);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };

    }, [
        filters,
        revision,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Menu Actions
    |--------------------------------------------------------------------------
    */

    function prepareLoading() {
        setLoading(true);
        setResult(null);
        setError('');
        setSelectedMenuId(null);
    }

    function updateFilters(
        changes: Partial<OrderMenuFilters>,
    ) {
        prepareLoading();

        setFilters(previous => ({
            ...previous,
            ...changes,
            page: 1,
        }));
    }

    function resetFilters() {
        prepareLoading();

        setFilters({
            ...DEFAULT_ORDER_MENU_FILTERS,
        });
    }

    function refreshMenu() {
        prepareLoading();

        setRevision(value => value + 1);
    }

    function changePage(nextPage: number) {
        if (
            !result
            || loading
            || nextPage < 1
            || nextPage > result.last_page
            || nextPage === filters.page
        ) {
            return;
        }

        prepareLoading();

        setFilters(previous => ({
            ...previous,
            page: nextPage,
        }));
    }

    function selectMenu(menuId: number) {
        setSelectedMenuId(previous =>
            previous === menuId
                ? null
                : menuId,
        );
    }

    function scrollToCart() {
        const reducedMotion =
            window.matchMedia(
                '(prefers-reduced-motion: reduce)',
            ).matches;

        document
            .getElementById('resto-order-cart')
            ?.scrollIntoView({
                behavior: reducedMotion
                    ? 'auto'
                    : 'smooth',

                block: 'start',
            });
    }

    function scrollToCheckout() {
        const reducedMotion =
            window.matchMedia(
                '(prefers-reduced-motion: reduce)',
            ).matches;

        document
            .getElementById('resto-order-checkout')
            ?.scrollIntoView({
                behavior: reducedMotion
                    ? 'auto'
                    : 'smooth',

                block: 'start',
            });
    }

    /*
    |--------------------------------------------------------------------------
    | Render Workspace
    |--------------------------------------------------------------------------
    */

    return (
        <div
            ref={headingRef}
            className="resto-menu-workspace"
        >
            <div className="resto-menu-heading">
                <button
                    type="button"
                    className="order-button secondary"
                    disabled={submission.submitting}
                    onClick={onBack}
                >
                    <ArrowLeft size={18} />

                    Kembali ke Detail Sesi
                </button>

                <div>
                    <span className="order-eyebrow">
                        RESTAURANT OPERATIONS
                    </span>

                    <h2>
                        {submission.pending
                            ? 'Lanjutkan Pengiriman CO'
                            : session.orders_count > 0
                                ? 'Tambah Pesanan'
                                : 'Buat Pesanan'}
                    </h2>

                    <p>
                        {submission.pending
                            ? 'Selesaikan pengiriman pesanan yang belum terkonfirmasi.'
                            : session.status !== 'open'
                                ? 'Sesi sudah tidak aktif.'
                                : 'Pilih makanan dan minuman untuk sesi tamu ini.'}
                    </p>
                </div>
            </div>

            {/* Selected Guest Session */}

            <section className="resto-menu-session">
                <div className="resto-menu-session-identity">
                    <div className="resto-menu-session-avatar">
                        <UserRound size={28} />
                    </div>

                    <div>
                        <span className="resto-menu-session-label">
                            SESI PEMESANAN
                        </span>

                        <h3>
                            {session.guest_name
                                || 'Tamu tanpa nama'}
                        </h3>

                        <div className="resto-menu-session-location">
                            <MapPin size={16} />

                            {session.location.code}
                            {' — '}
                            {session.location.name}
                        </div>

                        <small>
                            {session.session_number}
                        </small>
                    </div>
                </div>

                <div className="resto-menu-session-stats">
                    <div>
                        <span>Captain Order</span>

                        <strong>
                            {session.orders_count}
                        </strong>
                    </div>

                    <div>
                        <span>Qty sebelumnya</span>

                        <strong>
                            {session.ordered_quantity}
                        </strong>
                    </div>
                </div>
            </section>

            {/* Storage Status */}

            {cart.restorationWarning && (
                <div className="order-notice warning" role="alert">
                    <AlertCircle size={20} />

                    {cart.restorationWarning}
                </div>
            )}

            {cart.storageError && (
                <div className="order-notice error" role="alert">
                    <AlertCircle size={20} />

                    {cart.storageError}
                </div>
            )}

            {/* Pending Order Protection */}

            {submission.pending
                && !submission.submitting
                && (
                    <div
                        className="order-notice warning"
                        role="alert"
                    >
                        <AlertCircle size={22} />

                        <div className="order-notice-content">
                            <strong>
                                Pengiriman CO belum terkonfirmasi
                            </strong>

                            <p>
                                Terdapat pengiriman sebelumnya
                                dengan total{' '}
                                {submission.pendingQuantity}
                                {' qty pesanan.'}
                            </p>

                            <p>
                                Selesaikan pengiriman tersebut
                                sebelum membuat pesanan baru
                                atau mengubah sesi.
                            </p>

                            <button
                                type="button"

                                className="order-button secondary"

                                onClick={scrollToCheckout}
                            >
                                <RefreshCw size={17} />

                                Lihat Pengiriman CO
                            </button>
                        </div>
                    </div>
                )}

            {submission.blocked && (
                <div
                    className="order-notice error"
                    role="alert"
                >
                    <AlertCircle size={22} />

                    <div className="order-notice-content">
                        <strong>
                            Data pengiriman perlu diperiksa
                        </strong>

                        <p>
                            {submission.error}
                        </p>

                        <p>
                            Jangan membuat pengiriman baru
                            sebelum status CO sebelumnya
                            dipastikan.
                        </p>
                    </div>
                </div>
            )}

            {/* Sticky Cart Summary */}

            <div className="resto-cart-toolbar">
                <div className="cart-toolbar-icon">
                    <ShoppingCart size={23} />
                </div>

                <div
                    className="cart-toolbar-info"
                    aria-live="polite"
                >
                    <strong>
                        {submission.pending
                            ? submission.pendingQuantity
                            : cart.totalQuantity}
                        {' qty pesanan'}
                    </strong>

                    <small>
                        {submission.pending
                            ? submission.pending.payload.items.length
                            : cart.lineCount}

                        {' baris · '}

                        {submission.success
                            ? 'Tersimpan'
                            : submission.submitting
                                ? 'Mengirim'
                                : submission.pending
                                    ? 'Menunggu konfirmasi'
                                    : 'Draft'}
                    </small>
                </div>

                <button
                    type="button"
                    className="order-button primary"

                    onClick={
                        submission.pending
                            ? scrollToCheckout
                            : scrollToCart
                    }
                >
                    {submission.pending
                        ? 'Lihat Pengiriman'
                        : 'Lihat Keranjang'}

                    <ArrowDown size={17} />
                </button>
            </div>

            {/* Main Catalogue */}

            <section
                className="order-panel resto-menu-panel"
                aria-busy={loading}
            >
                <div className="order-panel-heading">
                    <div>
                        <span className="order-eyebrow">
                            LANGKAH 3
                        </span>

                        <h2>Daftar Menu</h2>

                        <p>
                            Seluruh makanan dan minuman
                            yang tersedia.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="order-button secondary"
                        disabled={loading}
                        onClick={refreshMenu}
                    >
                        <RefreshCw
                            size={17}
                            className={
                                loading
                                    ? 'order-spinner'
                                    : ''
                            }
                        />

                        Perbarui
                    </button>
                </div>

                <RestoMenuFilters
                    filters={filters}
                    options={options}
                    loading={loading}
                    onChange={updateFilters}
                    onReset={resetFilters}
                />

                {loading && (
                    <div className="order-empty" role="status">
                        <LoaderCircle
                            size={30}
                            className="order-spinner"
                        />

                        <strong>
                            Memuat daftar menu
                        </strong>

                        <p>
                            Mengambil menu dari database.
                        </p>
                    </div>
                )}

                {error && (
                    <div className="order-notice error" role="alert">
                        <AlertCircle size={20} />

                        <div className="order-notice-content">
                            <strong>
                                Menu gagal dimuat
                            </strong>

                            <p>{error}</p>

                            <button
                                type="button"
                                className="order-button secondary"
                                onClick={refreshMenu}
                            >
                                <RefreshCw size={16} />

                                Coba Lagi
                            </button>
                        </div>
                    </div>
                )}

                {!loading && result && (
                    <>
                        <div className="resto-menu-result-count">
                            <LayoutGrid size={17} />

                            <span>
                                {result.total}
                                {' menu tersedia'}
                            </span>
                        </div>

                        {result.data.length > 0 ? (
                            <fieldset
                                className="checkout-lock-scope"
                                disabled={menuLocked}
                            >
                                <div className="resto-menu-grid">
                                    {result.data.map(menu => (
                                        <RestoMenuCard
                                            key={menu.id}

                                            menu={menu}

                                            selected={
                                                selectedMenuId === menu.id
                                            }

                                            quantity={
                                                cart.quantityFor(menu.id)
                                            }

                                            canIncrease={
                                                cart.canIncrease(menu.id)
                                            }

                                            onSelect={() =>
                                                selectMenu(menu.id)
                                            }

                                            onIncrease={() =>
                                                cart.increase(menu)
                                            }

                                            onDecrease={() =>
                                                cart.decrease(menu.id)
                                            }
                                        />
                                    ))}
                                </div>
                            </fieldset>
                        ) : (
                            <div className="order-empty">
                                <SearchX size={32} />

                                <strong>
                                    Menu tidak ditemukan
                                </strong>

                                <p>
                                    Ubah pencarian atau filter
                                    untuk melihat menu lainnya.
                                </p>

                                <button
                                    type="button"
                                    className="order-button secondary"
                                    onClick={resetFilters}
                                >
                                    Reset Filter
                                </button>
                            </div>
                        )}

                        {result.last_page > 1 && (
                            <div className="order-pagination">
                                <small>
                                    {result.from ?? 0}
                                    {'–'}
                                    {result.to ?? 0}
                                    {' dari '}
                                    {result.total}
                                    {' menu'}
                                </small>

                                <button
                                    type="button"
                                    className="order-icon-button"
                                    aria-label="Halaman sebelumnya"
                                    disabled={filters.page <= 1}
                                    onClick={() =>
                                        changePage(
                                            filters.page - 1,
                                        )
                                    }
                                >
                                    <ChevronLeft size={19} />
                                </button>

                                <span>
                                    {result.current_page}
                                    {' / '}
                                    {result.last_page}
                                </span>

                                <button
                                    type="button"
                                    className="order-icon-button"
                                    aria-label="Halaman berikutnya"
                                    disabled={
                                        filters.page
                                        >= result.last_page
                                    }
                                    onClick={() =>
                                        changePage(
                                            filters.page + 1,
                                        )
                                    }
                                >
                                    <ChevronRight size={19} />
                                </button>
                            </div>
                        )}
                    </>
                )}
            </section>

            {/* Order Cart */}

            <fieldset
                className="checkout-lock-scope"
                disabled={menuLocked}
            >
                <OrderCartPanel cart={cart} />
            </fieldset>

            {/* Captain Order Submission */}

            <div
                id="resto-order-checkout"
                className="resto-order-checkout-anchor"
            >
                <OrderCheckoutPanel
                    session={session}
                    cart={cart}
                    submission={submission}
                    onComplete={onBack}
                />
            </div>
        </div>
    );
}