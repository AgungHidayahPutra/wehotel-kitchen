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
} from 'lucide-react';

import CaptainOrderPrintPanel
    from '@/Components/Printing/CaptainOrderPrintPanel';

import {
    fetchKitchenCaptainOrderDetail,
} from '@/Services/kitchenOrderApi';

import type {
    KitchenCaptainOrderDetail,
    KitchenItemStatus,
} from '@/types/kitchen-orders';

interface Props {
    orderId: number;
    onClose: () => void;
}

const statusLabels: Record<KitchenItemStatus, string> = {
    new: 'Pesanan Baru',
    preparing: 'Sedang Dimasak',
    ready: 'Siap Disajikan',
    released: 'Sudah Keluar',
    cancelled: 'Dibatalkan',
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

export default function CaptainOrderDetailDialog({
    orderId,
    onClose,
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

    return (
        <dialog
            ref={dialogRef}
            className="kds-order-dialog"
            aria-labelledby={titleId}
            onCancel={event => {
                event.preventDefault();
                onClose();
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
                    onClick={onClose}
                >
                    <X size={22} />
                </button>
            </header>

            <div className="kds-dialog-body">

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
                                    className="kds-detail-item"
                                >
                                    <Utensils
                                        size={21}
                                        className="kds-food-icon"
                                    />

                                    <div className="kds-item-info">
                                        <strong>
                                            {item.menu_name}
                                        </strong>

                                        <small>
                                            {item.menu_code}
                                        </small>

                                        <span
                                            className={
                                                'kds-status '
                                                + `kds-status-${item.status}`
                                            }
                                        >
                                            {statusLabels[
                                                item.status
                                            ] ?? item.status}
                                        </span>

                                        {item.notes && (
                                            <p className="kds-item-note">
                                                {item.notes}
                                            </p>
                                        )}
                                    </div>

                                    <strong className="kds-item-qty">
                                        × {item.quantity}
                                    </strong>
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
                    onClick={onClose}
                >
                    <X size={18} />

                    Tutup
                </button>
            </footer>
        </dialog>
    );
}