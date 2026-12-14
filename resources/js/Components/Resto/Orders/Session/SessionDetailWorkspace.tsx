import {
    useEffect,
    useState,
} from 'react';

import {
    ArrowLeft,
    Plus,
    MapPin,
    UserRound,
    ReceiptText,
    ChefHat,
    RefreshCw,
    LoaderCircle,
    AlertCircle,
    Eye,
    ChevronLeft,
    ChevronRight,
    ArrowLeftRight,
    CircleCheck,
    Pencil,
    CircleX,
    Lock,
} from 'lucide-react';

import EditGuestDialog
    from './EditGuestDialog';

import {
    useGuestIdentity,
} from '@/Hooks/useGuestIdentity';

import {
    useSessionDetail,
} from '@/Hooks/useSessionDetail';

import RestoMenuWorkspace
    from '../Menu/RestoMenuWorkspace';

import CaptainOrderDetailDialog
    from './CaptainOrderDetailDialog';

import TransferLocationDialog
    from './TransferLocationDialog';

import SessionLocationHistory
    from './SessionLocationHistory';

import SessionOrderSummary
    from './SessionOrderSummary';

import {
    useSessionTransfer,
} from '@/Hooks/useSessionTransfer';

import type {
    OrderSession,
} from '@/types/orders';

import CancelSessionDialog
    from './CancelSessionDialog';

import {
    useSessionCancellation,
} from '@/Hooks/useSessionCancellation';

import {
    readPendingOrder,
} from '@/Hooks/useOrderSubmit';

import CloseSessionDialog
    from './CloseSessionDialog';

import {
    useSessionClosure,
} from '@/Hooks/useSessionClosure';

interface Props {
    session: OrderSession;

    username: string;

    onBack: () => void;
}

function formatOrderTime(
    value?: string,
): string {
    if (!value) {
        return 'Waktu tidak tersedia';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Waktu tidak tersedia';
    }

    return date.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }) + ' WIB';
}

export default function SessionDetailWorkspace({
    session,
    username,
    onBack,
}: Props) {
    const detail =
        useSessionDetail(session.id);

    const transfer =
        useSessionTransfer(
            username,
            session.id,
        );

    const [transferOpen, setTransferOpen] =
        useState(false);

    const identity =
        useGuestIdentity(
            username,
            session.id,
        );

    const [editGuestOpen, setEditGuestOpen] =
        useState(false);

    const identityLocked =
        identity.busy
        || Boolean(identity.pending)
        || Boolean(identity.storageError);

    const cancellation =
        useSessionCancellation(
            username,
            session.id,
        );

    const [cancelOpen, setCancelOpen] =
        useState(false);

    const cancelLocked =
        cancellation.busy
        || Boolean(cancellation.pending)
        || Boolean(cancellation.storageError);

    /*
    |--------------------------------------------------------------------------
    | Session Closure State
    |--------------------------------------------------------------------------
    */

    const closure =
        useSessionClosure(
            username,
            session.id,
        );

    const [closeOpen, setCloseOpen] =
        useState(false);

    const [
        closeDialogRevision,
        setCloseDialogRevision,
    ] = useState(0);

    const closeLocked =
        closure.locked
        || closeOpen;

    const showCloseDialog =
        closeOpen
        || closure.pending !== null;

    /*
|--------------------------------------------------------------------------
| Pending Captain Order Protection
|--------------------------------------------------------------------------
*/

    const [pendingOrder, setPendingOrder] =
        useState(() =>
            readPendingOrder(
                username,
                session.id,
            ),
        );

    const pendingOrderLocked =
        pendingOrder.blocked
        || pendingOrder.pending !== null;

    const pendingOrderQuantity =
        pendingOrder.pending?.payload.items.reduce(
            (total, item) =>
                total + item.quantity,
            0,
        ) ?? 0;

    const [menuSession, setMenuSession] =
        useState<OrderSession | null>(null);

    const [selectedOrderId, setSelectedOrderId] =
        useState<number | null>(null);

    const currentSession =
        detail.data?.session;

    const orders =
        detail.data?.orders;

    /*
|--------------------------------------------------------------------------
| Close Session Eligibility
|--------------------------------------------------------------------------
*/

    const closureReady = Boolean(
        currentSession
        && currentSession.status === 'open'
        && currentSession.latest_event_id
        && currentSession.orders_count > 0
        && !detail.loading
        && !detail.error
        && !transferOpen
        && !transfer.busy
        && !transfer.pending
        && !transfer.storageError
        && !editGuestOpen
        && !identityLocked
        && !cancelOpen
        && !cancelLocked
        && !pendingOrderLocked
    );

    useEffect(() => {
        if (!menuSession) {
            window.scrollTo({
                top: 0,
                behavior: 'auto',
            });
        }
    }, [menuSession]);

    /*
|--------------------------------------------------------------------------
| Clear Previous Activity Notifications
|--------------------------------------------------------------------------
*/

    function clearActivityMessages() {
        if (
            !transfer.busy
            && !transfer.pending
            && !transfer.storageError
            && !transferOpen
        ) {
            transfer.resetMessage();
        }

        if (
            !identity.busy
            && !identity.pending
            && !identity.storageError
            && !editGuestOpen
        ) {
            identity.resetMessage();
        }

        if (
            !cancellation.busy
            && !cancellation.pending
            && !cancellation.storageError
            && !cancelOpen
        ) {
            cancellation.resetMessage();
        }
    }

    function inspectPendingOrder() {
        const latest = readPendingOrder(
            username,
            session.id,
        );

        setPendingOrder(latest);

        return latest;
    }

    function hasUnresolvedOrder(): boolean {
        const latest = inspectPendingOrder();

        return (
            latest.blocked
            || latest.pending !== null
        );
    }

    function refreshSession() {
        clearActivityMessages();

        inspectPendingOrder();

        detail.refresh(true);
    }

    /*
    |--------------------------------------------------------------------------
    | Menu Workspace Navigation
    |--------------------------------------------------------------------------
    */

    function openMenu() {
        if (
            !currentSession
            || detail.loading
            || detail.error
            || transferOpen
            || transfer.busy
            || transfer.pending
            || transfer.storageError
            || identityLocked
            || editGuestOpen
            || cancelLocked
            || cancelOpen
            || closeLocked
        ) {
            return;
        }

        const latest =
            inspectPendingOrder();

        /*
         * Storage tidak dapat dibaca.
         * Jangan membuat pengiriman baru.
         */

        if (latest.blocked) {
            return;
        }

        /*
         * Sesi tidak aktif hanya boleh dibuka
         * untuk memulihkan pengiriman sebelumnya.
         */

        if (
            currentSession.status !== 'open'
            && !latest.pending
        ) {
            return;
        }

        clearActivityMessages();

        setMenuSession(currentSession);
    }

    function returnToDetail() {

        setMenuSession(null);

        inspectPendingOrder();

        detail.refresh(true);
    }

    function openTransfer() {
        if (
            !currentSession
            || currentSession.status !== 'open'
            || !currentSession.latest_event_id
            || detail.loading
            || detail.error
            || transferOpen
            || transfer.busy
            || transfer.pending
            || transfer.storageError
            || identityLocked
            || editGuestOpen
            || cancelLocked
            || cancelOpen
            || closeLocked
        ) {
            return;
        }

        if (hasUnresolvedOrder()) {
            return;
        }

        clearActivityMessages();

        setTransferOpen(true);
    }

    function closeTransfer() {
        if (transfer.busy) return;

        setTransferOpen(false);
    }

    function finishTransfer() {
        setTransferOpen(false);

        detail.refresh(true);
    }

    function openEditGuest() {
        if (
            !currentSession
            || currentSession.status !== 'open'
            || detail.loading
            || detail.error
            || !currentSession.latest_event_id
            || transferOpen
            || transfer.busy
            || transfer.pending
            || transfer.storageError
            || editGuestOpen
            || identityLocked
            || cancelLocked
            || cancelOpen
            || closeLocked
        ) {
            return;
        }

        if (hasUnresolvedOrder()) {
            return;
        }

        clearActivityMessages();

        setEditGuestOpen(true);
    }

    function closeEditGuest() {
        if (
            identity.busy
            || identity.pending
        ) {
            return;
        }

        setEditGuestOpen(false);
    }

    function finishEditGuest() {
        setEditGuestOpen(false);

        detail.refresh(true);
    }

    /*
|--------------------------------------------------------------------------
| Cancel Empty Session
|--------------------------------------------------------------------------
*/

    function openCancelSession() {
        if (
            !currentSession
            || currentSession.status !== 'open'
            || currentSession.orders_count !== 0
            || !currentSession.latest_event_id
            || detail.loading
            || detail.error
            || transferOpen
            || transfer.busy
            || transfer.pending
            || transfer.storageError
            || editGuestOpen
            || identityLocked
            || cancelLocked
            || cancelOpen
            || closeLocked
        ) {
            return;
        }

        if (hasUnresolvedOrder()) {
            return;
        }

        clearActivityMessages();

        setCancelOpen(true);
    }

    function closeCancelSession() {
        if (
            cancellation.busy
            || cancellation.pending
        ) {
            return;
        }

        setCancelOpen(false);
    }

    function finishCancelSession() {
        setCancelOpen(false);

        detail.refresh(true);
    }

    /*
|--------------------------------------------------------------------------
| Close Order Session
|--------------------------------------------------------------------------
*/

    function openCloseSession(): void {

        if (
            !closureReady
            || closeLocked
        ) {
            return;
        }

        /*
         * Recheck unresolved Captain Order
         * before opening the confirmation.
         */

        if (hasUnresolvedOrder()) {
            return;
        }

        clearActivityMessages();

        closure.resetMessage();

        setCloseOpen(true);
    }

    /*
|--------------------------------------------------------------------------
| Reopen Pending Closure Dialog
|--------------------------------------------------------------------------
*/

    function resumeCloseSession(): void {

        if (
            !closure.pending
            || closure.busy
        ) {
            return;
        }

        setCloseOpen(true);

        setCloseDialogRevision(
            value => value + 1,
        );
    }

    function closeSessionDialog(): void {

        if (
            closure.busy
            || closure.pending
        ) {
            return;
        }

        setCloseOpen(false);
    }

    function refreshClosureSession(): void {

        if (
            closure.busy
            || closure.pending
            || closure.storageError
        ) {
            return;
        }

        setCloseOpen(false);

        clearActivityMessages();

        inspectPendingOrder();

        /*
         * Require a fresh session response
         * before another closing attempt.
         */

        closure.acknowledgeSessionRefresh();

        detail.refresh(true);
    }

    function finishCloseSession(): void {

        setCloseOpen(false);

        /*
         * Refresh the session status and history.
         * Other operations remain locked because
         * closure.success has been recorded.
         */

        detail.refresh(true);
    }

    /*
    |--------------------------------------------------------------------------
    | Render Menu Workspace
    |--------------------------------------------------------------------------
    */

    if (menuSession) {
        return (
            <RestoMenuWorkspace
                key={`${username}:${menuSession.id}`}
                session={menuSession}
                username={username}
                onBack={returnToDetail}
            />
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Render Session Detail
    |--------------------------------------------------------------------------
    */

    return (
        <div className="resto-menu-workspace session-detail-workspace">

            <div className="session-detail-heading">
                <button
                    type="button"
                    className="order-button secondary"

                    disabled={
                        transfer.busy
                        || Boolean(transfer.pending)
                        || identity.busy
                        || Boolean(identity.pending)
                        || cancellation.busy
                        || Boolean(cancellation.pending)
                        || cancelOpen
                        || closure.busy
                        || Boolean(closure.pending)
                        || closeOpen
                    }

                    onClick={onBack}
                >
                    <ArrowLeft size={18} />

                    Kembali ke Lokasi
                </button>

                <div className="mobile-page-heading">
                    <div className="eyebrow">
                        RESTAURANT OPERATIONS
                    </div>

                    <h1>
                        Detail Sesi Pesanan
                    </h1>

                    <p>
                        Kelola seluruh Captain Order
                        dalam satu sesi tamu.
                    </p>
                </div>
            </div>

            {/* Session Closure Notifications */}

            {closure.pending && (

                <div
                    className="order-notice warning"
                    role="alert"
                >

                    <AlertCircle size={23} />

                    <div className="order-notice-content">

                        <strong>
                            Penutupan sesi belum terkonfirmasi
                        </strong>

                        <p>
                            Selesaikan request penutupan
                            sebelumnya sebelum melanjutkan
                            aktivitas sesi.
                        </p>

                        <button
                            type="button"

                            className="order-button primary"

                            disabled={closure.busy}

                            onClick={resumeCloseSession}
                        >

                            <RefreshCw size={18} />

                            Lanjutkan Penutupan Sesi

                        </button>

                    </div>

                </div>

            )}

            {closure.success && (

                <div
                    className="order-notice success"
                    role="status"
                >

                    <CircleCheck size={23} />

                    <div className="order-notice-content">

                        <strong>
                            Sesi berhasil ditutup
                        </strong>

                        <p>

                            {closure.success.session.session_number}
                            {' — '}
                            {closure.success.session.guest_name
                                || 'Tamu tanpa nama'}

                        </p>

                        <p>

                            Seluruh Captain Order tetap
                            tersimpan pada halaman Riwayat.

                        </p>

                        <button
                            type="button"

                            className="order-button secondary"

                            onClick={onBack}
                        >

                            <ArrowLeft size={17} />

                            Kembali ke Lokasi

                        </button>

                    </div>

                </div>

            )}

            {!showCloseDialog
                && (closure.error || closure.storageError)
                && (

                    <div
                        className="order-notice error"
                        role="alert"
                    >

                        <AlertCircle size={21} />

                        <div className="order-notice-content">

                            {closure.error && (
                                <p>{closure.error}</p>
                            )}

                            {closure.storageError && (
                                <p>{closure.storageError}</p>
                            )}

                            {closure.requiresSessionRefresh
                                && !closure.storageError
                                && (

                                    <button
                                        type="button"

                                        className="order-button secondary"

                                        onClick={refreshClosureSession}
                                    >

                                        <RefreshCw size={17} />

                                        Perbarui Data Sesi

                                    </button>

                                )}

                        </div>

                    </div>

                )}

            {/* Transfer Notifications */}

            {transfer.message && (
                <div
                    className="order-notice success"
                    role="status"
                >
                    <CircleCheck size={21} />

                    {transfer.message}
                </div>
            )}

            {(transfer.storageError
                || (
                    transfer.error
                    && !transfer.pending
                    && !transferOpen
                )) && (
                    <div
                        className="order-notice error"
                        role="alert"
                    >
                        <AlertCircle size={21} />

                        {transfer.storageError
                            || transfer.error}
                    </div>
                )}

            {transfer.pending && !transferOpen && (
                <div className="order-notice warning">
                    <AlertCircle size={21} />

                    <div className="order-notice-content">
                        <strong>
                            Perpindahan belum terkonfirmasi
                        </strong>

                        <p>
                            Lokasi asal:
                            {' '}
                            {transfer.pending.from_code}

                            {' → '}

                            {transfer.pending.to_code}.
                        </p>

                        <p>
                            Selesaikan request perpindahan
                            sebelum membuat pesanan baru.
                        </p>

                        <button
                            type="button"
                            className="order-button secondary"
                            disabled={
                                transfer.busy
                                || identityLocked
                                || editGuestOpen
                                || cancelLocked
                                || cancelOpen
                                || closeLocked
                            }
                            onClick={() =>
                                setTransferOpen(true)
                            }
                        >
                            <RefreshCw size={17} />

                            Lanjutkan Perpindahan
                        </button>
                    </div>
                </div>
            )}

            {/* Guest Identity Notifications */}

            {identity.message && (
                <div
                    className="order-notice success"
                    role="status"
                >
                    <CircleCheck size={21} />

                    {identity.message}
                </div>
            )}

            {(
                identity.storageError
                || (
                    identity.error
                    && !identity.pending
                    && !editGuestOpen
                )
            ) && (
                    <div
                        className="order-notice error"
                        role="alert"
                    >
                        <AlertCircle size={21} />

                        {identity.storageError
                            || identity.error}
                    </div>
                )}

            {/* Pending Captain Order Notifications */}

            {pendingOrder.pending && (
                <div
                    className="order-notice warning session-pending-order-notice"

                    role="alert"
                >
                    <AlertCircle size={23} />

                    <div className="order-notice-content">
                        <strong>
                            Pengiriman CO belum terkonfirmasi
                        </strong>

                        <p>
                            Terdapat pengiriman sebelumnya
                            dengan total{' '}
                            {pendingOrderQuantity}
                            {' qty pesanan dan '}
                            {pendingOrder.pending.payload.items.length}
                            {' baris menu.'}
                        </p>

                        <p>
                            Selesaikan pengiriman CO sebelum
                            memindahkan lokasi, mengubah
                            identitas, membatalkan atau
                            menutup sesi.
                        </p>
                        <button
                            type="button"

                            className="order-button primary"

                            disabled={
                                !currentSession
                                || detail.loading
                                || Boolean(detail.error)
                                || transferOpen
                                || transfer.busy
                                || Boolean(transfer.pending)
                                || Boolean(transfer.storageError)
                                || identityLocked
                                || editGuestOpen
                                || cancelLocked
                                || cancelOpen
                                || closeLocked
                            }

                            onClick={openMenu}
                        >
                            <RefreshCw size={18} />

                            Lanjutkan Pengiriman CO
                        </button>
                    </div>
                </div>
            )}

            {pendingOrder.blocked && (
                <div
                    className="order-notice error"

                    role="alert"
                >
                    <AlertCircle size={23} />

                    <div className="order-notice-content">
                        <strong>
                            Data pengiriman sementara
                            tidak dapat dibaca
                        </strong>

                        <p>
                            {pendingOrder.warning}
                        </p>

                        <p>
                            Perubahan sesi dan pembuatan
                            pesanan baru dikunci untuk
                            mencegah konflik data.
                        </p>

                        <button
                            type="button"

                            className="order-button secondary"

                            disabled={detail.loading}

                            onClick={refreshSession}
                        >
                            <RefreshCw size={17} />

                            Periksa Kembali
                        </button>
                    </div>
                </div>
            )}

            {/* Session Cancellation Notifications */}

            {cancellation.message && (
                <div
                    className="order-notice success"

                    role="status"
                >
                    <CircleCheck size={21} />

                    {cancellation.message}
                </div>
            )}

            {(
                cancellation.storageError
                || (
                    cancellation.error
                    && !cancellation.pending
                    && !cancelOpen
                )
            ) && (
                    <div
                        className="order-notice error"

                        role="alert"
                    >
                        <AlertCircle size={21} />

                        {cancellation.storageError
                            || cancellation.error}
                    </div>
                )}

            {detail.loading && (
                <section
                    className="order-panel"
                    aria-busy="true"
                >
                    <div className="order-empty">
                        <LoaderCircle
                            size={32}
                            className="order-spinner"
                        />

                        <strong>
                            Memuat detail sesi
                        </strong>

                        <p>
                            Mengambil data pesanan terbaru.
                        </p>
                    </div>
                </section>
            )}

            {detail.error && !detail.loading && (
                <div
                    className="order-notice error"
                    role="alert"
                >
                    <AlertCircle size={21} />

                    <div className="order-notice-content">
                        <strong>
                            Detail sesi gagal dimuat
                        </strong>

                        <p>
                            {detail.error}
                        </p>

                        <button
                            type="button"
                            className="order-button secondary"
                            onClick={() =>
                                detail.refresh(true)
                            }
                        >
                            <RefreshCw size={17} />

                            Coba Lagi
                        </button>
                    </div>
                </div>
            )}

            {currentSession
                && orders
                && !detail.loading
                && !detail.error
                && (
                    <>
                        {/* Guest Session Summary */}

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
                                        {currentSession.guest_name
                                            || 'Tamu tanpa nama'}
                                    </h3>

                                    <div className="resto-menu-session-location">
                                        <MapPin size={16} />

                                        {currentSession.location.code}
                                        {' — '}
                                        {currentSession.location.name}
                                    </div>

                                    <div className="session-detail-identity">
                                        <small>
                                            {currentSession.session_number}
                                        </small>

                                        <span
                                            className={`session-detail-status ${currentSession.status === 'open'
                                                ? 'session-status-open'
                                                : 'session-status-closed'
                                                }`}
                                        >
                                            {currentSession.status === 'open'
                                                ? 'Terbuka'
                                                : 'Tidak Aktif'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="resto-menu-session-stats">
                                <div>
                                    <span>
                                        Captain Order
                                    </span>

                                    <strong>
                                        {currentSession.orders_count}
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Total Qty Pesanan
                                    </span>

                                    <strong>
                                        {currentSession.ordered_quantity}
                                    </strong>
                                </div>
                            </div>
                        </section>

                        {/* Session Actions */}

                        <section className="session-detail-actions">

                            {/* Create Additional Order */}

                            <button
                                type="button"
                                className="session-action-button session-action-main"

                                disabled={
                                    (
                                        currentSession.status !== 'open'
                                        && !pendingOrder.pending
                                    )
                                    || pendingOrder.blocked
                                    || transfer.busy
                                    || Boolean(transfer.pending)
                                    || Boolean(transfer.storageError)
                                    || identityLocked
                                    || cancelLocked
                                    || cancelOpen
                                    || transferOpen
                                    || editGuestOpen
                                    || closeLocked
                                }

                                onClick={openMenu}
                            >
                                <span className="session-action-icon">
                                    <Plus size={24} />
                                </span>

                                <span className="session-action-copy">
                                    <strong>
                                        {pendingOrder.pending
                                            ? 'Lanjutkan Pesanan'
                                            : currentSession.orders_count > 0
                                                ? 'Tambah Pesanan'
                                                : 'Buat Pesanan'}
                                    </strong>

                                    <small>
                                        {pendingOrder.pending
                                            ? 'Selesaikan pengiriman CO sebelumnya'
                                            : 'Pilih makanan dan minuman'}
                                    </small>
                                </span>
                            </button>

                            {/* Transfer Location */}

                            <button
                                type="button"
                                className="session-action-button session-action-transfer"

                                disabled={
                                    currentSession.status !== 'open'
                                    || !currentSession.latest_event_id
                                    || transfer.busy
                                    || Boolean(transfer.pending)
                                    || Boolean(transfer.storageError)
                                    || identityLocked
                                    || cancelLocked
                                    || cancelOpen
                                    || transferOpen
                                    || editGuestOpen
                                    || pendingOrderLocked
                                    || closeLocked
                                }

                                onClick={openTransfer}
                            >
                                <span className="session-action-icon">
                                    <ArrowLeftRight size={23} />
                                </span>

                                <span className="session-action-copy">
                                    <strong>
                                        Pindah Lokasi
                                    </strong>

                                    <small>
                                        Ubah lokasi pemesanan tamu
                                    </small>
                                </span>
                            </button>

                            {/* Edit Guest Identity */}

                            <button
                                type="button"

                                className="session-action-button session-action-edit"

                                disabled={
                                    currentSession.status !== 'open'
                                    || !currentSession.latest_event_id
                                    || detail.loading
                                    || Boolean(detail.error)
                                    || transfer.busy
                                    || Boolean(transfer.pending)
                                    || Boolean(transfer.storageError)
                                    || identityLocked
                                    || cancelLocked
                                    || cancelOpen
                                    || transferOpen
                                    || editGuestOpen
                                    || pendingOrderLocked
                                    || closeLocked
                                }

                                onClick={openEditGuest}
                            >
                                <span className="session-action-icon">
                                    <Pencil size={22} />
                                </span>

                                <span className="session-action-copy">
                                    <strong>
                                        Edit Identitas
                                    </strong>

                                    <small>
                                        Perbarui nama tamu
                                    </small>
                                </span>
                            </button>

                            {/* Refresh Session */}

                            <button
                                type="button"
                                className="session-action-button session-action-refresh"

                                disabled={
                                    transfer.busy
                                    || identity.busy
                                    || Boolean(identity.pending)
                                    || cancellation.busy
                                    || Boolean(cancellation.pending)
                                    || cancelOpen
                                    || closure.busy
                                    || Boolean(closure.pending)
                                    || closeOpen
                                }

                                onClick={refreshSession}
                            >
                                <span className="session-action-icon">
                                    <RefreshCw size={22} />
                                </span>

                                <span className="session-action-copy">
                                    <strong>
                                        Perbarui Data
                                    </strong>

                                    <small>
                                        Muat ulang informasi sesi
                                    </small>
                                </span>
                            </button>

                        </section>

                        {/* Captain Order List */}

                        <section className="order-panel session-orders-panel">

                            <div className="order-panel-heading">
                                <div>
                                    <span className="order-eyebrow">
                                        ORDER MANAGEMENT
                                    </span>

                                    <h2>
                                        Daftar Captain Order
                                    </h2>

                                    <p>
                                        {orders.total}
                                        {' CO dalam sesi ini.'}
                                    </p>
                                </div>

                                <ReceiptText
                                    size={25}
                                    className="session-detail-item-icon"
                                />
                            </div>

                            {orders.data.length === 0 ? (
                                <div className="order-empty">
                                    <ReceiptText size={34} />

                                    <strong>
                                        Belum ada Captain Order
                                    </strong>

                                    <p>
                                        Pesanan yang sudah dikirim
                                        akan muncul pada halaman ini.
                                    </p>

                                    {currentSession.status === 'open'
                                        && !pendingOrderLocked
                                        && (
                                            <button
                                                type="button"
                                                className="order-button secondary"

                                                disabled={
                                                    transfer.busy
                                                    || Boolean(transfer.pending)
                                                    || Boolean(transfer.storageError)
                                                    || identityLocked
                                                    || cancelLocked
                                                    || cancelOpen
                                                    || transferOpen
                                                    || editGuestOpen
                                                    || closeLocked
                                                }

                                                onClick={openMenu}
                                            >
                                                <Plus size={18} />

                                                Buat Pesanan Pertama
                                            </button>
                                        )}
                                </div>
                            ) : (
                                <div className="session-orders-grid">
                                    {orders.data.map(order => (
                                        <article
                                            key={order.id}
                                            className="session-order-card"
                                        >
                                            <div className="session-order-card-header">
                                                <div className="session-order-icon">
                                                    <ReceiptText size={23} />
                                                </div>

                                                <div className="session-order-identity">
                                                    <h3>
                                                        {order.co_number}
                                                    </h3>

                                                    <small>
                                                        {formatOrderTime(
                                                            order.ordered_at,
                                                        )}
                                                    </small>
                                                </div>
                                            </div>

                                            <div className="session-order-meta">
                                                <span>
                                                    <MapPin size={15} />

                                                    {order.location_code}
                                                </span>

                                                {order.writer_name && (
                                                    <span>
                                                        <UserRound size={15} />

                                                        {order.writer_name}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="session-order-quantities">
                                                <div>
                                                    <ReceiptText size={17} />

                                                    <span>
                                                        Total CO Resto
                                                    </span>

                                                    <strong>
                                                        {order.total_quantity
                                                            ?? '—'}
                                                        {order.total_quantity
                                                            !== undefined
                                                            && order.total_quantity
                                                            !== null
                                                            ? ' qty'
                                                            : ''}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <ChefHat size={17} />

                                                    <span>
                                                        Total CO Kitchen
                                                    </span>

                                                    <strong>
                                                        {order.kitchen_quantity
                                                            ?? '—'}
                                                        {order.kitchen_quantity
                                                            !== undefined
                                                            && order.kitchen_quantity
                                                            !== null
                                                            ? ' qty'
                                                            : ''}
                                                    </strong>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                className="session-order-detail-button"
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

                            {orders.last_page > 1 && (
                                <div className="order-pagination">
                                    <small>
                                        {orders.from ?? 0}
                                        {'–'}
                                        {orders.to ?? 0}
                                        {' dari '}
                                        {orders.total}
                                        {' CO'}
                                    </small>

                                    <button
                                        type="button"
                                        className="order-icon-button"
                                        aria-label="Halaman sebelumnya"
                                        disabled={!orders.prev_page_url}
                                        onClick={() =>
                                            detail.changePage(
                                                orders.prev_page_url,
                                            )
                                        }
                                    >
                                        <ChevronLeft size={19} />
                                    </button>

                                    <span>
                                        {orders.current_page}
                                        {' / '}
                                        {orders.last_page}
                                    </span>

                                    <button
                                        type="button"
                                        className="order-icon-button"
                                        aria-label="Halaman berikutnya"
                                        disabled={!orders.next_page_url}
                                        onClick={() =>
                                            detail.changePage(
                                                orders.next_page_url,
                                            )
                                        }
                                    >
                                        <ChevronRight size={19} />
                                    </button>
                                </div>
                            )}
                        </section>

                        <SessionOrderSummary
                            summary={detail.data!.menu_summary}
                        />

                        <SessionLocationHistory
                            events={detail.data!.events}

                            onPage={
                                detail.changePage
                            }
                        />

                        {/* Session Closure Panel */}

                        {currentSession.status === 'open'
                            && currentSession.orders_count > 0
                            && (

                                <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">

                                    <div className="flex min-w-0 items-start gap-3">

                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#96723A]">

                                            <Lock size={24} />

                                        </div>

                                        <div className="min-w-0">

                                            <span className="text-xs font-semibold tracking-wider text-[#96723A]">

                                                SESSION MANAGEMENT

                                            </span>

                                            <h3 className="mt-1 text-base font-bold text-[#14263D]">

                                                Penutupan Sesi

                                            </h3>

                                            <p className="mt-1 text-sm leading-relaxed text-slate-500">

                                                Akhiri sesi setelah seluruh
                                                Captain Order diperiksa.
                                                Semua riwayat pesanan tetap
                                                tersimpan.

                                            </p>

                                        </div>

                                    </div>

                                    <button
                                        type="button"

                                        className="
                    session-close-action
                    inline-flex
                    min-h-11
                    w-full
                    shrink-0
                    items-center
                    justify-center
                    gap-2
                    rounded-xl
                    bg-[#14263D]
                    px-5
                    py-3
                    text-sm
                    font-semibold
                    text-white
                    transition-colors
                    hover:bg-[#20364F]
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                    sm:w-auto
                "

                                        disabled={
                                            !closureReady
                                            || closeLocked
                                        }

                                        onClick={openCloseSession}
                                    >

                                        <Lock size={18} />

                                        Tutup Sesi

                                    </button>

                                </section>

                            )}

                        {/* Empty Session Cancellation */}

                        {currentSession.status === 'open'
                            && currentSession.orders_count === 0
                            && (
                                <section className="session-cancel-panel">

                                    <div className="session-cancel-panel-content">

                                        <div className="session-cancel-panel-icon">
                                            <CircleX size={24} />
                                        </div>

                                        <div className="session-cancel-panel-copy">
                                            <span>
                                                SESSION MANAGEMENT
                                            </span>

                                            <h3>
                                                Pembatalan Sesi
                                            </h3>

                                            <p>
                                                {pendingOrderLocked
                                                    ? 'Pembatalan dikunci sementara. Selesaikan pengiriman Captain Order sebelumnya.'
                                                    : 'Sesi ini dapat dibatalkan karena belum memiliki Captain Order. Seluruh riwayat aktivitas tetap disimpan.'}
                                            </p>
                                        </div>

                                    </div>

                                    <button
                                        type="button"

                                        className="session-cancel-button"

                                        disabled={
                                            detail.loading
                                            || Boolean(detail.error)
                                            || !currentSession.latest_event_id
                                            || transferOpen
                                            || transfer.busy
                                            || Boolean(transfer.pending)
                                            || Boolean(transfer.storageError)
                                            || editGuestOpen
                                            || identityLocked
                                            || cancelLocked
                                            || cancelOpen
                                            || pendingOrderLocked
                                            || closeLocked
                                        }

                                        onClick={openCancelSession}
                                    >
                                        <CircleX size={18} />

                                        Batalkan Sesi
                                    </button>

                                </section>
                            )}
                    </>
                )}

            {!showCloseDialog
                && selectedOrderId !== null
                && (
                    <CaptainOrderDetailDialog
                        key={selectedOrderId}
                        orderId={selectedOrderId}
                        sessionId={session.id}
                        onClose={() =>
                            setSelectedOrderId(null)
                        }
                    />
                )}

            {!showCloseDialog
                && transferOpen
                && (
                    <TransferLocationDialog

                        session={
                            currentSession ?? session
                        }

                        transfer={transfer}

                        ready={
                            Boolean(currentSession)
                            && !detail.loading
                            && !detail.error
                        }

                        onClose={closeTransfer}

                        onFinished={finishTransfer}
                    />
                )}

            {!showCloseDialog
                && (editGuestOpen || identity.pending)
                && (
                    <EditGuestDialog
                        session={
                            currentSession ?? session
                        }

                        identity={identity}

                        ready={
                            Boolean(currentSession)
                            && !detail.loading
                            && !detail.error
                            && !transfer.pending
                            && !transfer.busy
                            && !transfer.storageError
                        }

                        onClose={closeEditGuest}

                        onFinished={finishEditGuest}
                    />
                )}

            {!showCloseDialog
                && (cancelOpen || cancellation.pending)
                && (
                    <CancelSessionDialog
                        session={
                            currentSession ?? session
                        }

                        cancellation={cancellation}

                        ready={
                            Boolean(currentSession)
                            && !detail.loading
                            && !detail.error
                            && !transferOpen
                            && !transfer.busy
                            && !transfer.pending
                            && !transfer.storageError
                            && !editGuestOpen
                            && !identityLocked
                        }

                        onClose={closeCancelSession}

                        onFinished={finishCancelSession}
                    />
                )}

            {/* Close Order Session Dialog */}

            {/* Close Order Session Dialog */}

            {showCloseDialog && (

                <CloseSessionDialog

                    key={`${session.id}:${closeDialogRevision}`}

                    session={
                        currentSession ?? session
                    }

                    closure={closure}

                    ready={closureReady}

                    onClose={
                        closeSessionDialog
                    }

                    onFinished={
                        finishCloseSession
                    }

                    onRefresh={
                        refreshClosureSession
                    }

                />

            )}
        </div>
    );
}