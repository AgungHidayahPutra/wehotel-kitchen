import {
    History,
    MapPin,
    ArrowRight,
    ArrowLeftRight,
    UserRound,
    Pencil,
    Clock3,
    ChevronLeft,
    ChevronRight,
    CircleX,
    Lock,
} from 'lucide-react';

import type {
    SessionDetailPage,
    SessionLocationEvent,
} from '@/types/session-detail';

/*
|--------------------------------------------------------------------------
| Component Types
|--------------------------------------------------------------------------
*/

interface Props {
    events: SessionDetailPage<SessionLocationEvent>;

    onPage: (url: string | null) => void;
}

/*
|--------------------------------------------------------------------------
| Format Event Time
|--------------------------------------------------------------------------
*/

function formatEventTime(
    value: string,
): string {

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

/*
|--------------------------------------------------------------------------
| Event Presentation
|--------------------------------------------------------------------------
*/

function getEventPresentation(
    eventType: string,
) {

    switch (eventType) {

        case 'opened':

            return {
                icon: MapPin,

                title: 'Sesi dibuka',

                iconClass:
                    'session-history-icon',
            };

        case 'transferred':

            return {
                icon: ArrowLeftRight,

                title: 'Lokasi dipindahkan',

                iconClass:
                    'session-history-icon',
            };

        case 'guest_renamed':

            return {
                icon: Pencil,

                title: 'Identitas tamu diperbarui',

                iconClass:
                    'session-history-icon',
            };

        case 'empty_cancelled':

            return {
                icon: CircleX,

                title: 'Sesi kosong dibatalkan',

                iconClass:
                    'session-history-icon session-history-icon-cancelled',
            };

        case 'closed':

            return {
                icon: Lock,

                title: 'Sesi ditutup',

                iconClass:
                    'session-history-icon session-history-icon-closed',
            };

        default:

            return {
                icon: History,

                title: 'Aktivitas sesi',

                iconClass:
                    'session-history-icon',
            };
    }
}

/*
|--------------------------------------------------------------------------
| Format Historical Location
|--------------------------------------------------------------------------
*/

function formatHistoricalLocation(
    code: string | null,
    name: string | null,
): string {

    const parts = [
        code,
        name,
    ].filter(
        value =>
            typeof value === 'string'
            && value.trim() !== '',
    );

    return parts.length > 0
        ? parts.join(' — ')
        : 'Lokasi tidak tersedia';
}

/*
|--------------------------------------------------------------------------
| Session Location History
|--------------------------------------------------------------------------
*/

export default function SessionLocationHistory({
    events,
    onPage,
}: Props) {

    return (

        <section className="order-panel session-history-panel">

            {/* Panel Header */}

            <div className="order-panel-heading">

                <div>

                    <span className="order-eyebrow">
                        SESSION HISTORY
                    </span>

                    <h2>
                        Riwayat Aktivitas Sesi
                    </h2>

                    <p>
                        Riwayat pembukaan sesi,
                        perpindahan lokasi,
                        perubahan identitas tamu,
                        pembatalan, dan penutupan sesi.
                    </p>

                </div>

                <History
                    size={25}
                    className="session-detail-item-icon"
                />

            </div>

            {/* Empty State */}

            {events.data.length === 0 ? (

                <div className="order-empty">

                    <History size={32} />

                    <strong>
                        Belum ada riwayat aktivitas
                    </strong>

                    <p>
                        Aktivitas sesi akan tercatat
                        di sini.
                    </p>

                </div>

            ) : (

                <div className="session-history-list">

                    {events.data.map(event => {

                        const transferred =
                            event.event_type
                            === 'transferred';

                        const renamed =
                            event.event_type
                            === 'guest_renamed';

                        const cancelled =
                            event.event_type
                            === 'empty_cancelled';

                        const closed =
                            event.event_type
                            === 'closed';

                        const presentation =
                            getEventPresentation(
                                event.event_type,
                            );

                        const Icon =
                            presentation.icon;

                        const historicalLocation =
                            formatHistoricalLocation(
                                event.to_location_code
                                ?? event.from_location_code,

                                event.to_location_name
                                ?? event.from_location_name,
                            );

                        const actorName =
                            event.actor_name
                            || event.actor_username
                            || 'Petugas tidak tersedia';

                        return (

                            <article
                                key={event.id}

                                className="session-history-item"
                            >

                                {/* Event Icon */}

                                <div
                                    className={
                                        presentation.iconClass
                                    }
                                >

                                    <Icon size={21} />

                                </div>

                                {/* Event Content */}

                                <div className="session-history-content">

                                    <strong>
                                        {presentation.title}
                                    </strong>

                                    {/* Empty Session Cancellation */}

                                    {cancelled ? (

                                        <div className="session-history-cancelled">

                                            <strong>
                                                Dibatalkan sebelum
                                                Captain Order dibuat
                                            </strong>

                                            <small>
                                                {historicalLocation}
                                            </small>

                                        </div>

                                    ) : closed ? (

                                        /*
                                        |--------------------------------------------------------------------------
                                        | Normal Session Closure
                                        |--------------------------------------------------------------------------
                                        */

                                        <div className="session-history-closed">

                                            <strong>
                                                Sesi pemesanan telah diakhiri
                                            </strong>

                                            <p>
                                                Seluruh Captain Order
                                                tetap tersimpan.
                                                Sesi tidak dapat menerima
                                                pesanan baru.
                                            </p>

                                            <div className="session-history-closed-location">

                                                <MapPin size={15} />

                                                <span>
                                                    {historicalLocation}
                                                </span>

                                            </div>

                                        </div>

                                    ) : renamed ? (

                                        /*
                                        |--------------------------------------------------------------------------
                                        | Guest Identity Change
                                        |--------------------------------------------------------------------------
                                        */

                                        <div className="guest-history-change">

                                            <div>

                                                <small>
                                                    Nama sebelumnya
                                                </small>

                                                <strong>
                                                    {event.previous_guest_name
                                                        ?? 'Tamu tanpa nama'}
                                                </strong>

                                            </div>

                                            <ArrowRight size={18} />

                                            <div>

                                                <small>
                                                    Nama terbaru
                                                </small>

                                                <strong>
                                                    {event.new_guest_name
                                                        ?? 'Tamu tanpa nama'}
                                                </strong>

                                            </div>

                                        </div>

                                    ) : (

                                        /*
                                        |--------------------------------------------------------------------------
                                        | Opened / Transferred / Other Events
                                        |--------------------------------------------------------------------------
                                        */

                                        <>

                                            <div className="session-history-route">

                                                {transferred && (

                                                    <>

                                                        <span>
                                                            {event.from_location_code
                                                                ?? '—'}
                                                        </span>

                                                        <ArrowRight size={16} />

                                                    </>

                                                )}

                                                <span>
                                                    {event.to_location_code
                                                        ?? '—'}
                                                </span>

                                            </div>

                                            <small>
                                                {event.to_location_name}
                                            </small>

                                        </>

                                    )}

                                    {/* Event Metadata */}

                                    <div className="session-history-meta">

                                        <span>

                                            <Clock3 size={15} />

                                            {formatEventTime(
                                                event.occurred_at,
                                            )}

                                        </span>

                                        <span>

                                            <UserRound size={15} />

                                            {closed
                                                ? `Ditutup oleh ${actorName}`
                                                : cancelled
                                                    ? `Dibatalkan oleh ${actorName}`
                                                    : actorName}

                                        </span>

                                    </div>

                                </div>

                            </article>

                        );

                    })}

                </div>

            )}

            {/* Pagination */}

            {events.last_page > 1 && (

                <div className="order-pagination">

                    <small>

                        {events.from ?? 0}

                        {'–'}

                        {events.to ?? 0}

                        {' dari '}

                        {events.total}

                        {' aktivitas'}

                    </small>

                    <button
                        type="button"

                        className="order-icon-button"

                        aria-label="Riwayat sebelumnya"

                        disabled={!events.prev_page_url}

                        onClick={() =>
                            onPage(
                                events.prev_page_url,
                            )
                        }
                    >

                        <ChevronLeft size={19} />

                    </button>

                    <span>

                        {events.current_page}

                        {' / '}

                        {events.last_page}

                    </span>

                    <button
                        type="button"

                        className="order-icon-button"

                        aria-label="Riwayat berikutnya"

                        disabled={!events.next_page_url}

                        onClick={() =>
                            onPage(
                                events.next_page_url,
                            )
                        }
                    >

                        <ChevronRight size={19} />

                    </button>

                </div>

            )}

        </section>

    );
}