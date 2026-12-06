import { useState } from 'react';

import {
    Head,
    router,
} from '@inertiajs/react';

import {
    CalendarClock,
    Settings2,
    History,
    Calculator,
    CircleCheck,
    Clock3,
    RefreshCw,
    Users,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import ShiftSettingsPanel
    from '@/Components/Shifts/ShiftSettingsPanel';

import ShiftScheduleHistory
    from '@/Components/Shifts/ShiftScheduleHistory';

import ShiftSimulator
    from '@/Components/Shifts/ShiftSimulator';

import ShiftTimeline
    from '@/Components/Shifts/ShiftTimeline';

import KitchenRosterPanel
    from '@/Components/Rosters/KitchenRosterPanel';

import type {
    ShiftSettingsPageProps,
} from '@/types/shift-settings';

import {
    formatDate,
} from '@/utils/shiftTime';

type Tab =
    | 'settings'
    | 'roster'
    | 'history'
    | 'simulation';

const tabs = [
    {
        id: 'settings',
        label: 'Pengaturan Shift',
        icon: Settings2,
    },

    {
        id: 'roster',
        label: 'Jadwal Petugas',
        icon: Users,
    },

    {
        id: 'history',
        label: 'Riwayat Jadwal',
        icon: History,
    },

    {
        id: 'simulation',
        label: 'Simulasi Shift',
        icon: Calculator,
    },
] as const;

export default function Index(
    props: ShiftSettingsPageProps,
) {
    const [tab, setTab] =
        useState<Tab>('settings');

    const [rosterVisited, setRosterVisited] =
        useState(false);

    const {
        shifts,
        schedules,
        master_signature,
        current_schedule,
        latest_published_schedule,
        current_reporting_shift,
        server_now,
        success,
    } = props;

    function changeTab(nextTab: Tab) {
        if (nextTab === 'roster') {
            setRosterVisited(true);
        }

        setTab(nextTab);
    }

    const cards = [
        {
            label: 'Total Master Shift',

            value: shifts.length,

            icon: Clock3,

            variant: 'total',
        },

        {
            label: 'Shift dalam Jadwal Berlaku',

            value:
                current_schedule?.windows.length ?? 0,

            icon: CircleCheck,

            variant: 'active',
        },

        {
            label: 'Shift Laporan Saat Dimuat',

            value:
                current_reporting_shift?.shift_name
                ?? '—',

            icon: CalendarClock,

            variant: 'total',
        },
    ];

    return (
        <KitchenLayout
            title="Manajemen Shift"
            subtitle="Kelola jam kerja dan jadwal petugas Kitchen."
        >
            <Head title="Manajemen Shift" />

            <div className="shift-page">
                <section className="master-overview">
                    <div className="master-overview-icon">
                        <CalendarClock size={29} />
                    </div>

                    <div className="master-overview-copy">
                        <span>
                            KITCHEN OPERATIONS
                        </span>

                        <h2>Manajemen Shift</h2>

                        <p>
                            Pengaturan jam kerja dan
                            penjadwalan petugas Kitchen
                            dalam satu halaman.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="master-button gold"
                        onClick={() => router.reload()}
                    >
                        <RefreshCw size={18} />

                        Perbarui
                    </button>
                </section>

                <div className="people-summary-grid">
                    {cards.map(card => {
                        const Icon = card.icon;

                        return (
                            <article
                                key={card.label}
                                className="panel people-summary-card"
                            >
                                <div
                                    className={`people-summary-icon ${card.variant}`}
                                >
                                    <Icon size={23} />
                                </div>

                                <div>
                                    <span>
                                        {card.label}
                                    </span>

                                    <strong>
                                        {card.value}
                                    </strong>
                                </div>
                            </article>
                        );
                    })}
                </div>

                <div className="shift-current-info">
                    <div>
                        <strong>
                            {current_reporting_shift
                                ? `Tanggal operasional: ${formatDate(
                                    current_reporting_shift.operational_date,
                                )}`
                                : 'Belum ada jadwal yang berlaku'}
                        </strong>

                        <small>
                            Data dimuat pada{' '}

                            {server_now.replace('T', ' ')}

                            {' WIB'}
                        </small>
                    </div>
                </div>

                {success && (
                    <div
                        className="account-success"
                        role="status"
                    >
                        <CircleCheck size={20} />

                        {success}
                    </div>
                )}

                <nav
                    className="master-tabs shift-tabs"
                    aria-label="Navigasi manajemen shift"
                >
                    {tabs.map(item => {
                        const Icon = item.icon;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                className={`master-tab ${tab === item.id
                                        ? 'active'
                                        : ''
                                    }`}
                                aria-pressed={
                                    tab === item.id
                                }
                                onClick={() =>
                                    changeTab(item.id)
                                }
                            >
                                <Icon size={17} />

                                {item.label}
                            </button>
                        );
                    })}
                </nav>

                {/* Pengaturan Shift */}

                <div hidden={tab !== 'settings'}>
                    <ShiftSettingsPanel
                        key={`${master_signature}:${latest_published_schedule?.id ?? 0}`}

                        shifts={shifts}

                        master_signature={
                            master_signature
                        }

                        latest_published_schedule={
                            latest_published_schedule
                        }

                        current_schedule={
                            current_schedule
                        }

                        server_now={server_now}
                    />
                </div>

                {/* Jadwal Petugas Kitchen */}

                {rosterVisited && (
                    <div hidden={tab !== 'roster'}>
                        <KitchenRosterPanel />
                    </div>
                )}

                {/* Riwayat Jadwal */}

                {tab === 'history' && (
                    <div className="shift-schedule-content">
                        {current_schedule && (
                            <>
                                <div className="shift-preview-heading">
                                    <strong>
                                        Jadwal yang sedang berlaku
                                    </strong>
                                </div>

                                <ShiftTimeline
                                    schedule={
                                        current_schedule
                                    }
                                />
                            </>
                        )}

                        <ShiftScheduleHistory
                            schedules={schedules}

                            current={
                                current_reporting_shift
                            }
                        />
                    </div>
                )}

                {/* Simulasi Shift */}

                {tab === 'simulation' && (
                    <ShiftSimulator
                        serverNow={server_now}
                    />
                )}
            </div>
        </KitchenLayout>
    );
}