import '../../../../css/resto-history.css';

import {
    useRef,
    useState,
} from 'react';

import {
    History,
    Users,
    ReceiptText,
} from 'lucide-react';

import SessionHistoryWorkspace
    from './SessionHistoryWorkspace';

import CaptainOrderHistoryWorkspace
    from './CaptainOrderHistoryWorkspace';

import type {
    OrderLocationOption,
} from '@/types/orders';

import type {
    HistoryStaffOptions,
    SessionHistoryItem,
} from '@/types/resto-history';

import CaptainOrderDetailDialog
    from '../Orders/Session/CaptainOrderDetailDialog';

import HistorySessionDetailWorkspace
    from './HistorySessionDetailWorkspace';

interface Props {
    locations: OrderLocationOption[];

    historyStaff: HistoryStaffOptions;
}

type HistoryTab =
    | 'sessions'
    | 'orders';

/*
|--------------------------------------------------------------------------
| Resto History Workspace
|--------------------------------------------------------------------------
*/

export default function RestoHistoryWorkspace({
    locations,
    historyStaff,
}: Props) {
    /*
|--------------------------------------------------------------------------
| History Tab State
|--------------------------------------------------------------------------
*/

    const [activeTab, setActiveTab] =
        useState<HistoryTab>('sessions');

    const [visitedTabs, setVisitedTabs] =
        useState<Record<HistoryTab, boolean>>({
            sessions: true,

            orders: false,
        });

    /*
|--------------------------------------------------------------------------
| Selected History Captain Order
|--------------------------------------------------------------------------
*/

    const [selectedOrder, setSelectedOrder] =
        useState<{
            orderId: number;
            sessionId: number;
        } | null>(null);

    /*
|--------------------------------------------------------------------------
| Selected History Session
|--------------------------------------------------------------------------
*/

    const [selectedSession, setSelectedSession] =
        useState<SessionHistoryItem | null>(null);

    const historyScrollPosition =
        useRef(0);

    /*
    |--------------------------------------------------------------------------
    | Change History Tab
    |--------------------------------------------------------------------------
    */

    function changeHistoryTab(
        tab: HistoryTab,
    ): void {

        if (tab === activeTab) {
            return;
        }

        setSelectedOrder(null);

        setSelectedSession(null);

        setVisitedTabs(previous =>
            previous[tab]
                ? previous
                : {
                    ...previous,

                    [tab]: true,
                },
        );

        setActiveTab(tab);
    }

    function tabClassName(
        tab: HistoryTab,
    ): string {
        return `
            flex min-h-12 items-center
            justify-center gap-2 rounded-xl
            px-3 py-3 text-sm font-semibold
            transition-colors
            ${activeTab === tab
                ? 'bg-[#14263D] text-white'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }
        `;
    }

    /*
|--------------------------------------------------------------------------
| History Session Navigation
|--------------------------------------------------------------------------
*/

    function openSessionDetail(
        session: SessionHistoryItem,
    ): void {

        historyScrollPosition.current =
            window.scrollY;

        setSelectedOrder(null);

        setSelectedSession(session);

        window.requestAnimationFrame(() => {
            window.scrollTo({
                top: 0,
                behavior: 'auto',
            });
        });
    }

    function closeSessionDetail(): void {

        setSelectedOrder(null);

        setSelectedSession(null);

        window.requestAnimationFrame(() => {
            window.scrollTo({
                top: historyScrollPosition.current,
                behavior: 'auto',
            });
        });
    }

    return (
        <div className="w-full min-w-0 space-y-5">

            {/* Page Header */}

            <section className="relative overflow-hidden rounded-2xl bg-[#14263D] p-5 text-white shadow-sm sm:p-7">

                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full border border-white/10"
                />

                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-28 right-16 h-48 w-48 rounded-full bg-[#B38C4D]/10"
                />

                <div className="relative flex items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-semibold tracking-widest text-[#D5B785]">
                            RESTAURANT OPERATIONS
                        </span>

                        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                            Riwayat Pesanan
                        </h1>

                        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
                            Telusuri seluruh sesi tamu,
                            Captain Order, dan aktivitas
                            pemesanan restoran.
                        </p>
                    </div>

                    <div className="hidden h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[#D5B785] sm:flex">
                        <History size={40} />
                    </div>
                </div>
            </section>

            {/* History Navigation */}

            <nav
                aria-label="Jenis riwayat"
                className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
            >
                <button
                    type="button"
                    aria-pressed={activeTab === 'sessions'}
                    onClick={() =>
                        changeHistoryTab('sessions')
                    }
                    className={tabClassName('sessions')}
                >
                    <Users
                        size={19}
                        className={
                            activeTab === 'sessions'
                                ? 'text-[#D5B785]'
                                : 'text-slate-500'
                        }
                    />

                    Riwayat Sesi
                </button>

                <button
                    type="button"
                    aria-pressed={activeTab === 'orders'}
                    onClick={() =>
                        changeHistoryTab('orders')
                    }
                    className={tabClassName('orders')}
                >
                    <ReceiptText
                        size={19}
                        className={
                            activeTab === 'orders'
                                ? 'text-[#D5B785]'
                                : 'text-slate-500'
                        }
                    />

                    Riwayat CO
                </button>
            </nav>

            {/* Session History */}

            {visitedTabs.sessions && (

                <div
                    hidden={
                        activeTab !== 'sessions'
                        || selectedSession !== null
                    }

                    className={
                        activeTab === 'sessions'
                            && selectedSession === null
                            ? 'min-w-0'
                            : 'hidden'
                    }
                >

                    <SessionHistoryWorkspace
                        locations={locations}

                        staff={historyStaff.session_openers}

                        onViewSession={openSessionDetail}
                    />

                </div>

            )}

            {/* History Session Detail */}

            {activeTab === 'sessions'
                && selectedSession !== null
                && (

                    <HistorySessionDetailWorkspace
                        key={selectedSession.id}

                        session={selectedSession}

                        staff={historyStaff.session_openers}

                        onBack={closeSessionDetail}

                        onViewOrder={(
                            orderId,
                            sessionId,
                        ) =>
                            setSelectedOrder({
                                orderId,

                                sessionId,
                            })
                        }
                    />

                )}

            {/* Captain Order History */}

            {visitedTabs.orders && (

                <div
                    hidden={activeTab !== 'orders'}

                    className={
                        activeTab === 'orders'
                            ? 'min-w-0'
                            : 'hidden'
                    }
                >

                    <CaptainOrderHistoryWorkspace
                        locations={locations}

                        staff={historyStaff.co_writers}

                        onViewOrder={order =>
                            setSelectedOrder({
                                orderId: order.id,

                                sessionId:
                                    order.order_session_id,
                            })
                        }
                    />

                </div>

            )}

            {/* Shared Captain Order Detail Dialog */}

            {selectedOrder !== null
                && (
                    activeTab === 'orders'
                    || (
                        activeTab === 'sessions'
                        && selectedSession !== null
                    )
                )
                && (

                    <CaptainOrderDetailDialog
                        key={selectedOrder.orderId}

                        orderId={selectedOrder.orderId}

                        sessionId={selectedOrder.sessionId}

                        onClose={() =>
                            setSelectedOrder(null)
                        }
                    />

                )}
        </div>
    );
}