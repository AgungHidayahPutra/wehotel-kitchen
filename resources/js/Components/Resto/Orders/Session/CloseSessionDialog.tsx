import {
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';

import {
    Lock,
    X,
    MapPin,
    ReceiptText,
    Package,
    UserRound,
    AlertTriangle,
    LoaderCircle,
    RefreshCw,
    ShieldCheck,
} from 'lucide-react';

import type {
    OrderSession,
} from '@/types/orders';

import type {
    SessionClosure,
} from '@/Hooks/useSessionClosure';

import type {
    CloseSessionResponse,
} from '@/types/session-detail';

import '../../../../../css/resto-session-detail.css';

/*
|--------------------------------------------------------------------------
| Component Types
|--------------------------------------------------------------------------
*/

interface Props {
    session: OrderSession;

    closure: SessionClosure;

    ready: boolean;

    onClose: () => void;

    onFinished: (
        result: CloseSessionResponse,
    ) => void;

    onRefresh: () => void;
}

/*
|--------------------------------------------------------------------------
| Close Session Confirmation Dialog
|--------------------------------------------------------------------------
*/

export default function CloseSessionDialog({
    session,
    closure,
    ready,
    onClose,
    onFinished,
    onRefresh,
}: Props) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const titleId = useId();

    const descriptionId = useId();

    const [confirmed, setConfirmed] =
        useState(false);

    const pending =
        closure.pending;

    const recovering =
        pending !== null;

    const cannotClose =
        closure.busy
        || recovering;

    const submitDisabled =
        closure.busy
        || (
            !recovering
            && (
                !ready
                || !confirmed
                || Boolean(
                    closure.storageError,
                )
                || closure.requiresSessionRefresh
                || session.status !== 'open'
                || session.orders_count < 1
            )
        );

    /*
    |--------------------------------------------------------------------------
    | Modal Lifecycle
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const dialog =
            dialogRef.current;

        if (!dialog) {
            return;
        }

        if (!dialog.open) {
            dialog.showModal();
        }

        return () => {

            if (dialog.open) {
                dialog.close();
            }
        };

    }, []);

    /*
|--------------------------------------------------------------------------
| Native Dialog Protection
|--------------------------------------------------------------------------
*/

    useEffect(() => {

        const dialog = dialogRef.current;

        if (!dialog || !cannotClose) {
            return;
        }

        let active = true;

        let reopenFrame: number | null = null;

        const previousClosedBy =
            dialog.getAttribute('closedby');

        /*
         * Disable native dismissal.
         */

        dialog.setAttribute(
            'closedby',
            'none',
        );

        /*
         * Prevent repeated Escape presses.
         */

        function preventEscape(
            event: KeyboardEvent,
        ): void {

            if (
                event.key !== 'Escape'
                || !dialog?.open
            ) {
                return;
            }

            event.preventDefault();

            event.stopImmediatePropagation();
        }

        /*
         * Prevent native dialog cancellation.
         */

        function preventCancel(
            event: Event,
        ): void {

            event.preventDefault();

            event.stopImmediatePropagation();
        }

        /*
         * Restore dialog if unexpectedly closed.
         */

        function restoreDialog(): void {

            if (
                !active
                || !dialog
                || dialog.open
                || !dialog.isConnected
                || reopenFrame !== null
            ) {
                return;
            }

            reopenFrame =
                window.requestAnimationFrame(() => {

                    reopenFrame = null;

                    if (
                        active
                        && dialog.isConnected
                        && !dialog.open
                    ) {
                        dialog.showModal();
                    }

                });
        }

        /*
         * Register protection listeners.
         */

        window.addEventListener(
            'keydown',
            preventEscape,
            true,
        );

        dialog.addEventListener(
            'cancel',
            preventCancel,
            true,
        );

        dialog.addEventListener(
            'close',
            restoreDialog,
        );

        /*
         * Cleanup listeners.
         */

        return () => {

            active = false;

            window.removeEventListener(
                'keydown',
                preventEscape,
                true,
            );

            dialog.removeEventListener(
                'cancel',
                preventCancel,
                true,
            );

            dialog.removeEventListener(
                'close',
                restoreDialog,
            );

            if (reopenFrame !== null) {

                window.cancelAnimationFrame(
                    reopenFrame,
                );

            }

            if (previousClosedBy === null) {

                dialog.removeAttribute(
                    'closedby',
                );

            } else {

                dialog.setAttribute(
                    'closedby',
                    previousClosedBy,
                );

            }
        };

    }, [cannotClose]);

    /*
    |--------------------------------------------------------------------------
    | Dialog Actions
    |--------------------------------------------------------------------------
    */

    function requestClose(): void {

        if (cannotClose) {
            return;
        }

        onClose();
    }

    async function confirmClosure(): Promise<void> {

        if (submitDisabled) {
            return;
        }

        const result =
            await closure.submit(
                recovering
                    ? undefined
                    : session,
            );

        if (result) {
            onFinished(result);
        }
    }

    function refreshSession(): void {

        if (cannotClose) {
            return;
        }

        setConfirmed(false);

        onRefresh();
    }

    const expectedOrdersCount =
        pending?.payload.expected_orders_count
        ?? session.orders_count;

    return (

        <dialog
            ref={dialogRef}

            aria-labelledby={titleId}

            aria-describedby={descriptionId}

            className="session-close-dialog"

            onCancel={event => {

                event.preventDefault();

                if (!cannotClose) {
                    requestClose();
                }

            }}
        >

            <div className="flex min-w-0 flex-col">

                {/* Dialog Header */}

                <header className="flex items-start gap-3 border-b border-slate-100 p-5 sm:p-6">

                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#96723A]">

                        <Lock size={24} />

                    </div>

                    <div className="min-w-0 flex-1">

                        <p className="text-xs font-semibold tracking-wider text-[#96723A]">

                            SESSION MANAGEMENT

                        </p>

                        <h2
                            id={titleId}
                            className="mt-1 text-lg font-bold text-[#14263D]"
                        >
                            {recovering
                                ? 'Lanjutkan Penutupan Sesi'
                                : 'Konfirmasi Tutup Sesi'}

                        </h2>

                        <p
                            id={descriptionId}
                            className="mt-1 text-xs leading-relaxed text-slate-500"
                        >
                            {recovering
                                ? 'Periksa hasil request penutupan yang sebelumnya belum terkonfirmasi.'
                                : 'Pastikan seluruh Captain Order sudah diperiksa sebelum mengakhiri sesi.'}

                        </p>

                    </div>

                    <button
                        type="button"

                        aria-label="Tutup dialog"

                        disabled={cannotClose}

                        onClick={requestClose}

                        className="session-close-action flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                    >

                        <X size={20} />

                    </button>

                </header>

                {/* Dialog Body */}

                <div className="space-y-4 p-5 sm:p-6">

                    {/* Session Information */}

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">

                        <div className="flex items-center gap-2">

                            <UserRound
                                size={19}
                                className="shrink-0 text-[#96723A]"
                            />

                            <strong className="min-w-0 break-words text-sm text-[#14263D]">

                                {session.guest_name
                                    || 'Tamu tanpa nama'}

                            </strong>

                        </div>

                        <p className="mt-1 pl-7 text-xs text-slate-500">

                            {session.session_number}

                        </p>

                        <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">

                            <MapPin
                                size={16}
                                className="shrink-0 text-[#96723A]"
                            />

                            {session.location
                                ? `${session.location.code} — ${session.location.name}`
                                : 'Lokasi tidak tersedia'}

                        </p>

                        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4">

                            <div className="rounded-lg bg-white p-3">

                                <div className="flex items-center gap-1.5 text-xs text-slate-500">

                                    <ReceiptText
                                        size={15}
                                        className="shrink-0 text-[#96723A]"
                                    />

                                    Total CO

                                </div>

                                <strong className="mt-1 block text-2xl tabular-nums text-[#14263D]">

                                    {expectedOrdersCount.toLocaleString(
                                        'id-ID',
                                    )}

                                </strong>

                            </div>

                            <div className="rounded-lg bg-white p-3">

                                <div className="flex items-center gap-1.5 text-xs text-slate-500">

                                    <Package
                                        size={15}
                                        className="shrink-0 text-[#96723A]"
                                    />

                                    Total Qty

                                </div>

                                <strong className="mt-1 block text-2xl tabular-nums text-[#14263D]">

                                    {recovering
                                        ? '—'
                                        : session.ordered_quantity.toLocaleString(
                                            'id-ID',
                                        )}

                                </strong>

                            </div>

                        </div>

                        {recovering && (

                            <p className="mt-3 text-xs leading-relaxed text-slate-500">

                                Jumlah CO di atas mengikuti
                                request penutupan sebelumnya.
                                Informasi identitas dan lokasi
                                mengikuti data sesi yang tersedia.

                            </p>

                        )}

                    </div>

                    {/* Pending Request Warning */}

                    {recovering && (

                        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

                            <AlertTriangle
                                size={21}
                                className="shrink-0 text-amber-600"
                            />

                            <div>

                                <strong className="text-sm text-amber-800">

                                    Penutupan belum diselesaikan

                                </strong>

                                <p className="mt-1 text-xs leading-relaxed text-amber-700">

                                    Sistem akan menggunakan
                                    request yang sama untuk
                                    memeriksa dan menyelesaikan
                                    penutupan sesi.

                                </p>

                            </div>

                        </div>

                    )}

                    {/* Closure Warning */}

                    {!recovering && (

                        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

                            <AlertTriangle
                                size={21}
                                className="shrink-0 text-amber-600"
                            />

                            <div>

                                <strong className="text-sm text-amber-800">

                                    Sesi tidak dapat menerima CO baru

                                </strong>

                                <p className="mt-1 text-xs leading-relaxed text-amber-700">

                                    Seluruh Captain Order
                                    tetap tersimpan dan dapat
                                    dilihat melalui halaman
                                    Riwayat.

                                </p>

                            </div>

                        </div>

                    )}

                    {/* Error State */}

                    {(closure.error
                        || closure.storageError)
                        && (

                            <div
                                role="alert"
                                className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-relaxed text-rose-700"
                            >

                                {closure.error}

                                {closure.storageError && (

                                    <p className="mt-1">

                                        {closure.storageError}

                                    </p>

                                )}

                            </div>

                        )}

                    {/* Server Feedback */}

                    {closure.message && (

                        <p
                            role="status"
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600"
                        >
                            {closure.message}
                        </p>

                    )}

                    {/* Confirmation Checkbox */}

                    {!recovering
                        && !closure.requiresSessionRefresh
                        && (

                            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">

                                <input
                                    type="checkbox"

                                    checked={confirmed}

                                    disabled={
                                        closure.busy
                                        || !ready
                                    }

                                    onChange={event =>
                                        setConfirmed(
                                            event.target.checked,
                                        )
                                    }

                                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#14263D]"
                                />

                                <span className="text-sm leading-relaxed text-slate-700">

                                    Saya telah memeriksa
                                    seluruh Captain Order
                                    dan siap mengakhiri sesi ini.

                                </span>

                            </label>

                        )}

                    {/* Billing Information */}

                    <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">

                        <ShieldCheck
                            size={17}
                            className="shrink-0 text-[#96723A]"
                        />

                        Penutupan sesi bukan konfirmasi
                        pembayaran lunas. Proses billing
                        dilakukan melalui aplikasi terpisah.

                    </div>

                </div>

                {/* Dialog Footer */}

                <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-white p-4 sm:px-6">

                    <button
                        type="button"

                        disabled={cannotClose}

                        onClick={requestClose}

                        className="session-close-action min-h-11 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >

                        Kembali

                    </button>

                    {closure.requiresSessionRefresh
                        && !recovering
                        ? (

                            <button
                                type="button"

                                onClick={refreshSession}

                                disabled={closure.busy}

                                className="session-close-action inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#14263D] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                            >

                                <RefreshCw size={17} />

                                Perbarui Data Sesi

                            </button>

                        ) : (

                            <button
                                type="button"

                                disabled={submitDisabled}

                                onClick={() =>
                                    void confirmClosure()
                                }

                                className="session-close-action inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#14263D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#20364F] disabled:cursor-not-allowed disabled:opacity-40"
                            >

                                {closure.busy
                                    ? (

                                        <LoaderCircle
                                            size={17}
                                            className="animate-spin"
                                        />

                                    ) : recovering
                                        ? (
                                            <RefreshCw size={17} />
                                        )
                                        : (
                                            <Lock size={17} />
                                        )}

                                {closure.busy
                                    ? 'Memproses...'
                                    : recovering
                                        ? 'Coba Lagi'
                                        : 'Tutup Sesi'}

                            </button>

                        )}

                </footer>

            </div>

        </dialog>

    );
}