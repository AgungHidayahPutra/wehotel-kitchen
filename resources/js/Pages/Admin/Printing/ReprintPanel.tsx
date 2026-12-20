import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Printer,
    RefreshCw,
} from 'lucide-react';

import { useRef, useState } from 'react';

import type { FormEvent } from 'react';

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

export interface ReprintAvailability {
    allowed: boolean;
    reason: string | null;
    latest_job_id: number | null;
    latest_copy_number: number | null;
    next_copy_number: number | null;
    latest_status: string | null;
    claim_enabled: boolean;
}

interface ReprintJob {
    id: number;
    captain_order_id: number;
    co_number: string | null;
    destination: 'resto' | 'kitchen';
    copy_number: number;
    reprint_of_job_id: number | null;
    reprint_reason: string | null;
    requested_by_username: string | null;
}

interface Props {
    job: ReprintJob;
    reprint: ReprintAvailability;
    refreshing?: boolean;
    onRefresh: () => void;
}

interface PendingRequest {
    request_key: string;
    expected_latest_job_id: number;
    reason: string;
}

interface ReprintResponse {
    message?: string;

    replayed?: boolean;

    job?: {
        id: number;
        copy_number: number;
        status: string;
    };

    errors?: {
        reason?: string[];
        request_key?: string[];
        expected_latest_job_id?: string[];
    };
}

/*
|--------------------------------------------------------------------------
| Status Configuration
|--------------------------------------------------------------------------
*/

const STATUS_LABELS: Record<string, string> = {
    queued: 'Menunggu',
    claimed: 'Diambil Gateway',
    dispatching: 'Sedang Diproses',
    dispatched: 'Dispatched',
    simulated: 'Simulated',
    failed: 'Gagal',
    uncertain: 'Belum Terkonfirmasi',
    cancelled: 'Dibatalkan',
};

function formatStatus(
    status: string | null
): string {

    if (!status) {
        return 'Belum tersedia';
    }

    return STATUS_LABELS[status] ?? status;
}

/*
|--------------------------------------------------------------------------
| UUID Generator
|--------------------------------------------------------------------------
*/

function createRequestKey(): string {

    const bytes = new Uint8Array(16);

    window.crypto.getRandomValues(bytes);

    bytes[6] = (bytes[6] & 0x0f) | 0x40;

    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(
        bytes,
        (byte) => byte.toString(16).padStart(2, '0')
    ).join('');

    return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20),
    ].join('-');
}

/*
|--------------------------------------------------------------------------
| CSRF Protection
|--------------------------------------------------------------------------
*/

function getRequestHeaders(): Record<string, string> {

    const headers: Record<string, string> = {
        Accept: 'application/json',

        'Content-Type': 'application/json',

        'X-Requested-With': 'XMLHttpRequest',
    };

    const xsrfCookie = document.cookie
        .split(';')
        .map((cookie) => cookie.trim())
        .find((cookie) =>
            cookie.startsWith('XSRF-TOKEN=')
        );

    if (xsrfCookie) {

        headers['X-XSRF-TOKEN'] = decodeURIComponent(
            xsrfCookie.slice('XSRF-TOKEN='.length)
        );

        return headers;
    }

    const csrfToken = document
        .querySelector<HTMLMetaElement>(
            'meta[name="csrf-token"]'
        )
        ?.content;

    if (csrfToken) {

        headers['X-CSRF-TOKEN'] = csrfToken;

        return headers;
    }

    throw new Error(
        'CSRF token tidak tersedia.'
    );
}

/*
|--------------------------------------------------------------------------
| Reprint Panel
|--------------------------------------------------------------------------
*/

export default function ReprintPanel({
    job,
    reprint,
    refreshing = false,
    onRefresh,
}: Props) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const inFlightRef =
        useRef(false);

    const pendingRef =
        useRef<PendingRequest | null>(null);

    const [reason, setReason] =
        useState('');

    const [submitting, setSubmitting] =
        useState(false);

    const [hasPending, setHasPending] =
        useState(false);

    const [needsReview, setNeedsReview] =
        useState(false);

    const [error, setError] =
        useState<string | null>(null);

    const [success, setSuccess] =
        useState<string | null>(null);

    const [lastCreatedCopy, setLastCreatedCopy] =
        useState<number | null>(null);

    /*
     * Prevent another request while the page
     * is still displaying outdated information.
     */

    const awaitingRefresh =
        lastCreatedCopy !== null &&
        (reprint.latest_copy_number ?? 0) < lastCreatedCopy;

    const canReprint =
        reprint.allowed &&
        reprint.latest_job_id !== null &&
        !awaitingRefresh;

    const canOpenDialog =
        !refreshing &&
        !submitting &&
        (canReprint || hasPending);

    /*
    |--------------------------------------------------------------------------
    | Dialog Actions
    |--------------------------------------------------------------------------
    */

    function openDialog() {

        if (!canOpenDialog) {
            return;
        }

        if (!pendingRef.current) {
            setError(null);
            setNeedsReview(false);
        }

        if (!dialogRef.current?.open) {
            dialogRef.current?.showModal();
        }
    }

    function closeDialog() {

        if (inFlightRef.current) {
            return;
        }

        dialogRef.current?.close();
    }

    function clearPendingRequest() {

        pendingRef.current = null;

        setHasPending(false);
    }

    /*
    |--------------------------------------------------------------------------
    | Submit Captain Order Based Reprint
    |--------------------------------------------------------------------------
    */

    async function submitReprint(
        event: FormEvent<HTMLFormElement>
    ) {

        event.preventDefault();

        if (
            inFlightRef.current ||
            refreshing ||
            needsReview
        ) {
            return;
        }

        const normalizedReason =
            reason.trim();

        if (!pendingRef.current) {

            if (!canReprint) {

                setError(
                    'Cetak ulang belum tersedia.'
                );

                return;
            }

            if (
                normalizedReason.length < 3 ||
                normalizedReason.length > 500
            ) {

                setError(
                    'Alasan cetak ulang harus terdiri dari 3–500 karakter.'
                );

                return;
            }
        }

        inFlightRef.current = true;

        setSubmitting(true);

        setError(null);

        setSuccess(null);

        const controller =
            new AbortController();

        const timeout = window.setTimeout(
            () => controller.abort(),
            20000
        );

        try {

            const headers =
                getRequestHeaders();

            /*
             * Preserve the request key, reason and
             * expected source when retrying.
             */

            if (!pendingRef.current) {

                if (reprint.latest_job_id === null) {

                    setError(
                        'Print job sumber tidak tersedia.'
                    );

                    return;
                }

                pendingRef.current = {

                    request_key:
                        createRequestKey(),

                    expected_latest_job_id:
                        reprint.latest_job_id,

                    reason:
                        normalizedReason,
                };

                setReason(normalizedReason);

                setHasPending(true);
            }

            const response = await fetch(

                `/admin/printing/orders/${job.captain_order_id}/${job.destination}/reprint`,

                {
                    method: 'POST',

                    credentials: 'same-origin',

                    headers,

                    cache: 'no-store',

                    redirect: 'error',

                    signal: controller.signal,

                    body: JSON.stringify(
                        pendingRef.current
                    ),
                }
            );

            const result =
                await response.json()
                    .catch(() => null) as
                ReprintResponse | null;

            const newJob = result?.job;

            /*
            |--------------------------------------------------------------------------
            | Successful Response
            |--------------------------------------------------------------------------
            */

            if (
                (response.status === 200 ||
                    response.status === 201) &&
                newJob &&
                Number.isSafeInteger(newJob.id) &&
                newJob.id > 0 &&
                Number.isSafeInteger(newJob.copy_number) &&
                newJob.copy_number > 1
            ) {

                setLastCreatedCopy(
                    newJob.copy_number
                );

                clearPendingRequest();

                setReason('');

                setSuccess(
                    result?.message ??
                    'Permintaan cetak ulang berhasil tercatat.'
                );

                dialogRef.current?.close();

                /*
                 * Stay on the current page.
                 * Refresh printing information only.
                 */

                onRefresh();

                return;
            }

            /*
            |--------------------------------------------------------------------------
            | Validation Error
            |--------------------------------------------------------------------------
            */

            if (response.status === 422) {

                clearPendingRequest();

                setError(
                    result?.errors?.reason?.[0] ??
                    result?.errors?.request_key?.[0] ??
                    result?.errors?.expected_latest_job_id?.[0] ??
                    'Data cetak ulang tidak valid.'
                );

                return;
            }

            /*
            |--------------------------------------------------------------------------
            | State Conflict
            |--------------------------------------------------------------------------
            */

            if (response.status === 409) {

                clearPendingRequest();

                setNeedsReview(true);

                setError(
                    'Kondisi pencetakan sudah berubah. Tutup dialog dan periksa status terbaru sebelum mencetak ulang.'
                );

                onRefresh();

                return;
            }

            /*
            |--------------------------------------------------------------------------
            | Authentication and Rate Limit
            |--------------------------------------------------------------------------
            */

            if (response.status === 419) {

                setError(
                    'Sesi keamanan telah kedaluwarsa. Periksa riwayat pencetakan sebelum memperbarui halaman.'
                );

                return;
            }

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                setError(
                    'Sesi login atau izin akses tidak valid.'
                );

                return;
            }

            if (response.status === 429) {

                setError(
                    'Terlalu banyak permintaan. Coba kembali setelah jeda.'
                );

                return;
            }

            /*
            |--------------------------------------------------------------------------
            | Unknown Result
            |--------------------------------------------------------------------------
            */

            setError(
                'Hasil permintaan belum dapat dikonfirmasi. Gunakan Coba Lagi untuk mengirim permintaan yang sama.'
            );

        } catch {

            setError(
                pendingRef.current

                    ? 'Koneksi terganggu. Permintaan mungkin sudah diterima server. Gunakan Coba Lagi.'

                    : 'Permintaan belum dapat dikirim. Periksa koneksi dan sesi keamanan.'
            );

        } finally {

            window.clearTimeout(timeout);

            inFlightRef.current = false;

            setSubmitting(false);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Render
    |--------------------------------------------------------------------------
    */

    return (

        <section className="pm-panel pm-reprint-panel">

            <div className="pm-panel-header">

                <div className="pm-panel-title">

                    <div className="pm-panel-icon">
                        <Printer size={20} />
                    </div>

                    <div>

                        <h3>Cetak Captain Order</h3>

                        <p>
                            Cetak ulang struk pesanan
                            tanpa mengubah data CO
                        </p>

                    </div>

                </div>

                <span
                    className={
                        `pm-status ${canReprint
                            ? 'pm-status--green'
                            : 'pm-status--neutral'
                        }`
                    }
                >

                    <span className="pm-status-dot" />

                    {canReprint
                        ? 'Tersedia'
                        : 'Tidak Tersedia'
                    }

                </span>

            </div>

            <div className="pm-reprint-body">

                {/* Captain Order Information */}

                <div className="pm-reprint-meta">

                    <div>

                        <span>Nomor CO</span>

                        <strong>
                            {job.co_number ?? '—'}
                        </strong>

                    </div>

                    <div>

                        <span>Tujuan Cetak</span>

                        <strong>
                            {job.destination.toUpperCase()}
                        </strong>

                    </div>

                    <div>

                        <span>Status Cetak Terakhir</span>

                        <strong>

                            {formatStatus(
                                reprint.latest_status
                            )}

                        </strong>

                    </div>

                </div>

                {/* Technical Audit Information */}

                {job.copy_number > 1 && (

                    <div className="pm-reprint-audit">

                        <strong>
                            Informasi Aktivitas Cetak Ini
                        </strong>

                        <dl>

                            <div>

                                <dt>Print Job Sumber</dt>

                                <dd>

                                    {job.reprint_of_job_id !== null

                                        ? `#${job.reprint_of_job_id}`

                                        : '—'
                                    }

                                </dd>

                            </div>

                            <div>

                                <dt>Diminta Oleh</dt>

                                <dd>
                                    {job.requested_by_username ?? '—'}
                                </dd>

                            </div>

                            <div>

                                <dt>Alasan Cetak Ulang</dt>

                                <dd>
                                    {job.reprint_reason ?? '—'}
                                </dd>

                            </div>

                        </dl>

                    </div>

                )}

                {/* Success Message */}

                {success && (

                    <div
                        className="pm-reprint-notice pm-reprint-notice--success"
                        role="status"
                    >

                        <CheckCircle2 size={19} />

                        <p>{success}</p>

                    </div>

                )}

                {/* Pending Request */}

                {hasPending && (

                    <div className="pm-reprint-notice pm-reprint-notice--warning">

                        <AlertTriangle size={19} />

                        <p>

                            Terdapat permintaan yang belum
                            dikonfirmasi. Lanjutkan permintaan
                            tersebut sebelum membuat
                            pencetakan baru.

                        </p>

                    </div>

                )}

                {/* Eligibility Information */}

                {!canReprint && !hasPending && (

                    <div className="pm-reprint-notice">

                        <AlertCircle size={19} />

                        <p>

                            {awaitingRefresh

                                ? 'Informasi pencetakan perlu diperbarui. Klik Refresh Detail.'

                                : reprint.reason ??
                                'Cetak ulang belum tersedia.'
                            }

                        </p>

                    </div>

                )}

                {/* Gateway Claim Information */}

                {!reprint.claim_enabled && (

                    <div className="pm-reprint-notice pm-reprint-notice--warning">

                        <AlertTriangle size={19} />

                        <p>

                            Izin claim sedang dinonaktifkan.
                            Permintaan cetak akan menunggu
                            dalam antrean.

                        </p>

                    </div>

                )}

                {/* Reprint Action */}

                <div className="pm-reprint-actions">

                    <button
                        type="button"
                        className="pm-primary-button"
                        onClick={openDialog}
                        disabled={!canOpenDialog}
                    >

                        <Printer size={17} />

                        {hasPending

                            ? 'Lanjutkan Permintaan'

                            : 'Cetak Ulang CO'
                        }

                    </button>

                </div>

            </div>

            {/* Confirmation Dialog */}

            <dialog
                ref={dialogRef}
                className="pm-reprint-dialog"
                aria-labelledby="pm-reprint-dialog-title"
                onCancel={(event) => {

                    if (inFlightRef.current) {
                        event.preventDefault();
                    }
                }}
            >

                <form onSubmit={submitReprint}>

                    <div className="pm-reprint-dialog-header">

                        <div className="pm-reprint-dialog-icon">
                            <Printer size={24} />
                        </div>

                        <div>

                            <h3 id="pm-reprint-dialog-title">

                                Konfirmasi Cetak Ulang CO

                            </h3>

                            <p>

                                Cetak kembali struk pesanan.

                            </p>

                        </div>

                    </div>

                    <div className="pm-reprint-dialog-body">

                        <dl className="pm-reprint-dialog-summary">

                            <div>

                                <dt>Nomor CO</dt>

                                <dd>
                                    {job.co_number ?? '—'}
                                </dd>

                            </div>

                            <div>

                                <dt>Tujuan Cetak</dt>

                                <dd>
                                    {job.destination.toUpperCase()}
                                </dd>

                            </div>

                        </dl>

                        <div className="pm-reprint-field">

                            <label htmlFor="pm-reprint-reason">

                                Alasan Cetak Ulang *

                            </label>

                            <textarea
                                id="pm-reprint-reason"
                                value={reason}
                                onChange={(event) =>
                                    setReason(event.target.value)
                                }
                                placeholder="Contoh: Struk rusak atau hilang."
                                rows={4}
                                minLength={3}
                                maxLength={500}
                                required
                                disabled={
                                    submitting ||
                                    hasPending
                                }
                            />

                            <div className="pm-reprint-field-footer">

                                <small>

                                    Alasan disimpan dalam
                                    riwayat pencetakan.

                                </small>

                                <span>
                                    {reason.length}/500
                                </span>

                            </div>

                        </div>

                        <div className="pm-reprint-notice pm-reprint-notice--warning">

                            <AlertTriangle size={19} />

                            <p>

                                Pastikan struk memang perlu
                                dicetak ulang. Tindakan ini
                                tidak membuat Captain Order
                                atau pesanan makanan baru.

                            </p>

                        </div>

                        {error && (

                            <div
                                className="pm-error"
                                role="alert"
                            >

                                <AlertCircle size={19} />

                                <span>{error}</span>

                            </div>

                        )}

                    </div>

                    <div className="pm-reprint-dialog-footer">

                        <button
                            type="button"
                            className="pm-refresh-button"
                            onClick={closeDialog}
                            disabled={submitting}
                        >

                            {hasPending
                                ? 'Tutup'
                                : 'Batal'
                            }

                        </button>

                        <button
                            type="submit"
                            className="pm-primary-button"
                            disabled={
                                submitting ||
                                refreshing ||
                                needsReview ||
                                (
                                    !hasPending &&
                                    (
                                        !canReprint ||
                                        reason.trim().length < 3 ||
                                        reason.trim().length > 500
                                    )
                                )
                            }
                        >

                            {submitting ? (

                                <RefreshCw
                                    size={17}
                                    className="pm-spin"
                                />

                            ) : (

                                <Printer size={17} />

                            )}

                            {submitting

                                ? 'Memproses...'

                                : hasPending

                                    ? 'Coba Lagi'

                                    : 'Konfirmasi Cetak Ulang'
                            }

                        </button>

                    </div>

                </form>

            </dialog>

        </section>
    );
}