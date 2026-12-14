import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    RefreshCw,
    AlertCircle,
    LoaderCircle,
    ShieldCheck,
    ArrowRight,
} from 'lucide-react';

import {
    readPendingRecoveries,
    RECOVERY_LABELS,
} from '@/Services/pendingSessionRecovery';

import {
    fetchRestoSessionDetail,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
} from '@/types/orders';

interface Props {
    username: string;

    disabled?: boolean;

    onOpen: (session: OrderSession) => void;
}

export default function PendingSessionRecoveryPanel({
    username,
    disabled = false,
    onOpen,
}: Props) {
    const [recovery, setRecovery] =
        useState(() =>
            readPendingRecoveries(username),
        );

    const [loadingId, setLoadingId] =
        useState<number | null>(null);

    const [error, setError] =
        useState('');

    const controllerRef =
        useRef<AbortController | null>(
            null,
        );

    /*
    |--------------------------------------------------------------------------
    | Cleanup
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        return () => {
            controllerRef.current?.abort();

            controllerRef.current = null;
        };
    }, []);

    /*
    |--------------------------------------------------------------------------
    | Refresh Recovery List
    |--------------------------------------------------------------------------
    */

    function refreshRecoveries() {
        if (controllerRef.current) {
            return;
        }

        setError('');

        setRecovery(
            readPendingRecoveries(username),
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Open Session Directly
    |--------------------------------------------------------------------------
    */

    async function recoverSession(
        sessionId: number,
    ) {
        if (
            disabled
            || controllerRef.current
        ) {
            return;
        }

        /*
         * Recheck local pending storage.
         */

        const latest =
            readPendingRecoveries(username);

        setRecovery(latest);

        if (
            !latest.items.some(
                item =>
                    item.sessionId === sessionId,
            )
        ) {
            setError(
                latest.error
                || 'Request sementara sudah tidak ditemukan.',
            );

            return;
        }

        const controller =
            new AbortController();

        controllerRef.current =
            controller;

        let timedOut = false;

        const timeout = window.setTimeout(
            () => {
                timedOut = true;

                controller.abort();
            },
            20000,
        );

        setLoadingId(sessionId);

        setError('');

        try {
            const response =
                await fetchRestoSessionDetail(
                    sessionId,

                    '',

                    controller.signal,
                );

            if (controller.signal.aborted) {
                return;
            }

            /*
             * Open the existing session.
             * Do not require status === open.
             */

            onOpen(response.session);

        } catch (exception: unknown) {
            if (
                controllerRef.current
                !== controller
            ) {
                return;
            }

            setError(
                timedOut
                    ? 'Waktu pemuatan sesi habis. Periksa koneksi dan coba lagi.'
                    : exception instanceof Error
                        ? exception.message
                        : 'Sesi belum dapat dimuat. Coba lagi.',
            );

        } finally {
            window.clearTimeout(timeout);

            if (
                controllerRef.current
                === controller
            ) {
                controllerRef.current = null;

                setLoadingId(null);
            }
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Hide Panel When No Pending Requests Exist
    |--------------------------------------------------------------------------
    */

    if (
        recovery.items.length === 0
        && !recovery.error
        && !error
    ) {
        return null;
    }

    return (
        <section className="order-panel pending-recovery-panel">

            <div className="order-panel-heading">
                <div>
                    <span className="order-eyebrow">
                        REQUEST RECOVERY
                    </span>

                    <h2>
                        Pemulihan Request
                    </h2>

                    <p>
                        Selesaikan aktivitas sesi
                        yang belum terkonfirmasi.
                    </p>
                </div>

                <button
                    type="button"

                    className="order-button secondary"

                    disabled={
                        disabled
                        || loadingId !== null
                    }

                    onClick={refreshRecoveries}
                >
                    <RefreshCw size={17} />

                    Periksa Kembali
                </button>
            </div>

            {/* Recovery Information */}

            <div className="order-notice warning">
                <ShieldCheck size={22} />

                <div className="order-notice-content">
                    <strong>
                        Request sebelumnya
                        tetap dipertahankan
                    </strong>

                    <p>
                        Sistem akan menggunakan
                        request yang sama untuk
                        mencegah duplikasi aktivitas
                        dan Captain Order.
                    </p>
                </div>
            </div>

            {/* Storage / Request Errors */}

            {(recovery.error || error) && (
                <div
                    className="order-notice error"

                    role="alert"
                >
                    <AlertCircle size={21} />

                    <div className="order-notice-content">
                        <strong>
                            Pemulihan perlu diperiksa
                        </strong>

                        <p>
                            {recovery.error || error}
                        </p>

                        <p>
                            Jangan menghapus request
                            sementara sebelum hasil
                            aktivitas dipastikan.
                        </p>
                    </div>
                </div>
            )}

            {/* Recovery List */}

            <div className="pending-recovery-grid">
                {recovery.items.map(item => (
                    <article
                        key={item.sessionId}

                        className="pending-recovery-card"
                    >
                        <div className="pending-recovery-card-header">

                            <div className="pending-recovery-icon">
                                <RefreshCw size={23} />
                            </div>

                            <div>
                                <small>
                                    REQUEST TERTUNDA
                                </small>

                                <h3>
                                    ID Sesi #{item.sessionId}
                                </h3>
                            </div>

                        </div>

                        <div className="pending-recovery-types">
                            {item.kinds.map(kind => (
                                <span key={kind}>
                                    {RECOVERY_LABELS[kind]}
                                </span>
                            ))}
                        </div>

                        <p>
                            Buka detail sesi untuk
                            memeriksa dan melanjutkan
                            request sebelumnya.
                        </p>

                        <button
                            type="button"

                            className="order-button primary"

                            disabled={
                                disabled
                                || loadingId !== null
                            }

                            onClick={() =>
                                recoverSession(
                                    item.sessionId,
                                )
                            }
                        >
                            {loadingId === item.sessionId ? (
                                <LoaderCircle
                                    size={18}
                                    className="order-spinner"
                                />
                            ) : (
                                <ArrowRight size={18} />
                            )}

                            {loadingId === item.sessionId
                                ? 'Memuat sesi...'
                                : 'Lanjutkan Pemulihan'}
                        </button>
                    </article>
                ))}
            </div>
        </section>
    );
}