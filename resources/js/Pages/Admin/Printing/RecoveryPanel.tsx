import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    RefreshCw,
    ShieldCheck,
} from 'lucide-react';

import {
    useRef,
    useState,
} from 'react';

import type {
    FormEvent,
} from 'react';

import {
    request,
    createRequestKey,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

export type RecoveryAction =
    | 'retry_failed'
    | 'retry_uncertain'
    | 'confirm_completed';

export interface RecoveryAvailability {
    actor_id: number;

    visible: boolean;
    allowed: boolean;

    reason: string | null;

    actions: RecoveryAction[];

    job_id: number | null;
    copy_number: number | null;

    status: string | null;
    attempt_number: number | null;

    driver_mode: string | null;
    gateway_id: string | null;
    printer_name: string | null;

    claim_enabled: boolean;
}

interface Props {
    captainOrderId: number;

    destination: 'resto' | 'kitchen';

    coNumber: string | null;

    recovery: RecoveryAvailability;

    refreshing?: boolean;

    onRefresh: () => void;
}

interface RecoveryPayload {
    request_key: string;

    action: RecoveryAction;

    expected_status: 'failed' | 'uncertain';

    expected_attempt_number: number;

    reason: string;

    confirmed: true;
}

interface PendingRecovery {
    job_id: number;

    payload: RecoveryPayload;
}

interface RecoveryResponse {
    message: string;

    replayed: boolean;

    recovery: {
        id: number;

        print_job_id: number;

        attempt_number: number;

        action: RecoveryAction;

        previous_status: string;

        new_status: string;
    };
}

/*
|--------------------------------------------------------------------------
| Recovery Labels
|--------------------------------------------------------------------------
*/

function actionLabel(
    action: RecoveryAction,
    driverMode: string | null,
): string {

    switch (action) {

        case 'retry_failed':
            return 'Masukkan Kembali ke Antrean';

        case 'retry_uncertain':
            return driverMode === 'simulation'
                ? 'Simulasi Belum Berhasil — Retry'
                : 'Belum Tercetak — Retry';

        case 'confirm_completed':
            return driverMode === 'simulation'
                ? 'Konfirmasi Simulasi Berhasil'
                : 'Konfirmasi Sudah Tercetak';
    }
}

/*
|--------------------------------------------------------------------------
| Pending Request Storage
|--------------------------------------------------------------------------
*/

function readPending(
    key: string,
): PendingRecovery | null {

    try {

        const stored =
            sessionStorage.getItem(key);

        if (!stored) {
            return null;
        }

        const value = JSON.parse(
            stored,
        ) as PendingRecovery;

        const payload = value?.payload;

        if (
            !Number.isSafeInteger(value?.job_id)
            || value.job_id < 1
            || !payload
            || typeof payload.request_key !== 'string'
            || ![
                'retry_failed',
                'retry_uncertain',
                'confirm_completed',
            ].includes(payload.action)
            || ![
                'failed',
                'uncertain',
            ].includes(payload.expected_status)
            || !Number.isSafeInteger(
                payload.expected_attempt_number,
            )
            || payload.expected_attempt_number < 1
            || typeof payload.reason !== 'string'
            || payload.reason.length < 3
            || payload.reason.length > 500
            || payload.confirmed !== true
        ) {
            return null;
        }

        return value;

    } catch {
        return null;
    }
}

function writePending(
    key: string,
    pending: PendingRecovery | null,
): void {

    try {

        if (pending === null) {

            sessionStorage.removeItem(key);

        } else {

            sessionStorage.setItem(
                key,
                JSON.stringify(pending),
            );
        }

    } catch {

        /*
         * In-memory protection remains available
         * if browser storage is unavailable.
         */
    }
}

/*
|--------------------------------------------------------------------------
| Recovery Panel
|--------------------------------------------------------------------------
*/

export default function RecoveryPanel({
    captainOrderId,
    destination,
    coNumber,
    recovery,
    refreshing = false,
    onRefresh,
}: Props) {

    const storageKey =
        `we-kitchen:pending-recovery:${recovery.actor_id}:${captainOrderId}:${destination}`;

    const [pending, setPending] =
        useState<PendingRecovery | null>(
            () => readPending(storageKey),
        );

    const [selectedAction, setSelectedAction] =
        useState<RecoveryAction | null>(
            null,
        );

    const [reason, setReason] =
        useState('');

    const [confirmedFor, setConfirmedFor] =
        useState<string | null>(
            null,
        );

    const [submitting, setSubmitting] =
        useState(false);

    const [error, setError] =
        useState('');

    const [success, setSuccess] =
        useState('');

    const [completedAttempt, setCompletedAttempt] =
        useState<string | null>(
            null,
        );

    const inFlightRef =
        useRef(false);

    const attemptKey =
        `${recovery.job_id}:${recovery.status}:${recovery.attempt_number}`;

    const action =
        pending?.payload.action
        ?? (
            recovery.actions.length === 1
                ? recovery.actions[0] ?? null
                : selectedAction
                    && recovery.actions.includes(
                        selectedAction,
                    )
                    ? selectedAction
                    : null
        );

    const confirmationKey =
        `${attemptKey}:${action}`;

    const awaitingRefresh =
        completedAttempt === attemptKey;

    const canSubmit =
        !refreshing
        && !submitting
        && (
            pending !== null
            || (
                recovery.allowed
                && !awaitingRefresh
                && action !== null
                && confirmedFor === confirmationKey
                && reason.trim().length >= 3
                && reason.trim().length <= 500
            )
        );

    function savePending(
        value: PendingRecovery | null,
    ): void {

        setPending(value);

        writePending(
            storageKey,
            value,
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Submit Recovery
    |--------------------------------------------------------------------------
    */

    async function submitRecovery(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {

        event.preventDefault();

        if (
            inFlightRef.current
            || !canSubmit
        ) {
            return;
        }

        let currentRequest = pending;

        if (!currentRequest) {

            const status = recovery.status;

            if (
                recovery.job_id === null
                || recovery.attempt_number === null
                || action === null
                || (
                    status !== 'failed'
                    && status !== 'uncertain'
                )
            ) {
                return;
            }

            currentRequest = {

                job_id: recovery.job_id,

                payload: {

                    request_key: createRequestKey(),

                    action,

                    expected_status: status,

                    expected_attempt_number:
                        recovery.attempt_number,

                    reason: reason.trim(),

                    confirmed: true,
                },
            };
        }

        inFlightRef.current = true;

        setSubmitting(true);
        setError('');
        setSuccess('');

        /*
         * Preserve request key before submission.
         */

        savePending(currentRequest);

        const controller =
            new AbortController();

        const timeout = window.setTimeout(
            () => controller.abort(),
            20000,
        );

        try {

            const result =
                await request<RecoveryResponse>(
                    `/admin/printing/${currentRequest.job_id}/recovery`,
                    {
                        method: 'POST',

                        redirect: 'error',

                        signal: controller.signal,

                        body: JSON.stringify(
                            currentRequest.payload,
                        ),
                    },
                );

            const audit =
                result?.recovery;

            if (
                !audit
                || !Number.isSafeInteger(audit.id)
                || audit.id < 1
                || audit.print_job_id
                !== currentRequest.job_id
                || audit.attempt_number
                !== currentRequest.payload.expected_attempt_number
                || audit.action
                !== currentRequest.payload.action
                || audit.previous_status
                !== currentRequest.payload.expected_status
                || typeof result.replayed !== 'boolean'
            ) {

                throw new Error(
                    'Hasil recovery belum dapat dikonfirmasi.',
                );
            }

            setCompletedAttempt(
                `${currentRequest.job_id}:${currentRequest.payload.expected_status}:${currentRequest.payload.expected_attempt_number}`,
            );

            savePending(null);

            setReason('');

            setSelectedAction(null);

            setConfirmedFor(null);

            setSuccess(
                result.message
                || 'Recovery berhasil tercatat.',
            );

            onRefresh();

        } catch (exception: unknown) {

            if (
                exception instanceof RestoOrderApiError
                && (
                    exception.status === 409
                    || exception.status === 422
                )
            ) {

                savePending(null);

                setConfirmedFor(null);

                setSelectedAction(null);

                setError(
                    exception.message,
                );

                if (exception.status === 409) {
                    onRefresh();
                }

            } else {

                /*
                 * The request may already have been
                 * accepted by the server.
                 */

                setError(
                    'Hasil recovery belum dapat dikonfirmasi. Periksa koneksi, sesi login, lalu lanjutkan permintaan yang sama.',
                );
            }

        } finally {

            window.clearTimeout(timeout);

            inFlightRef.current = false;

            setSubmitting(false);
        }
    }

    if (
        !recovery.visible
        && pending === null
        && !success
        && !error
    ) {
        return null;
    }

    return (
        <section className="pm-panel pm-reprint-panel">

            <div className="pm-panel-header">

                <div className="pm-panel-title">

                    <div className="pm-panel-icon">
                        <ShieldCheck size={21} />
                    </div>

                    <div>
                        <h3>Pemulihan Pencetakan</h3>

                        <p>
                            Recovery print job oleh Admin
                        </p>
                    </div>

                </div>

                {recovery.visible && (
                    <span
                        className={
                            recovery.status === 'failed'
                                ? 'pm-status pm-status--red'
                                : 'pm-status pm-status--amber'
                        }
                    >
                        <span className="pm-status-dot" />

                        {recovery.status === 'failed'
                            ? 'Gagal'
                            : 'Belum Terkonfirmasi'}
                    </span>
                )}

            </div>

            <div className="pm-reprint-body">

                {success && (
                    <div
                        className="pm-reprint-notice pm-reprint-notice--success"
                        role="status"
                    >
                        <CheckCircle2 size={19} />

                        <p>{success}</p>
                    </div>
                )}

                {error && (
                    <div
                        className="pm-error"
                        role="alert"
                    >
                        <AlertCircle size={19} />

                        <span>{error}</span>
                    </div>
                )}

                {(recovery.visible || pending) && (
                    <>
                        <div className="pm-reprint-meta">

                            <div>
                                <span>Nomor CO</span>

                                <strong>
                                    {coNumber ?? '—'}
                                </strong>
                            </div>

                            <div>
                                <span>Tujuan Cetak</span>

                                <strong>
                                    {destination.toUpperCase()}
                                </strong>
                            </div>

                            <div>
                                <span>Print Job Recovery</span>

                                <strong>
                                    #{pending?.job_id
                                        ?? recovery.job_id}
                                </strong>
                            </div>

                            <div>
                                <span>Percobaan</span>

                                <strong>
                                    #{pending?.payload.expected_attempt_number
                                        ?? recovery.attempt_number}
                                </strong>
                            </div>

                            <div>
                                <span>Gateway</span>

                                <strong>
                                    {recovery.gateway_id ?? '—'}
                                </strong>
                            </div>

                            <div>
                                <span>Printer</span>

                                <strong>
                                    {recovery.printer_name
                                        ?? recovery.driver_mode
                                        ?? '—'}
                                </strong>
                            </div>

                        </div>

                        {recovery.status === 'uncertain' && (
                            <div className="pm-reprint-notice pm-reprint-notice--warning">

                                <AlertTriangle size={20} />

                                <div>
                                    <strong>
                                        Pemeriksaan wajib dilakukan
                                    </strong>

                                    <ol className="pm-recovery-checklist">
                                        <li>
                                            Nonaktifkan izin claim.
                                        </li>

                                        <li>
                                            Hentikan gateway terkait
                                            dan pastikan tidak ada
                                            dispatch berlangsung.
                                        </li>

                                        <li>
                                            Periksa antrean printer
                                            dan hasil cetak fisik,
                                            atau output simulasi.
                                        </li>
                                    </ol>
                                </div>

                            </div>
                        )}

                        {!recovery.allowed && !pending && (
                            <div className="pm-reprint-notice">

                                <AlertCircle size={19} />

                                <p>
                                    {recovery.reason
                                        ?? 'Recovery belum tersedia.'}
                                </p>

                            </div>
                        )}

                        {pending && (
                            <div className="pm-reprint-notice pm-reprint-notice--warning">

                                <AlertTriangle size={19} />

                                <p>
                                    Terdapat permintaan recovery
                                    yang belum dikonfirmasi.
                                    Lanjutkan permintaan tersebut.
                                </p>

                            </div>
                        )}

                        {(recovery.allowed || pending)
                            && !awaitingRefresh && (
                                <form
                                    className="pm-recovery-form"
                                    onSubmit={submitRecovery}
                                >

                                    {!pending ? (
                                        <fieldset
                                            className="pm-recovery-options"
                                            disabled={
                                                submitting
                                                || refreshing
                                            }
                                        >
                                            <legend>
                                                Pilih tindakan recovery
                                            </legend>

                                            {recovery.actions.map(
                                                availableAction => (

                                                    <label
                                                        key={availableAction}
                                                        className="pm-recovery-option"
                                                    >
                                                        <input
                                                            type="radio"
                                                            name="recovery_action"
                                                            checked={
                                                                action
                                                                === availableAction
                                                            }
                                                            onChange={() => {

                                                                setSelectedAction(
                                                                    availableAction,
                                                                );

                                                                setConfirmedFor(
                                                                    null,
                                                                );
                                                            }}
                                                        />

                                                        <span>
                                                            {actionLabel(
                                                                availableAction,
                                                                recovery.driver_mode,
                                                            )}
                                                        </span>
                                                    </label>

                                                ),
                                            )}
                                        </fieldset>
                                    ) : (
                                        <strong>
                                            {actionLabel(
                                                pending.payload.action,
                                                recovery.driver_mode,
                                            )}
                                        </strong>
                                    )}

                                    <div className="pm-reprint-field">

                                        <label htmlFor="pm-recovery-reason">
                                            Alasan Recovery *
                                        </label>

                                        <textarea
                                            id="pm-recovery-reason"
                                            rows={4}
                                            minLength={3}
                                            maxLength={500}
                                            required
                                            value={
                                                pending?.payload.reason
                                                ?? reason
                                            }
                                            placeholder="Jelaskan hasil pemeriksaan perangkat dan alasan recovery."
                                            disabled={
                                                submitting
                                                || pending !== null
                                            }
                                            onChange={event =>
                                                setReason(
                                                    event.target.value,
                                                )
                                            }
                                        />

                                    </div>

                                    <label className="pm-recovery-confirmation">

                                        <input
                                            type="checkbox"
                                            required
                                            checked={
                                                pending !== null
                                                || confirmedFor
                                                === confirmationKey
                                            }
                                            disabled={
                                                submitting
                                                || pending !== null
                                                || action === null
                                            }
                                            onChange={event =>
                                                setConfirmedFor(
                                                    event.target.checked
                                                        ? confirmationKey
                                                        : null,
                                                )
                                            }
                                        />

                                        <span>
                                            Saya telah memeriksa kondisi
                                            perangkat dan memastikan
                                            tindakan recovery ini aman.
                                        </span>

                                    </label>

                                    <div className="pm-reprint-actions">

                                        <button
                                            type="submit"
                                            className="pm-primary-button"
                                            disabled={!canSubmit}
                                        >
                                            <RefreshCw
                                                size={17}
                                                className={
                                                    submitting
                                                        ? 'pm-spin'
                                                        : ''
                                                }
                                            />

                                            {submitting
                                                ? 'Memproses...'
                                                : pending
                                                    ? 'Lanjutkan Permintaan'
                                                    : 'Konfirmasi Recovery'}
                                        </button>

                                    </div>

                                </form>
                            )}
                    </>
                )}

            </div>

        </section>
    );
}