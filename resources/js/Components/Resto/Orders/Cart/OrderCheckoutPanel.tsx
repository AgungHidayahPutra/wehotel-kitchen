import {
    useState,
} from 'react';

import {
    Send,
    ReceiptText,
    ChefHat,
    CircleCheck,
    AlertTriangle,
    RefreshCw,
    LoaderCircle,
    ArrowLeft,
    Info,
    Lock,
} from 'lucide-react';

import CheckoutDialog from './CheckoutDialog';

import {
    useAuthenticatedUser,
} from '@/Hooks/useAuth';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    OrderCart,
} from '@/Hooks/useOrderCart';

import type {
    OrderSubmission,
} from '@/Hooks/useOrderSubmit';

interface Props {
    session: OrderSession;

    cart: OrderCart;

    submission: OrderSubmission;

    onComplete: () => void;
}

export default function OrderCheckoutPanel({
    session,
    cart,
    submission,
    onComplete,
}: Props) {
    const user =
        useAuthenticatedUser();

    const [confirmOpen, setConfirmOpen] =
        useState(false);

    const order =
        submission.success?.order;

    const sessionRefreshRequired =
        submission.requiresSessionRefresh;

    const sendDisabled =
        cart.lineCount === 0
        || submission.locked
        || sessionRefreshRequired;

    function confirmSubmission() {
        if (sendDisabled) {
            setConfirmOpen(false);

            return;
        }

        setConfirmOpen(false);

        void submission.submit();
    }

    return (
        <section
            className="order-panel checkout-panel"
            aria-busy={submission.submitting}
        >
            <div className="checkout-panel-heading">
                <div className="checkout-panel-icon">
                    <ReceiptText size={26} />
                </div>

                <div>
                    <span className="order-eyebrow">
                        LANGKAH 5
                    </span>

                    <h2>
                        Pengiriman Captain Order
                    </h2>

                    <p>
                        Simpan pesanan dan terbitkan nomor CO.
                    </p>
                </div>
            </div>

            {/* Submission Error / Session Refresh Protection */}

            {(
                submission.error
                || (
                    sessionRefreshRequired
                    && !submission.pending
                    && !order
                )
            ) && (
                    <div
                        className="checkout-notice checkout-notice-warning"

                        role="alert"
                    >
                        <AlertTriangle size={22} />

                        <div>
                            <strong>
                                {submission.pending
                                    ? 'Pengiriman perlu diperiksa'
                                    : sessionRefreshRequired
                                        ? 'Data sesi perlu diperbarui'
                                        : 'Pesanan belum dapat dilanjutkan'}
                            </strong>

                            {submission.error && (
                                <p>
                                    {submission.error}
                                </p>
                            )}

                            {sessionRefreshRequired
                                && !submission.pending
                                && !order
                                && (
                                    <>
                                        {!submission.error && (
                                            <p>
                                                Informasi sesi sudah tidak
                                                dapat digunakan untuk
                                                pengiriman baru.
                                            </p>
                                        )}

                                        <p>
                                            Pengiriman dikunci sementara.
                                            Kembali ke detail sesi untuk
                                            mendapatkan informasi terbaru.
                                            Draft pesanan tetap disimpan.
                                        </p>
                                    </>
                                )}
                        </div>
                    </div>
                )}

            {/* Pending Submission */}

            {submission.pending ? (
                <div className="checkout-pending">

                    <div>
                        <strong>
                            {submission.submitting
                                ? 'Sedang memproses pesanan...'
                                : 'Pengiriman belum terkonfirmasi'}
                        </strong>

                        <p>
                            {submission.pendingQuantity}
                            {' qty dari '}
                            {submission.pending.payload.items.length}
                            {' baris pesanan.'}
                        </p>

                        <small>
                            Sistem mempertahankan request yang sama.
                            Keranjang sementara dikunci.
                        </small>
                    </div>

                    <button
                        type="button"
                        className="checkout-button checkout-button-main"
                        disabled={submission.submitting}
                        onClick={() =>
                            void submission.submit()
                        }
                    >
                        {submission.submitting ? (
                            <>
                                <LoaderCircle
                                    size={19}
                                    className="order-spinner"
                                />

                                Memproses...
                            </>
                        ) : (
                            <>
                                <RefreshCw size={18} />

                                Coba Lagi
                            </>
                        )}
                    </button>
                </div>
            ) : (
                <>
                    {!order && !sessionRefreshRequired && (
                        <div className="checkout-notice">
                            <Info size={20} />

                            <div>
                                <strong>
                                    Nomor CO dibuat otomatis
                                </strong>

                                <p>
                                    Seluruh makanan, minuman,
                                    qty, dan catatan akan
                                    disimpan dalam satu CO.
                                </p>
                            </div>
                        </div>
                    )}

                    <button
                        type="button"

                        className="checkout-button checkout-button-main checkout-send-button"

                        disabled={sendDisabled}

                        onClick={() => {
                            if (!sendDisabled) {
                                setConfirmOpen(true);
                            }
                        }}
                    >
                        {submission.submitting ? (
                            <LoaderCircle
                                size={20}
                                className="order-spinner"
                            />
                        ) : sessionRefreshRequired ? (
                            <Lock size={20} />
                        ) : (
                            <Send size={20} />
                        )}

                        {submission.submitting
                            ? 'Memproses...'
                            : sessionRefreshRequired
                                ? 'Pengiriman Dikunci'
                                : `Kirim Pesanan · ${cart.totalQuantity} qty`}
                    </button>

                    {sessionRefreshRequired && !order && (
                        <button
                            type="button"

                            className="checkout-button checkout-button-secondary checkout-send-button"

                            disabled={submission.submitting}

                            onClick={onComplete}
                        >
                            <RefreshCw size={19} />

                            Kembali &amp; Perbarui Sesi
                        </button>
                    )}

                    {!order && !sessionRefreshRequired && (
                        <small className="checkout-help">
                            Pastikan lokasi, menu, jumlah,
                            dan catatan sudah sesuai.
                            Pencetakan otomatis belum diaktifkan.
                        </small>
                    )}
                </>
            )}

            {/* Confirmation Dialog */}

            {confirmOpen && !sendDisabled && (
                <CheckoutDialog
                    title="Konfirmasi Captain Order"

                    subtitle="Periksa pesanan sebelum dikirim."

                    onClose={() =>
                        setConfirmOpen(false)
                    }

                    footer={
                        <>
                            <button
                                type="button"
                                className="checkout-button checkout-button-secondary"
                                autoFocus
                                onClick={() =>
                                    setConfirmOpen(false)
                                }
                            >
                                Periksa Kembali
                            </button>

                            <button
                                type="button"
                                className="checkout-button checkout-button-main"
                                disabled={sendDisabled}
                                onClick={confirmSubmission}
                            >
                                <Send size={18} />

                                Kirim Pesanan
                            </button>
                        </>
                    }
                >
                    <div className="checkout-detail-grid">
                        <div>
                            <span>Nama tamu</span>

                            <strong>
                                {session.guest_name
                                    || 'Tamu tanpa nama'}
                            </strong>
                        </div>

                        <div>
                            <span>Lokasi</span>

                            <strong>
                                {session.location.code}
                                {' — '}
                                {session.location.name}
                            </strong>
                        </div>

                        <div>
                            <span>Akun Resto</span>

                            <strong>
                                {user.name}
                            </strong>
                        </div>

                        <div>
                            <span>Nomor CO</span>

                            <strong>
                                Dibuat otomatis
                            </strong>
                        </div>
                    </div>

                    <div className="checkout-section-title">
                        <h3>Rincian Pesanan</h3>

                        <small>
                            {cart.lineCount}
                            {' baris menu'}
                        </small>
                    </div>

                    <div className="checkout-order-lines">
                        {cart.draft.lines.map(line => (
                            <article
                                key={line.id}
                                className="checkout-order-line"
                            >
                                <div>
                                    <strong>
                                        {line.menu.name}
                                    </strong>

                                    <small>
                                        {line.menu.station_name}
                                    </small>

                                    {line.notes.trim() !== '' && (
                                        <p className="checkout-line-notes">
                                            {line.notes}
                                        </p>
                                    )}
                                </div>

                                <span>
                                    × {line.quantity}
                                </span>
                            </article>
                        ))}
                    </div>

                    {cart.draft.notes.trim() !== '' && (
                        <div className="checkout-general-notes">
                            <strong>
                                Catatan umum
                            </strong>

                            <p>
                                {cart.draft.notes}
                            </p>
                        </div>
                    )}

                    <div className="checkout-total-grid">
                        <div>
                            <ReceiptText size={22} />

                            <span>Total CO Resto</span>

                            <strong>
                                {cart.totalQuantity} qty
                            </strong>
                        </div>

                        <div>
                            <ChefHat size={22} />

                            <span>Total CO Kitchen</span>

                            <strong>
                                {cart.kitchenQuantity} qty
                            </strong>
                        </div>
                    </div>

                    <div className="checkout-notice">
                        <Info size={20} />

                        <p>
                            Setelah CO diterbitkan, pesanan
                            akan tersimpan dalam sesi ini.
                            Pesanan tambahan akan menggunakan
                            nomor CO baru.
                        </p>
                    </div>
                </CheckoutDialog>
            )}

            {/* Success Dialog */}

            {order && (
                <CheckoutDialog
                    title="Captain Order Berhasil Dibuat"

                    subtitle="Pesanan sudah tersimpan di database."

                    onClose={onComplete}

                    footer={
                        <button
                            type="button"
                            className="checkout-button checkout-button-main"
                            onClick={onComplete}
                        >
                            <ArrowLeft size={18} />

                            Kembali ke Detail Sesi
                        </button>
                    }
                >
                    <div className="checkout-success-heading">
                        <div className="checkout-success-icon">
                            <CircleCheck size={40} />
                        </div>

                        <span>
                            Nomor Captain Order
                        </span>

                        <h3>
                            {order.co_number}
                        </h3>

                        <p>
                            {submission.success?.replayed
                                ? 'Pengiriman sebelumnya berhasil dipulihkan. Tidak ada CO baru yang dibuat.'
                                : 'Seluruh pesanan berhasil dicatat.'}
                        </p>
                    </div>

                    <div className="checkout-detail-grid">
                        <div>
                            <span>Nama tamu</span>

                            <strong>
                                {order.guest_name
                                    || 'Tamu tanpa nama'}
                            </strong>
                        </div>

                        <div>
                            <span>Lokasi CO</span>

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

                    <div className="checkout-notice checkout-notice-success">
                        <CircleCheck size={21} />

                        <div>
                            <strong>
                                Keranjang berhasil diselesaikan
                            </strong>

                            <p>
                                Draft sudah dibersihkan.
                                Kembali ke detail sesi untuk
                                melihat Captain Order terbaru
                                atau membuat pesanan tambahan.
                            </p>
                        </div>
                    </div>

                    <small className="checkout-help">
                        CO sudah tersimpan. Integrasi printer
                        dan Kitchen Display dilakukan pada
                        tahap berikutnya.
                    </small>
                </CheckoutDialog>
            )}
        </section>
    );
}