import {
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';

import {
    ChefHat,
    Utensils,
    X,
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    CheckCircle2,
} from 'lucide-react';

import CaptainOrderPrintPanel
    from '@/Components/Printing/CaptainOrderPrintPanel';

import {
    fetchKitchenCaptainOrderDetail,
} from '@/Services/kitchenOrderApi';

import type {
    KitchenCaptainOrderDetail,
    KitchenFoodReleaseResponse,
} from '@/types/kitchen-orders';

import FoodReleasePanel from './FoodReleasePanel';

import FoodReleaseProgress, {
    FoodReleaseStatus,
} from './FoodReleaseProgress';

interface Props {
    orderId: number;
    onClose: () => void;
    onUpdated: () => void;
}

interface ReleaseNotice {
    kind: 'success' | 'warning';
    message: string;
}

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

export default function CaptainOrderDetailDialog({
    orderId,
    onClose,
    onUpdated,
}: Props) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const titleId = useId();

    const [order, setOrder] =
        useState<KitchenCaptainOrderDetail | null>(
            null,
        );

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState('');

    const [revision, setRevision] =
        useState(0);

    const [releasingItemId, setReleasingItemId] =
        useState<number | null>(null);

    const [notice, setNotice] =
        useState<ReleaseNotice | null>(null);

    const releasing = releasingItemId !== null;

    /*
    |--------------------------------------------------------------------------
    | Open Native Dialog
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

        return () => {
            if (dialog?.open) {
                dialog.close();
            }
        };

    }, []);

    /*
    |--------------------------------------------------------------------------
    | Fetch Captain Order
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller =
            new AbortController();

        setLoading(true);
        setError('');
        setOrder(null);

        fetchKitchenCaptainOrderDetail(
            orderId,
            controller.signal,
        )
            .then(response => {

                if (!controller.signal.aborted) {
                    setOrder(response.order);
                }
            })
            .catch((exception: unknown) => {

                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Detail CO gagal dimuat.',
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
        orderId,
        revision,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Food Release Updates
    |--------------------------------------------------------------------------
    */

    function handleClose(): void {

        if (!releasing) {
            onClose();
        }
    }

    function handleReleased(
        result: KitchenFoodReleaseResponse,
    ): void {

        const release = result.release;

        const prefix = result.replayed
            ? 'Konfirmasi sebelumnya ditemukan. Tidak ada pencatatan ganda.'
            : `${release.quantity} porsi berhasil dicatat sebagai pengeluaran Kitchen.`;

        setNotice({
            kind: 'success',

            message:
                prefix
                + ` Shift ${release.shift_name}, tanggal operasional ${release.operational_date}.`,
        });

        /*
         * Reload both detail and the parent card.
         * The POST has already succeeded.
         */

        setLoading(true);
        setOrder(null);
        setRevision(value => value + 1);
        onUpdated();
    }

    function handleConflict(message: string): void {

        setNotice({
            kind: 'warning',
            message,
        });

        setLoading(true);
        setOrder(null);
        setRevision(value => value + 1);
        onUpdated();
    }

    return (
        <dialog
            ref={dialogRef}
            className="kds-order-dialog"
            aria-labelledby={titleId}
            onCancel={event => {
                event.preventDefault();
                handleClose();
            }}
        >
            <header className="kds-dialog-header">
                <div>
                    <h2 id={titleId}>
                        Detail Captain Order
                    </h2>

                    <p>
                        {order?.co_number
                            ?? 'Rincian pesanan Kitchen'}
                    </p>
                </div>

                <button
                    type="button"
                    className="kds-icon-button"
                    aria-label="Tutup detail Captain Order"
                    disabled={releasing}
                    onClick={handleClose}
                >
                    <X size={22} />
                </button>
            </header>

            <div className="kds-dialog-body">

                {notice && (
                    <div
                        className={
                            'kds-release-notice '
                            + `kds-release-notice-${notice.kind}`
                        }
                        role={notice.kind === 'warning' ? 'alert' : 'status'}
                    >
                        {notice.kind === 'success'
                            ? <CheckCircle2 size={20} />
                            : <AlertCircle size={20} />}

                        <span>{notice.message}</span>
                    </div>
                )}

                {loading && (
                    <div className="kds-empty">
                        <LoaderCircle
                            size={32}
                            className="kds-spinner"
                        />

                        <strong>
                            Memuat Captain Order
                        </strong>
                    </div>
                )}

                {error && !loading && (
                    <div className="kds-error" role="alert">
                        <AlertCircle size={22} />

                        <strong>
                            Detail CO gagal dimuat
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
                            <RefreshCw size={16} />

                            Coba Lagi
                        </button>
                    </div>
                )}

                {order && !loading && (
                    <>
                        <div className="kds-detail-grid">
                            <div>
                                <span>Nama tamu</span>

                                <strong>
                                    {order.guest_name
                                        || 'Tamu tanpa nama'}
                                </strong>
                            </div>

                            <div>
                                <span>Lokasi pesanan</span>

                                <strong>
                                    {order.location_code}
                                    {' — '}
                                    {order.location_name}
                                </strong>
                            </div>

                            <div>
                                <span>Penulis CO</span>

                                <strong>
                                    {order.writer_name}
                                </strong>
                            </div>

                            <div>
                                <span>Waktu pencatatan</span>

                                <strong>
                                    {formatDateTime(
                                        order.ordered_at,
                                    )}
                                </strong>
                            </div>
                        </div>

                        <div className="kds-section-heading">
                            <h3>Rincian Makanan</h3>

                            <small>
                                {order.items_count}
                                {' baris menu'}
                            </small>
                        </div>

                        <div className="kds-detail-items">
                            {order.items.map(item => (
                                <article
                                    key={item.id}
                                    className="kds-detail-item kds-release-item"
                                >
                                    <div className="kds-release-item-header">
                                        <Utensils
                                            size={21}
                                            className="kds-food-icon"
                                        />

                                        <div className="kds-item-info">
                                            <strong>{item.menu_name}</strong>

                                            <small>{item.menu_code}</small>

                                            {item.notes && (
                                                <p className="kds-item-note">
                                                    {item.notes}
                                                </p>
                                            )}
                                        </div>

                                        <FoodReleaseStatus
                                            status={item.release_status}
                                        />
                                    </div>

                                    <FoodReleasePanel
                                        orderId={order.id}
                                        item={item}
                                        disabled={releasing}
                                        onBusyChange={busy =>
                                            setReleasingItemId(
                                                busy ? item.id : null,
                                            )
                                        }
                                        onReleased={handleReleased}
                                        onConflict={handleConflict}
                                    />
                                </article>
                            ))}
                        </div>

                        {order.notes && (
                            <div className="kds-order-notes">
                                <strong>
                                    Catatan umum pesanan
                                </strong>

                                <p>{order.notes}</p>
                            </div>
                        )}

                        <div className="kds-total">
                            <ChefHat size={25} />

                            <div>
                                <span>
                                    Total CO Kitchen
                                </span>

                                <strong>
                                    {order.total_quantity} qty
                                </strong>
                            </div>
                        </div>

                        <div className="kds-release-summary">
                            <div className="kds-release-summary-heading">
                                <strong>Progres pengeluaran CO</strong>

                                <FoodReleaseStatus
                                    status={order.release_status}
                                />
                            </div>

                            <FoodReleaseProgress
                                total={order.total_quantity}
                                released={order.released_quantity}
                                remaining={order.remaining_quantity}
                                status={order.release_status}
                            />
                        </div>

                        <CaptainOrderPrintPanel
                            key={order.id}
                            orderId={order.id}
                            destination="kitchen"
                        />
                    </>
                )}
            </div>

            <footer className="kds-dialog-footer">
                <button
                    type="button"
                    className="kds-button kds-button-primary"
                    disabled={releasing}
                    onClick={handleClose}
                >
                    <X size={18} />

                    Tutup
                </button>
            </footer>
        </dialog>
    );
}