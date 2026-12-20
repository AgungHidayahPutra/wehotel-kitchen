import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    AlertCircle,
    CheckCircle2,
    FileText,
    History,
    LoaderCircle,
    Printer,
    RefreshCw,
} from 'lucide-react';

import {
    createRequestKey,
    fetchOrderPrintingInfo,
    submitOrderReprint,
    readPendingReprint,
    storePendingReprint,
    clearPendingReprint,
    PrintingApiError,
} from '@/Services/printingApi';

import type {
    OrderPrintingInfo,
    PrintingDestination,
    ReprintRequest,
} from '@/Services/printingApi';

import '../../../css/captain-order-printing.css';

interface Props {
    orderId: number;

    destination: PrintingDestination;
}

/*
|--------------------------------------------------------------------------
| Status Configuration
|--------------------------------------------------------------------------
*/

const STATUS_CONFIG: Record<
    string,
    {
        label: string;
        color: string;
    }
> = {

    queued: {
        label: 'Menunggu',
        color: 'neutral',
    },

    claimed: {
        label: 'Diambil Gateway',
        color: 'blue',
    },

    dispatching: {
        label: 'Diproses',
        color: 'blue',
    },

    dispatched: {
        label: 'Diserahkan ke Printer',
        color: 'green',
    },

    simulated: {
        label: 'Simulasi Berhasil',
        color: 'purple',
    },

    failed: {
        label: 'Gagal',
        color: 'red',
    },

    uncertain: {
        label: 'Belum Terkonfirmasi',
        color: 'amber',
    },

    cancelled: {
        label: 'Dibatalkan',
        color: 'neutral',
    },
};

function StatusBadge({
    status,
}: {
    status: string | null;
}) {

    const config =
        status
            ? STATUS_CONFIG[status]
            : null;

    return (
        <span
            className={
                `cop-status cop-status--${config?.color ?? 'neutral'}`
            }
        >
            <i />

            {config?.label
                ?? status
                ?? 'Belum tersedia'}
        </span>
    );
}

function formatDateTime(
    value: string | null,
): string {

    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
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

/*
|--------------------------------------------------------------------------
| Captain Order Printing Panel
|--------------------------------------------------------------------------
*/

export default function CaptainOrderPrintPanel({
    orderId,
    destination,
}: Props) {

    const [info, setInfo] =
        useState<OrderPrintingInfo | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [revision, setRevision] =
        useState(0);

    const [loadError, setLoadError] =
        useState('');

    const [actionError, setActionError] =
        useState('');

    const [success, setSuccess] =
        useState('');

    const [reason, setReason] =
        useState('');

    const [formOpen, setFormOpen] =
        useState(false);

    const [submitting, setSubmitting] =
        useState(false);

    const [storageReady, setStorageReady] =
        useState(false);

    const [pending, setPending] =
        useState<ReprintRequest | null>(null);

    const submittingRef = useRef(false);

    /*
    |--------------------------------------------------------------------------
    | Load Printing Information
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller = new AbortController();

        let active = true;

        const timeout = window.setTimeout(
            () => controller.abort(),
            15000,
        );

        setLoading(true);
        setLoadError('');
        setInfo(null);
        setStorageReady(false);

        fetchOrderPrintingInfo(
            orderId,
            destination,
            controller.signal,
        )
            .then(result => {

                if (!active) {
                    return;
                }

                setInfo(result);

                try {

                    const saved = readPendingReprint(
                        result.actor_id,
                        orderId,
                        destination,
                    );

                    setPending(saved);

                    setStorageReady(true);

                    if (saved) {

                        setReason(saved.reason);

                        setFormOpen(true);
                    }

                } catch {

                    setStorageReady(false);

                    setPending(null);

                    setActionError(
                        'Penyimpanan permintaan cetak tidak dapat diakses. Hubungi Admin sebelum mencetak ulang.',
                    );
                }
            })
            .catch((exception: unknown) => {

                if (!active) {
                    return;
                }

                setLoadError(
                    exception instanceof Error
                        ? exception.message
                        : 'Informasi pencetakan gagal dimuat.',
                );
            })
            .finally(() => {

                window.clearTimeout(timeout);

                if (active) {
                    setLoading(false);
                }
            });

        return () => {

            active = false;

            controller.abort();

            window.clearTimeout(timeout);
        };

    }, [
        orderId,
        destination,
        revision,
    ]);

    function refreshPrinting() {

        setLoading(true);

        setRevision(value => value + 1);
    }

    const canReprint =
        info !== null
        && info.reprint.allowed
        && info.reprint.latest_job_id !== null
        && storageReady
        && !loading
        && !submitting;

    /*
    |--------------------------------------------------------------------------
    | Manual Reprint
    |--------------------------------------------------------------------------
    */

    async function handleReprint() {

        if (
            submittingRef.current
            || loading
            || !storageReady
            || !info
        ) {
            return;
        }

        submittingRef.current = true;

        setSubmitting(true);

        setActionError('');

        setSuccess('');

        let payload: ReprintRequest | null = null;

        try {

            /*
             * Always check the saved request first.
             */

            payload = readPendingReprint(
                info.actor_id,
                orderId,
                destination,
            );

            if (!payload) {

                const normalizedReason =
                    reason.trim();

                if (
                    !info.reprint.allowed
                    || info.reprint.latest_job_id === null
                ) {

                    setActionError(
                        'Cetak ulang belum tersedia.',
                    );

                    return;
                }

                if (
                    normalizedReason.length < 3
                    || normalizedReason.length > 500
                ) {

                    setActionError(
                        'Alasan cetak ulang harus terdiri dari 3–500 karakter.',
                    );

                    return;
                }

                payload = {
                    request_key:
                        createRequestKey(),

                    expected_latest_job_id:
                        info.reprint.latest_job_id,

                    reason:
                        normalizedReason,
                };

                /*
                 * Save before sending the request
                 * to the server.
                 */

                storePendingReprint(
                    info.actor_id,
                    orderId,
                    destination,
                    payload,
                );
            }

            setPending(payload);

            setReason(payload.reason);

            const result = await submitOrderReprint(
                orderId,
                destination,
                payload,
            );

            clearPendingReprint(
                info.actor_id,
                orderId,
                destination,
                payload.request_key,
            );

            setPending(null);

            setReason('');

            setFormOpen(false);

            setSuccess(result.message);

            /*
             * Keep the current Captain Order dialog open
             * and refresh printing information only.
             */

            refreshPrinting();

        } catch (exception: unknown) {

            /*
             * A definitive validation or state conflict
             * can be reviewed before a new request.
             */

            if (
                payload
                && exception instanceof PrintingApiError
                && [409, 422].includes(exception.status)
            ) {

                try {

                    clearPendingReprint(
                        info.actor_id,
                        orderId,
                        destination,
                        payload.request_key,
                    );

                    setPending(null);

                } catch {

                    setActionError(
                        'Data permintaan sebelumnya belum dapat dibersihkan. Hubungi Admin.',
                    );

                    return;
                }

                setActionError(exception.message);

                if (exception.status === 409) {

                    setFormOpen(false);

                    refreshPrinting();
                }

                return;
            }

            /*
             * Retain the same request for an
             * unconfirmed network result.
             */

            if (payload) {

                try {

                    const saved = readPendingReprint(
                        info.actor_id,
                        orderId,
                        destination,
                    );

                    if (saved) {

                        setPending(saved);

                        setFormOpen(true);

                        setActionError(
                            'Hasil permintaan belum terkonfirmasi. Gunakan Coba Lagi untuk melanjutkan permintaan yang sama.',
                        );

                        return;
                    }

                } catch {

                    setStorageReady(false);
                }
            }

            setActionError(
                exception instanceof Error

                    ? exception.message

                    : 'Permintaan cetak ulang gagal diproses.',
            );

        } finally {

            submittingRef.current = false;

            setSubmitting(false);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Render
    |--------------------------------------------------------------------------
    */

    return (

        <section className="cop-panel">

            <div className="cop-header">

                <div className="cop-heading">

                    <span className="cop-heading-icon">
                        <Printer size={20} />
                    </span>

                    <div>

                        <h3>Pencetakan</h3>

                        <p>
                            Struk Captain Order
                            {' · '}
                            {destination.toUpperCase()}
                        </p>

                    </div>

                </div>

                <button
                    type="button"
                    className="cop-refresh"
                    onClick={refreshPrinting}
                    disabled={loading || submitting}
                    aria-label="Perbarui status pencetakan"
                    title="Perbarui status pencetakan"
                >

                    <RefreshCw
                        size={17}
                        className={
                            loading
                                ? 'cop-spin'
                                : undefined
                        }
                    />

                </button>

            </div>

            {loading && (

                <div
                    className="cop-loading"
                    role="status"
                >

                    <LoaderCircle
                        size={22}
                        className="cop-spin"
                    />

                    Memuat informasi pencetakan...

                </div>

            )}

            {loadError && !loading && (

                <div
                    className="cop-notice cop-notice--error"
                    role="alert"
                >

                    <AlertCircle size={18} />

                    <div>

                        <p>{loadError}</p>

                        <button
                            type="button"
                            className="cop-text-button"
                            onClick={refreshPrinting}
                        >
                            Coba Lagi
                        </button>

                    </div>

                </div>

            )}

            {success && (

                <div
                    className="cop-notice cop-notice--success"
                    role="status"
                >

                    <CheckCircle2 size={18} />

                    <p>{success}</p>

                </div>

            )}

            {actionError && (

                <div
                    className="cop-notice cop-notice--error"
                    role="alert"
                >

                    <AlertCircle size={18} />

                    <p>{actionError}</p>

                </div>

            )}

            {info && !loading && (

                <>

                    {/* Latest Printing Status */}

                    <div className="cop-status-row">

                        <span>Status cetak terakhir</span>

                        <StatusBadge
                            status={info.reprint.latest_status}
                        />

                    </div>

                    {!info.reprint.allowed && !pending && (

                        <div className="cop-notice">

                            <AlertCircle size={18} />

                            <p>

                                {info.reprint.reason
                                    ?? 'Cetak ulang belum tersedia.'}

                            </p>

                        </div>

                    )}

                    {info.reprint.latest_status === 'dispatched' && (

                        <p className="cop-help">

                            Dokumen sudah diserahkan ke
                            sistem printer. Hasil cetak
                            fisik tetap perlu diperiksa.

                        </p>

                    )}

                    {!info.reprint.claim_enabled && (

                        <div className="cop-notice cop-notice--warning">

                            <AlertCircle size={18} />

                            <p>

                                Pemrosesan pencetakan
                                sedang dinonaktifkan.
                                Permintaan akan menunggu
                                dalam antrean.

                            </p>

                        </div>

                    )}

                    {/* Receipt Preview */}

                    <details className="cop-details">

                        <summary>

                            <FileText size={18} />

                            Preview Struk

                        </summary>

                        <div className="cop-details-content">

                            {info.receipt.text !== null ? (

                                <div className="cop-receipt-stage">

                                    <pre>
                                        {info.receipt.text}
                                    </pre>

                                </div>

                            ) : (

                                <p className="cop-help">

                                    {info.receipt.error
                                        ?? 'Preview belum tersedia.'}

                                </p>

                            )}

                        </div>

                    </details>

                    {/* Reprint Form */}

                    {!formOpen && (

                        <button
                            type="button"
                            className="cop-button cop-button--primary"
                            disabled={
                                !canReprint
                                && !(pending && storageReady)
                            }
                            onClick={() =>
                                setFormOpen(true)
                            }
                        >

                            <Printer size={18} />

                            {pending
                                ? 'Lanjutkan Permintaan'
                                : 'Print Ulang'}

                        </button>

                    )}

                    {formOpen && (

                        <div className="cop-reprint-form">

                            <h4>Konfirmasi Print Ulang</h4>

                            <div className="cop-form-meta">

                                <strong>
                                    {info.co_number}
                                </strong>

                                <span>
                                    {destination.toUpperCase()}
                                </span>

                            </div>

                            {pending && (

                                <div className="cop-notice cop-notice--warning">

                                    <AlertCircle size={18} />

                                    <p>

                                        Ada permintaan sebelumnya
                                        yang belum dikonfirmasi.
                                        Lanjutkan permintaan ini.

                                    </p>

                                </div>

                            )}

                            <label htmlFor={`cop-reason-${destination}-${orderId}`}>

                                Alasan cetak ulang *

                            </label>

                            <textarea
                                id={`cop-reason-${destination}-${orderId}`}
                                rows={3}
                                maxLength={500}
                                value={reason}
                                placeholder="Contoh: Struk asli rusak."
                                disabled={
                                    submitting
                                    || pending !== null
                                }
                                onChange={event =>
                                    setReason(event.target.value)
                                }
                            />

                            <div className="cop-form-help">

                                <span>
                                    Pesanan dan kuantitas
                                    tetap sama.
                                </span>

                                <span>
                                    {reason.length}/500
                                </span>

                            </div>

                            <div className="cop-form-actions">

                                <button
                                    type="button"
                                    className="cop-button cop-button--secondary"
                                    disabled={submitting}
                                    onClick={() =>
                                        setFormOpen(false)
                                    }
                                >

                                    {pending
                                        ? 'Tutup'
                                        : 'Batal'}

                                </button>

                                <button
                                    type="button"
                                    className="cop-button cop-button--primary"
                                    disabled={
                                        submitting
                                        || loading
                                        || !storageReady
                                        || (
                                            !pending
                                            && (
                                                !canReprint
                                                || reason.trim().length < 3
                                                || reason.trim().length > 500
                                            )
                                        )
                                    }
                                    onClick={handleReprint}
                                >

                                    {submitting ? (

                                        <LoaderCircle
                                            size={17}
                                            className="cop-spin"
                                        />

                                    ) : (

                                        <Printer size={17} />

                                    )}

                                    {submitting

                                        ? 'Memproses...'

                                        : pending

                                            ? 'Coba Lagi'

                                            : 'Konfirmasi Print Ulang'}

                                </button>

                            </div>

                        </div>

                    )}

                    {/* Printing History */}

                    <details className="cop-details">

                        <summary>

                            <History size={18} />

                            Riwayat Pencetakan

                            <span className="cop-history-count">
                                {info.history_total}
                            </span>

                        </summary>

                        <div className="cop-details-content">

                            {info.history.length > 0 ? (

                                <div className="cop-history-list">

                                    {info.history.map(activity => (

                                        <article
                                            key={activity.id}
                                            className="cop-history-item"
                                        >

                                            <div className="cop-history-heading">

                                                <strong>

                                                    {activity.activity === 'automatic'

                                                        ? 'Cetak Otomatis'

                                                        : 'Cetak Ulang'}

                                                </strong>

                                                <StatusBadge
                                                    status={activity.status}
                                                />

                                            </div>

                                            <div className="cop-history-meta">

                                                <span>
                                                    {formatDateTime(activity.created_at)}
                                                </span>

                                                <span>
                                                    {activity.requested_by_username ?? '—'}
                                                </span>

                                            </div>

                                            {activity.reason && (

                                                <p className="cop-history-reason">

                                                    Alasan:
                                                    {' '}
                                                    {activity.reason}

                                                </p>

                                            )}

                                        </article>

                                    ))}

                                    {info.history_total > info.history.length && (

                                        <p className="cop-help">

                                            Menampilkan
                                            {' '}
                                            {info.history.length}
                                            {' '}
                                            aktivitas terakhir
                                            dari
                                            {' '}
                                            {info.history_total}
                                            {' '}
                                            aktivitas.

                                        </p>

                                    )}

                                </div>

                            ) : (

                                <p className="cop-help">
                                    Belum ada riwayat pencetakan.
                                </p>

                            )}

                        </div>

                    </details>

                </>

            )}

        </section>
    );
}