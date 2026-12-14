import {
    useEffect,
    useState,
} from 'react';

import {
    ArrowLeftRight,
    MapPin,
    Search,
    LoaderCircle,
    RefreshCw,
    AlertCircle,
    CircleCheck,
} from 'lucide-react';

import CheckoutDialog
    from '../Cart/CheckoutDialog';

import {
    getLocationOverview,
} from '@/Services/restoOrderApi';

import type {
    OrderSession,
    OrderLocationOverview,
} from '@/types/orders';

import type {
    SessionTransferState,
} from '@/Hooks/useSessionTransfer';

interface Props {
    session: OrderSession;

    transfer: SessionTransferState;

    ready: boolean;

    onClose: () => void;
    onFinished: () => void;
}

export default function TransferLocationDialog({
    session,
    transfer,
    ready,
    onClose,
    onFinished,
}: Props) {
    const [locations, setLocations] =
        useState<OrderLocationOverview[]>([]);

    const [search, setSearch] =
        useState('');

    const [selectedId, setSelectedId] =
        useState<number | null>(null);

    const [confirmed, setConfirmed] =
        useState(false);

    const [loading, setLoading] =
        useState(true);

    const [loadError, setLoadError] =
        useState('');

    const [revision, setRevision] =
        useState(0);

    const hasPending =
        Boolean(transfer.pending);

    useEffect(() => {
        if (hasPending) return;

        const controller =
            new AbortController();

        setLoading(true);
        setLoadError('');

        getLocationOverview(controller.signal)
            .then(response => {
                if (!controller.signal.aborted) {
                    setLocations(response.data);
                }
            })
            .catch((exception: unknown) => {
                if (controller.signal.aborted) {
                    return;
                }

                setLoadError(
                    exception instanceof Error
                        ? exception.message
                        : 'Lokasi gagal dimuat.',
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();

    }, [revision, hasPending]);

    const availableLocations =
        locations.filter(location =>
            location.id !== session.current_location_id
        );

    const keyword =
        search.trim().toLowerCase();

    const filteredLocations =
        availableLocations
            .filter(location =>
                !keyword
                || location.name.toLowerCase().includes(keyword)
                || location.code.toLowerCase().includes(keyword)
            )
            .sort((a, b) =>
                a.code.localeCompare(
                    b.code,
                    'id',
                    { numeric: true },
                )
            );

    const destination =
        availableLocations.find(
            location => location.id === selectedId,
        ) ?? null;

    function chooseLocation(
        location: OrderLocationOverview,
    ) {
        if (
            transfer.busy
            || transfer.pending
        ) {
            return;
        }

        setSelectedId(location.id);
        setConfirmed(false);
    }

    function close() {
        if (!transfer.busy) {
            onClose();
        }
    }

    const canSubmit =
        !transfer.busy
        && !transfer.storageError
        && (
            hasPending
            || (
                ready
                && session.status === 'open'
                && Boolean(session.latest_event_id)
                && !loading
                && !loadError
                && destination !== null
                && confirmed
            )
        );

    async function submit() {
        if (!canSubmit) return;

        const result =
            await transfer.submit(
                session,
                destination,
            );

        if (
            result === 'success'
            || result === 'rejected'
        ) {
            onFinished();
        }
    }

    return (
        <CheckoutDialog
            title="Pindah Lokasi Tamu"

            subtitle={
                `${session.guest_name || 'Tamu tanpa nama'} — ${session.session_number}`
            }

            onClose={close}

            footer={
                <>
                    <button
                        type="button"
                        className="checkout-button checkout-button-secondary"
                        disabled={transfer.busy}
                        onClick={close}
                    >
                        {hasPending
                            ? 'Tutup'
                            : 'Batal'}
                    </button>

                    <button
                        type="button"
                        className="checkout-button checkout-button-main"
                        disabled={!canSubmit}
                        onClick={submit}
                    >
                        {transfer.busy ? (
                            <LoaderCircle
                                size={18}
                                className="order-spinner"
                            />
                        ) : hasPending ? (
                            <RefreshCw size={18} />
                        ) : (
                            <ArrowLeftRight size={18} />
                        )}

                        {transfer.busy
                            ? 'Memproses...'
                            : hasPending
                                ? 'Coba Lagi'
                                : 'Konfirmasi Pindah'}
                    </button>
                </>
            }
        >
            {/* Current and Destination Location */}

            <div className="transfer-route">

                <div className="transfer-route-card">
                    <MapPin size={22} />

                    <span>Lokasi asal</span>

                    <strong>
                        {transfer.pending?.from_code
                            ?? session.location.code}
                    </strong>
                </div>

                <ArrowLeftRight
                    size={22}
                    className="transfer-route-arrow"
                />

                <div className="transfer-route-card destination">
                    <MapPin size={22} />

                    <span>Lokasi tujuan</span>

                    <strong>
                        {transfer.pending?.to_code
                            ?? destination?.code
                            ?? '—'}
                    </strong>
                </div>
            </div>

            <div className="checkout-notice">
                <CircleCheck size={21} />

                <div>
                    <strong>
                        Pesanan tetap dipertahankan
                    </strong>

                    <p>
                        Nomor sesi dan seluruh Captain Order
                        sebelumnya tidak berubah.
                        Pesanan berikutnya menggunakan
                        lokasi tujuan.
                    </p>
                </div>
            </div>

            {!hasPending && (
                <>
                    <div className="checkout-section-title">
                        <h3>
                            Pilih Lokasi Tujuan
                        </h3>

                        <small>
                            {availableLocations.length}
                            {' lokasi'}
                        </small>
                    </div>

                    <div className="order-search">
                        <Search size={20} />

                        <input
                            type="search"
                            value={search}
                            placeholder="Cari kamar, meja, atau sofa..."
                            aria-label="Cari lokasi tujuan"
                            onChange={event =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    {loading && (
                        <div className="order-empty">
                            <LoaderCircle
                                size={28}
                                className="order-spinner"
                            />

                            <p>
                                Memuat lokasi aktif...
                            </p>
                        </div>
                    )}

                    {loadError && !loading && (
                        <div className="checkout-notice checkout-notice-warning">
                            <AlertCircle size={21} />

                            <div>
                                <strong>
                                    Lokasi gagal dimuat
                                </strong>

                                <p>
                                    {loadError}
                                </p>

                                <button
                                    type="button"
                                    className="checkout-button checkout-button-secondary"
                                    onClick={() => {
                                        setSelectedId(null);
                                        setConfirmed(false);

                                        setRevision(value => value + 1);
                                    }}
                                >
                                    <RefreshCw size={16} />

                                    Coba Lagi
                                </button>
                            </div>
                        </div>
                    )}

                    {!loading && !loadError && (
                        <div className="transfer-location-grid">
                            {filteredLocations.map(location => {
                                const selected =
                                    selectedId === location.id;

                                return (
                                    <button
                                        key={location.id}
                                        type="button"

                                        className={`transfer-location-card ${selected
                                                ? 'selected'
                                                : ''
                                            }`}

                                        aria-pressed={selected}

                                        disabled={transfer.busy}

                                        onClick={() =>
                                            chooseLocation(location)
                                        }
                                    >
                                        <MapPin size={22} />

                                        <strong>
                                            {location.code}
                                        </strong>

                                        <small>
                                            {location.name}
                                        </small>

                                        <span className={
                                            location.active_sessions_count > 0
                                                ? 'transfer-location-occupied'
                                                : 'transfer-location-empty'
                                        }>
                                            {location.active_sessions_count > 0
                                                ? `${location.active_sessions_count} sesi aktif`
                                                : 'Belum ada sesi'}
                                        </span>

                                        {selected && (
                                            <span className="transfer-location-selected">
                                                <CircleCheck size={14} />

                                                Terpilih
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {!loading
                        && !loadError
                        && filteredLocations.length === 0
                        && (
                            <div className="order-empty">
                                <MapPin size={28} />

                                <strong>
                                    Lokasi tidak ditemukan
                                </strong>

                                <p>
                                    Coba kata pencarian lain.
                                </p>
                            </div>
                        )}

                    {destination
                        && destination.active_sessions_count > 0
                        && (
                            <div className="checkout-notice checkout-notice-warning">
                                <AlertCircle size={21} />

                                <div>
                                    <strong>
                                        Lokasi tujuan sudah memiliki sesi
                                    </strong>

                                    <p>
                                        {destination.code} memiliki
                                        {' '}
                                        {destination.active_sessions_count}
                                        {' '}
                                        sesi aktif. Sesi tamu ini
                                        tetap terpisah dari sesi lainnya.
                                    </p>
                                </div>
                            </div>
                        )}

                    {destination && (
                        <label className="transfer-confirmation">
                            <input
                                type="checkbox"

                                checked={confirmed}

                                disabled={transfer.busy}

                                onChange={event =>
                                    setConfirmed(
                                        event.target.checked,
                                    )
                                }
                            />

                            <span>
                                Saya memastikan lokasi tujuan
                                sudah benar dan tidak ada
                                pengiriman CO yang belum
                                terkonfirmasi.
                            </span>
                        </label>
                    )}
                </>
            )}

            {hasPending && (
                <div className="checkout-notice checkout-notice-warning">
                    <AlertCircle size={22} />

                    <div>
                        <strong>
                            Perpindahan belum selesai
                            dikonfirmasi
                        </strong>

                        <p>
                            Sistem mempertahankan request
                            yang sama. Periksa koneksi,
                            kemudian tekan Coba Lagi.
                        </p>
                    </div>
                </div>
            )}

            {(transfer.error || transfer.storageError) && (
                <div
                    className="checkout-notice checkout-notice-warning"
                    role="alert"
                >
                    <AlertCircle size={21} />

                    <div>
                        <strong>
                            Perpindahan perlu diperiksa
                        </strong>

                        <p>
                            {transfer.error
                                || transfer.storageError}
                        </p>
                    </div>
                </div>
            )}
        </CheckoutDialog>
    );
}