import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    Search,
    MapPin,
    BedDouble,
    Armchair,
    Sofa,
    Users,
    UserRound,
    Plus,
    ReceiptText,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    AlertCircle,
    LoaderCircle,
    ArrowRight,
    Clock3,
    LayoutGrid,
    Layers,
} from 'lucide-react';

import CreateSessionDialog
    from './CreateSessionDialog';

import SessionDetailWorkspace
    from './Session/SessionDetailWorkspace';

import PendingSessionRecoveryPanel
    from './PendingSessionRecoveryPanel';

import {
    getLocationOverview,
    getOrderSessions,
    createOrderSession,
    createRequestKey,
    readPendingSession,
    storePendingSession,
    clearPendingSession,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

import type {
    OrderLocationOption,
    OrderLocationOverview,
    OrderLocationCategory,
    OrderSessionPage,
    OrderSession,
    PendingSessionRequest,
} from '@/types/orders';

interface Props {
    locations: OrderLocationOption[];
    username: string;
}

type LocationCard = OrderLocationOption & {
    category: OrderLocationCategory | null;
    active_sessions_count: number | null;
};

/*
|--------------------------------------------------------------------------
| Location Helpers
|--------------------------------------------------------------------------
*/

function locationIcon(location: LocationCard) {
    const category =
        location.category?.code.toUpperCase() ?? '';

    const name = location.name.toLowerCase();

    if (
        category === 'ROOM'
        || name.includes('room')
        || name.includes('kamar')
        || /^R\d/i.test(location.code)
    ) {
        return BedDouble;
    }

    if (
        category === 'SOFA'
        || name.includes('sofa')
    ) {
        return Sofa;
    }

    if (
        category === 'TABLE'
        || name.includes('table')
        || name.includes('meja')
        || /^T\d/i.test(location.code)
    ) {
        return Armchair;
    }

    return MapPin;
}

function formatOpenedAt(value: string): string {
    return new Intl.DateTimeFormat(
        'id-ID',
        {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Jakarta',
        },
    ).format(new Date(value));
}

function scrollToPanel(
    element: HTMLElement | null,
) {
    if (!element) return;

    const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
    ).matches;

    element.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
    });
}

export default function OrderSessionWorkspace({
    locations,
    username,
}: Props) {
    /*
    |--------------------------------------------------------------------------
    | Workspace State
    |--------------------------------------------------------------------------
    */

    const [search, setSearch] = useState('');

    const [categoryFilter, setCategoryFilter] =
        useState('all');

    const [locationId, setLocationId] =
        useState<number | null>(null);

    const [selectedSessionId, setSelectedSessionId] =
        useState<number | null>(null);

    const [overview, setOverview] =
        useState<OrderLocationOverview[] | null>(null);

    const [overviewLoading, setOverviewLoading] =
        useState(true);

    const [overviewError, setOverviewError] =
        useState('');

    const [page, setPage] = useState(1);

    const [revision, setRevision] = useState(0);

    const [result, setResult] =
        useState<OrderSessionPage | null>(null);

    const [loading, setLoading] = useState(false);

    const [loadError, setLoadError] = useState('');

    const [success, setSuccess] = useState('');

    const [submitError, setSubmitError] =
        useState('');

    const [saving, setSaving] = useState(false);

    const savingRef = useRef(false);

    const sessionPanelRef =
        useRef<HTMLElement>(null);

    const [dialogLocation, setDialogLocation] =
        useState<OrderLocationOption | null>(null);

    const [recoverySession, setRecoverySession] =
        useState<OrderSession | null>(null);

    /*
    |--------------------------------------------------------------------------
    | Recover Pending Request
    |--------------------------------------------------------------------------
    */

    const [initialStorage] = useState(() => {
        try {
            return {
                pending: readPendingSession(username),
                error: '',
            };
        } catch {
            return {
                pending: null,

                error:
                    'Request sementara tidak dapat dibaca. Pembuatan sesi dinonaktifkan untuk mencegah sesi ganda.',
            };
        }
    });

    const [pending, setPending] =
        useState<PendingSessionRequest | null>(
            initialStorage.pending,
        );

    /*
    |--------------------------------------------------------------------------
    | Location Data
    |--------------------------------------------------------------------------
    */

    const allLocations: LocationCard[] =
        overview ?? locations.map(location => ({
            ...location,

            category: null,

            active_sessions_count: null,
        }));

    const overviewReady =
        overview !== null
        && !overviewLoading
        && !overviewError;

    const totalSessions = allLocations.reduce(
        (total, location) =>
            total + (location.active_sessions_count ?? 0),
        0,
    );

    const occupiedLocations = allLocations.filter(
        location =>
            (location.active_sessions_count ?? 0) > 0,
    ).length;

    const categories = Array.from(
        new Map(
            allLocations
                .filter(location => location.category !== null)
                .map(location => [
                    location.category!.id,
                    location.category!,
                ]),
        ).values(),
    ).sort((a, b) =>
        a.name.localeCompare(b.name, 'id'),
    );

    const selectedLocation =
        allLocations.find(
            location => location.id === locationId,
        ) ?? null;

    const activeLocationId =
        selectedLocation?.id ?? null;

    const selectedSession =
        result?.data.find(
            session => session.id === selectedSessionId,
        ) ?? null;

    const keyword = search.trim().toLowerCase();

    const filteredLocations = allLocations
        .filter(location => {
            const matchesSearch =
                !keyword
                || location.name.toLowerCase().includes(keyword)
                || location.code.toLowerCase().includes(keyword)
                || Boolean(
                    location.category?.name
                        .toLowerCase()
                        .includes(keyword),
                );

            const matchesCategory =
                categoryFilter === 'all'

                || (
                    categoryFilter === 'active'
                    && (location.active_sessions_count ?? 0) > 0
                )

                || categoryFilter
                === `category-${location.category?.id}`;

            return matchesSearch && matchesCategory;
        })
        .sort((a, b) =>
            a.code.localeCompare(
                b.code,
                'id',
                {
                    numeric: true,
                    sensitivity: 'base',
                },
            ),
        );

    /*
    |--------------------------------------------------------------------------
    | Load Location Overview
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        const controller = new AbortController();

        setOverviewLoading(true);

        setOverviewError('');

        getLocationOverview(controller.signal)
            .then(response => {
                if (!controller.signal.aborted) {
                    setOverview(response.data);
                }
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;

                setOverviewError(
                    error instanceof Error
                        ? error.message
                        : 'Gagal memuat ringkasan lokasi.',
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setOverviewLoading(false);
                }
            });

        return () => controller.abort();

    }, [revision]);

    /*
    |--------------------------------------------------------------------------
    | Load Active Sessions
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        if (activeLocationId === null) {
            setResult(null);
            setLoading(false);
            setLoadError('');

            return;
        }

        const controller = new AbortController();

        setResult(null);
        setLoadError('');
        setLoading(true);

        getOrderSessions(
            activeLocationId,
            page,
            controller.signal,
        )
            .then(data => {
                if (controller.signal.aborted) return;

                if (page > data.last_page) {
                    setPage(data.last_page);
                    return;
                }

                setResult(data);
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;

                setLoadError(
                    error instanceof Error
                        ? error.message
                        : 'Gagal memuat sesi pesanan.',
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();

    }, [
        activeLocationId,
        page,
        revision,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Workspace Actions
    |--------------------------------------------------------------------------
    */

    function chooseLocation(location: LocationCard) {
        if (savingRef.current) return;

        if (locationId !== location.id) {
            setResult(null);
            setLoadError('');
            setLoading(true);
            setSuccess('');
            setSelectedSessionId(null);
            setPage(1);
            setLocationId(location.id);
        }

        window.requestAnimationFrame(() => {
            scrollToPanel(sessionPanelRef.current);
        });
    }

    function refreshWorkspace() {
        setOverviewLoading(true);
        setOverviewError('');
        setResult(null);
        setLoadError('');
        setLoading(activeLocationId !== null);

        setRevision(value => value + 1);
    }

    function changePage(nextPage: number) {
        if (
            !result
            || loading
            || nextPage < 1
            || nextPage > result.last_page
            || nextPage === page
        ) {
            return;
        }

        setResult(null);
        setLoadError('');
        setLoading(true);
        setSelectedSessionId(null);

        setPage(nextPage);
    }

    function chooseSession(session: OrderSession) {
        if (
            session.status !== 'open'
            || session.current_location_id !== activeLocationId
        ) {
            return;
        }

        setSelectedSessionId(session.id);
    }

    /*
|--------------------------------------------------------------------------
| Open Recovery Session
|--------------------------------------------------------------------------
*/

    function openRecoverySession(
        session: OrderSession,
    ) {
        if (
            savingRef.current
            || dialogLocation
        ) {
            return;
        }

        setSelectedSessionId(null);

        setLocationId(
            session.current_location_id,
        );

        setPage(1);

        setRecoverySession(session);
    }

    function returnToSessions() {
        setRecoverySession(null);

        setSelectedSessionId(null);

        refreshWorkspace();

        window.requestAnimationFrame(() => {
            scrollToPanel(sessionPanelRef.current);
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Session Modal
    |--------------------------------------------------------------------------
    */

    function openCreateDialog() {
        if (
            !selectedLocation
            || pending
            || savingRef.current
            || initialStorage.error
            || !overviewReady
        ) {
            return;
        }

        setSubmitError('');

        setDialogLocation(selectedLocation);
    }

    function resumePendingRequest() {
        if (!pending || savingRef.current) return;

        setSubmitError('');

        setDialogLocation(pending.location);
    }

    function closeDialog() {
        if (savingRef.current) return;

        setDialogLocation(null);

        setSubmitError('');
    }

    /*
    |--------------------------------------------------------------------------
    | Submit New Session
    |--------------------------------------------------------------------------
    */

    async function submitSession(guestName: string) {
        if (
            !dialogLocation
            || savingRef.current
            || initialStorage.error
        ) {
            return;
        }

        savingRef.current = true;

        setSaving(true);
        setSubmitError('');

        try {
            let attempt = pending;

            if (!attempt) {
                attempt = {
                    location: dialogLocation,

                    payload: {
                        location_id: dialogLocation.id,

                        guest_name: guestName.trim() || null,

                        request_key: createRequestKey(),
                    },
                };

                storePendingSession(username, attempt);

                setPending(attempt);
            }

            const response = await createOrderSession(
                attempt.payload,
            );

            /*
             * Refresh counters even if storage cleanup
             * cannot be completed.
             */

            setOverviewLoading(true);

            setRevision(value => value + 1);

            try {
                clearPendingSession(username);
            } catch {
                setSubmitError(
                    `Sesi ${response.session.session_number} sudah tersimpan, tetapi request sementara belum dapat dibersihkan. Kirim ulang request yang sama tetap aman.`,
                );

                return;
            }

            setPending(null);
            setDialogLocation(null);
            setSubmitError('');

            setResult(null);
            setPage(1);

            setLocationId(
                response.session.current_location_id,
            );

            setSelectedSessionId(
                response.session.id,
            );

            setLoading(true);

            setSuccess(
                `${response.message} ${response.session.session_number}.`,
            );

        } catch (error: unknown) {
            if (
                error instanceof RestoOrderApiError
                && error.status === 422
            ) {
                try {
                    clearPendingSession(username);

                    setPending(null);

                    setSubmitError(error.message);

                } catch {
                    setSubmitError(
                        'Request sementara tidak dapat dibersihkan. Muat ulang halaman sebelum melanjutkan.',
                    );
                }

                return;
            }

            setSubmitError(
                error instanceof Error
                    ? `${error.message} Gunakan Kirim Ulang apabila request sebelumnya belum dikonfirmasi.`
                    : 'Hasil penyimpanan belum diketahui. Coba kirim ulang request.',
            );

        } finally {
            savingRef.current = false;

            setSaving(false);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Render Workspace
    |--------------------------------------------------------------------------
    */

    /*
|--------------------------------------------------------------------------
| Render Selected or Recovered Session
|--------------------------------------------------------------------------
*/

    const displayedSession =
        recoverySession ?? selectedSession;

    if (displayedSession) {
        return (
            <SessionDetailWorkspace
                key={`${username}:${displayedSession.id}`}

                session={displayedSession}

                username={username}

                onBack={returnToSessions}
            />
        );
    }

    return (
        <div className="resto-order-workspace">

            <div className="mobile-page-heading">
                <div className="eyebrow">
                    RESTAURANT OPERATIONS
                </div>

                <h1>Pesanan Aktif</h1>

                <p>
                    Pilih lokasi dan kelola sesi
                    pesanan tamu.
                </p>
            </div>

            {/* Pending Session Recovery */}

            <PendingSessionRecoveryPanel
                key={username}

                username={username}

                disabled={
                    saving
                    || Boolean(dialogLocation)
                }

                onOpen={openRecoverySession}
            />

            {/* Overview Cards */}

            <div className="order-overview-grid">
                <article className="order-overview-card">
                    <div className="order-overview-icon">
                        <MapPin size={23} />
                    </div>

                    <div>
                        <span>Total lokasi</span>

                        <strong>
                            {overviewReady
                                ? allLocations.length
                                : '—'}
                        </strong>
                    </div>
                </article>

                <article className="order-overview-card">
                    <div className="order-overview-icon green">
                        <Layers size={23} />
                    </div>

                    <div>
                        <span>Lokasi dengan sesi</span>

                        <strong>
                            {overviewReady
                                ? occupiedLocations
                                : '—'}
                        </strong>
                    </div>
                </article>

                <article className="order-overview-card">
                    <div className="order-overview-icon navy">
                        <ReceiptText size={23} />
                    </div>

                    <div>
                        <span>Total sesi aktif</span>

                        <strong>
                            {overviewReady
                                ? totalSessions
                                : '—'}
                        </strong>
                    </div>
                </article>
            </div>

            {/* Location Selection */}

            <section className="order-panel">
                <div className="order-panel-heading">
                    <div>
                        <span className="order-eyebrow">
                            LANGKAH 1
                        </span>

                        <h2>Pilih Lokasi</h2>

                        <p>
                            Tentukan kamar, meja,
                            atau lokasi pemesanan tamu.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="order-button secondary"
                        disabled={overviewLoading || saving}
                        onClick={refreshWorkspace}
                    >
                        <RefreshCw
                            size={17}
                            className={
                                overviewLoading
                                    ? 'order-spinner'
                                    : ''
                            }
                        />

                        Perbarui
                    </button>
                </div>

                <div className="order-search">
                    <Search size={20} />

                    <input
                        type="search"
                        aria-label="Cari lokasi"
                        placeholder="Cari kamar, meja, atau lokasi..."
                        value={search}
                        onChange={event =>
                            setSearch(event.target.value)
                        }
                    />

                    {search && (
                        <button
                            type="button"
                            className="order-text-button"
                            onClick={() => setSearch('')}
                        >
                            Reset
                        </button>
                    )}
                </div>

                {/* Dynamic Category Filters */}

                <div className="order-location-filters">
                    <button
                        type="button"
                        className={`order-filter ${categoryFilter === 'all'
                            ? 'active'
                            : ''
                            }`}
                        aria-pressed={categoryFilter === 'all'}
                        onClick={() => setCategoryFilter('all')}
                    >
                        <LayoutGrid size={15} />

                        Semua
                    </button>

                    {categories.map(category => {
                        const value =
                            `category-${category.id}`;

                        const active =
                            categoryFilter === value;

                        return (
                            <button
                                key={category.id}
                                type="button"
                                className={`order-filter ${active ? 'active' : ''
                                    }`}
                                aria-pressed={active}
                                onClick={() =>
                                    setCategoryFilter(value)
                                }
                            >
                                {category.name}
                            </button>
                        );
                    })}

                    <button
                        type="button"
                        className={`order-filter ${categoryFilter === 'active'
                            ? 'active'
                            : ''
                            }`}
                        aria-pressed={categoryFilter === 'active'}
                        disabled={!overviewReady}
                        onClick={() =>
                            setCategoryFilter('active')
                        }
                    >
                        <span className="order-filter-dot" />

                        Ada sesi aktif
                    </button>
                </div>

                {overviewError && (
                    <div
                        className="order-notice error"
                        role="alert"
                    >
                        <AlertCircle size={20} />

                        <div>
                            {overviewError}

                            <p>
                                Jumlah sesi belum dapat
                                dipastikan. Klik Perbarui
                                untuk mencoba lagi.
                            </p>
                        </div>
                    </div>
                )}

                {overviewLoading && (
                    <div
                        className="order-overview-loading"
                        role="status"
                    >
                        <LoaderCircle
                            size={16}
                            className="order-spinner"
                        />

                        Memperbarui jumlah sesi...
                    </div>
                )}

                <div className="order-location-grid">
                    {filteredLocations.map(location => {
                        const Icon = locationIcon(location);

                        const active =
                            location.id === locationId;

                        const count =
                            location.active_sessions_count ?? 0;

                        return (
                            <button
                                key={location.id}
                                type="button"
                                className={`order-location-card ${active ? 'selected' : ''
                                    }`}
                                aria-pressed={active}
                                disabled={saving}
                                onClick={() =>
                                    chooseLocation(location)
                                }
                            >
                                <div className="order-location-icon">
                                    <Icon size={23} />
                                </div>

                                <strong>
                                    {location.code}
                                </strong>

                                <small>
                                    {location.name}
                                </small>

                                <span
                                    className={`order-location-activity ${overviewReady && count > 0
                                        ? 'has-session'
                                        : 'empty-session'
                                        }`}
                                >
                                    {overviewReady ? (
                                        <>
                                            <span className="activity-dot" />

                                            {count > 0
                                                ? `${count} sesi aktif`
                                                : 'Belum ada sesi'}
                                        </>
                                    ) : (
                                        overviewLoading
                                            ? 'Memuat sesi...'
                                            : 'Sesi belum diketahui'
                                    )}
                                </span>

                                {active && (
                                    <span className="order-location-selected">
                                        <CircleCheck size={14} />

                                        Terpilih
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {!filteredLocations.length && (
                    <div className="order-empty">
                        <MapPin size={28} />

                        <strong>
                            {overviewReady
                                ? 'Lokasi tidak ditemukan'
                                : 'Data belum tersedia'}
                        </strong>

                        <p>
                            Coba ubah filter, kata pencarian,
                            atau perbarui data lokasi.
                        </p>

                        <button
                            type="button"
                            className="order-button secondary"
                            onClick={() => {
                                setSearch('');
                                setCategoryFilter('all');
                            }}
                        >
                            Reset Filter
                        </button>
                    </div>
                )}

                <div className="order-location-caption">
                    Menampilkan {filteredLocations.length}
                    {' dari '}
                    {allLocations.length}
                    {' lokasi'}
                </div>
            </section>

            {/* Recovery Notifications */}

            {initialStorage.error && (
                <div className="order-notice error" role="alert">
                    <AlertCircle size={20} />

                    {initialStorage.error}
                </div>
            )}

            {pending && !dialogLocation && (
                <div className="order-notice warning">
                    <AlertCircle size={21} />

                    <div className="order-notice-content">
                        <strong>
                            Ada request yang belum selesai
                        </strong>

                        <p>
                            Lokasi: {pending.location.code}.
                            Selesaikan request sebelumnya
                            sebelum membuat sesi baru.
                        </p>

                        <button
                            type="button"
                            className="order-button secondary"
                            disabled={saving}
                            onClick={resumePendingRequest}
                        >
                            <RefreshCw size={16} />

                            Lanjutkan Request
                        </button>
                    </div>
                </div>
            )}

            {success && (
                <div className="order-notice success" role="status">
                    <CircleCheck size={21} />

                    {success}
                </div>
            )}

            {/* Session List */}

            <section
                ref={sessionPanelRef}
                className="order-panel order-session-panel"
            >
                {selectedLocation ? (
                    <>
                        <div className="order-panel-heading">
                            <div>
                                <span className="order-eyebrow">
                                    LANGKAH 2
                                </span>

                                <h2>
                                    {selectedLocation.name}
                                    {' — '}
                                    {selectedLocation.code}
                                </h2>

                                <p>
                                    Pilih sesi aktif atau
                                    buat sesi pesanan baru.
                                </p>
                            </div>

                            <div className="order-panel-actions">
                                <button
                                    type="button"
                                    className="order-button secondary"
                                    disabled={
                                        loading
                                        || overviewLoading
                                        || saving
                                    }
                                    onClick={refreshWorkspace}
                                >
                                    <RefreshCw
                                        size={17}
                                        className={
                                            loading
                                                ? 'order-spinner'
                                                : ''
                                        }
                                    />

                                    Perbarui
                                </button>

                                <button
                                    type="button"
                                    className="order-button primary"
                                    disabled={
                                        loading
                                        || saving
                                        || !result
                                        || !overviewReady
                                        || Boolean(pending)
                                        || Boolean(initialStorage.error)
                                    }
                                    onClick={openCreateDialog}
                                >
                                    <Plus size={18} />

                                    Buat Sesi Baru
                                </button>
                            </div>
                        </div>

                        {loading && (
                            <div className="order-empty">
                                <LoaderCircle
                                    size={28}
                                    className="order-spinner"
                                />

                                <p>Memuat sesi pesanan...</p>
                            </div>
                        )}

                        {loadError && (
                            <div className="order-notice error" role="alert">
                                <AlertCircle size={20} />

                                {loadError}
                            </div>
                        )}

                        {!loading && result && (
                            <>
                                <div className="order-session-count">
                                    <Users size={18} />

                                    {result.total}
                                    {' sesi aktif'}
                                </div>

                                <div className="order-session-grid">
                                    {result.data.map(session => {
                                        const selected =
                                            selectedSessionId
                                            === session.id;

                                        return (
                                            <article
                                                key={session.id}
                                                className={`order-session-card ${selected
                                                    ? 'selected'
                                                    : ''
                                                    }`}
                                            >
                                                <div className="order-session-heading">
                                                    <div className="order-session-avatar">
                                                        <UserRound size={22} />
                                                    </div>

                                                    <div className="order-session-identity">
                                                        <h3>
                                                            {session.guest_name
                                                                || 'Tamu tanpa nama'}
                                                        </h3>

                                                        <small>
                                                            {session.session_number}
                                                        </small>
                                                    </div>

                                                    <span className="order-open-status">
                                                        Terbuka
                                                    </span>
                                                </div>

                                                <div className="order-session-time">
                                                    <Clock3 size={15} />

                                                    Dibuka{' '}

                                                    {formatOpenedAt(
                                                        session.opened_at,
                                                    )}

                                                    {' WIB'}
                                                </div>

                                                <div className="order-session-stats">
                                                    <div>
                                                        <small>
                                                            Captain Order
                                                        </small>

                                                        <strong>
                                                            {session.orders_count}
                                                        </strong>
                                                    </div>

                                                    <div>
                                                        <small>
                                                            Qty pesanan
                                                        </small>

                                                        <strong>
                                                            {session.ordered_quantity}
                                                        </strong>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    className={`order-button ${selected
                                                        ? 'selected-button'
                                                        : 'primary'
                                                        }`}
                                                    aria-pressed={selected}
                                                    onClick={() =>
                                                        chooseSession(session)
                                                    }
                                                >
                                                    {selected ? (
                                                        <CircleCheck size={18} />
                                                    ) : (
                                                        <ReceiptText size={18} />
                                                    )}

                                                    Kelola Sesi

                                                    {!selected && (
                                                        <ArrowRight size={17} />
                                                    )}
                                                </button>
                                            </article>
                                        );
                                    })}
                                </div>

                                {result.data.length === 0 && (
                                    <div className="order-empty">
                                        <ReceiptText size={32} />

                                        <strong>
                                            Belum ada sesi pesanan
                                        </strong>

                                        <p>
                                            Buat sesi baru untuk
                                            mulai mencatat pesanan tamu.
                                        </p>
                                    </div>
                                )}

                                {result.last_page > 1 && (
                                    <div className="order-pagination">
                                        <small>
                                            {result.from ?? 0}
                                            {'–'}
                                            {result.to ?? 0}
                                            {' dari '}
                                            {result.total}
                                            {' sesi'}
                                        </small>

                                        <button
                                            type="button"
                                            className="order-icon-button"
                                            aria-label="Halaman sebelumnya"
                                            disabled={page <= 1}
                                            onClick={() =>
                                                changePage(page - 1)
                                            }
                                        >
                                            <ChevronLeft size={19} />
                                        </button>

                                        <span>
                                            {result.current_page}
                                            {' / '}
                                            {result.last_page}
                                        </span>

                                        <button
                                            type="button"
                                            className="order-icon-button"
                                            aria-label="Halaman berikutnya"
                                            disabled={
                                                page >= result.last_page
                                            }
                                            onClick={() =>
                                                changePage(page + 1)
                                            }
                                        >
                                            <ChevronRight size={19} />
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </>
                ) : (
                    <div className="order-empty">
                        <MapPin size={32} />

                        <strong>
                            Pilih lokasi pemesanan
                        </strong>

                        <p>
                            Daftar sesi tamu akan muncul
                            setelah lokasi dipilih.
                        </p>
                    </div>
                )}
            </section>

            {/* Create Session Modal */}

            {dialogLocation && (
                <CreateSessionDialog
                    key={dialogLocation.id}
                    location={dialogLocation}
                    pending={pending}
                    saving={saving}
                    error={submitError}
                    onClose={closeDialog}
                    onSubmit={submitSession}
                />
            )}
        </div>
    );
}