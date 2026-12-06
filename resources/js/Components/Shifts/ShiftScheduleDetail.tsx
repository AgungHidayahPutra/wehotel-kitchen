import {
    Clock3,
    CalendarDays,
    CalendarClock,
    Layers,
    Info,
} from 'lucide-react';

import ShiftDialog from './ShiftDialog';

import ShiftTimeline from './ShiftTimeline';

import type {
    ShiftSchedule,
} from '@/types/shifts';

import {
    formatDate,
    minutesToTime,
    windowStart,
    windowEnd,
    crossesMidnight,
    formatDuration,
} from '@/utils/shiftTime';

interface Props {
    schedule: ShiftSchedule;

    status: {
        label: string;
        style: string;
    };

    onClose: () => void;
}

export default function ShiftScheduleDetail({
    schedule,
    status,
    onClose,
}: Props) {
    const windows = [...schedule.windows].sort(
        (a, b) =>
            a.start_offset_minutes
            - b.start_offset_minutes,
    );

    return (
        <ShiftDialog
            title="Detail Jadwal Shift"
            description={schedule.name}
            wide
            readOnly
            onClose={onClose}
        >
            <div className="shift-detail-summary">
                <div className="shift-detail-info">
                    <CalendarDays size={21} />

                    <div>
                        <small>Berlaku mulai</small>

                        <strong>
                            {formatDate(
                                schedule.effective_from,
                            )}
                        </strong>
                    </div>
                </div>

                <div className="shift-detail-info">
                    <CalendarClock size={21} />

                    <div>
                        <small>Status jadwal</small>

                        <span
                            className={`master-status ${status.style}`}
                        >
                            <i />

                            {status.label}
                        </span>
                    </div>
                </div>

                <div className="shift-detail-info">
                    <Clock3 size={21} />

                    <div>
                        <small>
                            Awal hari operasional
                        </small>

                        <strong>
                            {minutesToTime(
                                schedule.day_start_minutes,
                            )}
                            {' WIB'}
                        </strong>
                    </div>
                </div>

                <div className="shift-detail-info">
                    <Layers size={21} />

                    <div>
                        <small>Jumlah shift</small>

                        <strong>
                            {windows.length} shift
                        </strong>
                    </div>
                </div>
            </div>

            <section className="shift-detail-section">
                <div className="shift-detail-heading">
                    <h3>Rincian Jam Kerja</h3>

                    <p>
                        Daftar shift dalam konfigurasi
                        yang dipilih.
                    </p>
                </div>

                {windows.length > 0 ? (
                    <div className="shift-detail-list">
                        {windows.map(window => (
                            <div
                                key={window.id}
                                className="shift-detail-row"
                            >
                                <div className="shift-detail-row-icon">
                                    <Clock3 size={20} />
                                </div>

                                <div className="shift-detail-identity">
                                    <strong>
                                        {window.shift_name}
                                    </strong>

                                    <small>
                                        {window.shift_code}
                                    </small>

                                    <span
                                        className={`shift-detail-type ${window.is_reporting
                                                ? 'main'
                                                : 'additional'
                                            }`}
                                    >
                                        {window.is_reporting
                                            ? 'Shift utama'
                                            : 'Shift tambahan'}
                                    </span>
                                </div>

                                <div className="shift-detail-hours">
                                    <strong>
                                        {windowStart(
                                            schedule,
                                            window,
                                        )}
                                        {' – '}
                                        {windowEnd(
                                            schedule,
                                            window,
                                        )}

                                        {crossesMidnight(
                                            schedule,
                                            window,
                                        )
                                            ? ' (+1)'
                                            : ''}
                                    </strong>

                                    <small>
                                        {formatDuration(
                                            window.duration_minutes,
                                        )}
                                    </small>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="modern-empty">
                        <strong>
                            Belum ada rentang shift
                        </strong>

                        <p>
                            Konfigurasi ini belum
                            memiliki rincian jam kerja.
                        </p>
                    </div>
                )}
            </section>

            <section className="shift-detail-section">
                <div className="shift-detail-heading">
                    <h3>Timeline Jadwal</h3>

                    <p>
                        Visualisasi jam kerja dalam
                        satu hari operasional.
                    </p>
                </div>

                <div className="shift-detail-timeline">
                    <ShiftTimeline
                        schedule={schedule}
                    />
                </div>
            </section>

            {schedule.notes && (
                <section className="shift-detail-section">
                    <div className="shift-detail-heading">
                        <h3>Catatan Konfigurasi</h3>
                    </div>

                    <p className="shift-detail-notes">
                        {schedule.notes}
                    </p>
                </section>
            )}

            <div className="shift-detail-readonly">
                <Info size={19} />

                <span>
                    Informasi ini merupakan detail
                    konfigurasi yang tersimpan.
                    Tidak ada perubahan data yang
                    dilakukan melalui halaman ini.
                </span>
            </div>
        </ShiftDialog>
    );
}