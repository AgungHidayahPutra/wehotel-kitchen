import {
    useEffect,
    useState,
} from 'react';

import {
    ReceiptText,
    ChefHat,
    LoaderCircle,
    AlertCircle,
    RefreshCw,
    Utensils,
    CupSoda,
    X,
} from 'lucide-react';

import CheckoutDialog
    from '../Cart/CheckoutDialog';

import CaptainOrderPrintPanel
    from '@/Components/Printing/CaptainOrderPrintPanel';

import {
    fetchRestoCaptainOrderDetail,
} from '@/Services/restoOrderApi';

import type {
    CaptainOrderDetail,
} from '@/types/order-submit';

interface Props {
    orderId: number;
    sessionId: number;

    onClose: () => void;
}

export default function CaptainOrderDetailDialog({
    orderId,
    sessionId,
    onClose,
}: Props) {
    const [order, setOrder] =
        useState<CaptainOrderDetail | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState('');

    const [revision, setRevision] =
        useState(0);

    useEffect(() => {
        const controller =
            new AbortController();

        setLoading(true);
        setError('');
        setOrder(null);

        fetchRestoCaptainOrderDetail(
            orderId,
            sessionId,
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
        sessionId,
        revision,
    ]);

    return (
        <CheckoutDialog
            title="Detail Captain Order"
            subtitle={
                order?.co_number
                ?? 'Rincian pesanan yang tersimpan.'
            }
            onClose={onClose}
            footer={
                <button
                    type="button"
                    className="checkout-button checkout-button-main"
                    onClick={onClose}
                >
                    <X size={18} />

                    Tutup
                </button>
            }
        >
            {loading && (
                <div className="order-empty">
                    <LoaderCircle
                        size={32}
                        className="order-spinner"
                    />

                    <strong>
                        Memuat Captain Order
                    </strong>

                    <p>
                        Mengambil rincian dari database.
                    </p>
                </div>
            )}

            {error && !loading && (
                <div
                    className="checkout-notice checkout-notice-warning"
                    role="alert"
                >
                    <AlertCircle size={22} />

                    <div>
                        <strong>
                            Detail CO gagal dimuat
                        </strong>

                        <p>{error}</p>

                        <button
                            type="button"
                            className="checkout-button checkout-button-secondary"
                            onClick={() =>
                                setRevision(value => value + 1)
                            }
                        >
                            <RefreshCw size={16} />

                            Coba Lagi
                        </button>
                    </div>
                </div>
            )}

            {order && !loading && (
                <>
                    <div className="checkout-detail-grid">
                        <div>
                            <span>Nama tamu</span>

                            <strong>
                                {order.guest_name
                                    || 'Tamu tanpa nama'}
                            </strong>
                        </div>

                        <div>
                            <span>Lokasi saat CO dibuat</span>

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
                                {new Date(
                                    order.ordered_at,
                                ).toLocaleString('id-ID', {
                                    timeZone: 'Asia/Jakarta',
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    hour12: false,
                                })}
                                {' WIB'}
                            </strong>
                        </div>
                    </div>

                    <div className="checkout-section-title">
                        <h3>Rincian Pesanan</h3>

                        <small>
                            {order.items_count}
                            {' baris menu'}
                        </small>
                    </div>

                    <div className="checkout-order-lines">
                        {order.items.map(item => {
                            const Icon =
                                item.item_type === 'food'
                                    ? Utensils
                                    : CupSoda;

                            return (
                                <article
                                    key={item.id}
                                    className="checkout-order-line"
                                >
                                    <Icon
                                        size={22}
                                        className="session-detail-item-icon"
                                    />

                                    <div>
                                        <strong>
                                            {item.menu_name}
                                        </strong>

                                        <small>
                                            {item.menu_code}
                                            {' · '}
                                            {item.station_name}
                                        </small>

                                        {item.notes && (
                                            <p className="checkout-line-notes">
                                                {item.notes}
                                            </p>
                                        )}
                                    </div>

                                    <span>
                                        × {item.quantity}
                                    </span>
                                </article>
                            );
                        })}
                    </div>

                    {order.notes && (
                        <div className="checkout-general-notes">
                            <strong>
                                Catatan umum pesanan
                            </strong>

                            <p>
                                {order.notes}
                            </p>
                        </div>
                    )}

                    <div className="checkout-total-grid">
                        <div>
                            <ReceiptText size={22} />

                            <span>Total CO Resto</span>

                            <strong>
                                {order.total_quantity} qty
                            </strong>
                        </div>

                        <div>
                            <ChefHat size={22} />

                            <span>Total CO Kitchen</span>

                            <strong>
                                {order.kitchen_quantity} qty
                            </strong>
                        </div>
                    </div>

                    <CaptainOrderPrintPanel
                        key={order.id}
                        orderId={order.id}
                        destination="resto"
                    />

                    <small className="checkout-help">
                        Captain Order yang sudah diterbitkan
                        ditampilkan sebagai riwayat dan tidak
                        dapat diedit melalui halaman ini.
                    </small>
                </>
            )}
        </CheckoutDialog>
    );
}