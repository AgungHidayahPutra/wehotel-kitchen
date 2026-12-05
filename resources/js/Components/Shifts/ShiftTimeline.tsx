import {
    Clock3,
    CircleCheck,
    AlertCircle,
} from 'lucide-react';

import type { ShiftSchedule } from '@/types/shifts';

import {
    DAY_MINUTES,
    minutesToTime,
    windowStart,
    windowEnd,
    crossesMidnight,
    formatDuration,
    formatDate,
    hasCompleteCoverage,
} from '@/utils/shiftTime';

interface Props {
    schedule: ShiftSchedule;
}

export default function ShiftTimeline({
    schedule,
}: Props) {
    const windows = [...schedule.windows].sort(
        (a, b) =>
            Number(b.is_reporting) - Number(a.is_reporting)
            || a.start_offset_minutes - b.start_offset_minutes,
    );

    const complete = hasCompleteCoverage(windows);

    const ticks = [0, 360, 720, 1080, 1440];

    return (
        <article className="panel shift-timeline-panel">
            <div className="shift-section-heading">
                <div>
                    <h2>{schedule.name}</h2>

                    <p>
                        Berlaku mulai{' '}
                        {formatDate(schedule.effective_from)}
                    </p>
                </div>

                <span className={`master-status ${schedule.published_at
                    ? 'active'
                    : 'inactive'
                    }`}>
                    {schedule.published_at
                        ? 'Dipublikasikan'
                        : 'Draft'}
                </span>
            </div>

            <div className="shift-day-start">
                <Clock3 size={19} />

                Awal hari operasional

                <strong>
                    {minutesToTime(schedule.day_start_minutes)} WIB
                </strong>
            </div>

            <div className="shift-timeline-scroll">
                <div className="shift-timeline">
                    <div className="shift-timeline-row">
                        <span />

                        <div className="shift-timeline-axis">
                            {ticks.map(tick => (
                                <span
                                    key={tick}
                                    style={{
                                        left: `${tick / DAY_MINUTES * 100}%`,
                                    }}
                                >
                                    {minutesToTime(
                                        schedule.day_start_minutes + tick,
                                    )}
                                </span>
                            ))}
                        </div>
                    </div>

                    {windows.map((window, index) => (
                        <div
                            className="shift-timeline-row"
                            key={window.id}
                        >
                            <div className="shift-timeline-label">
                                <strong>{window.shift_name}</strong>

                                <small>
                                    {windowStart(schedule, window)}
                                    {' – '}
                                    {windowEnd(schedule, window)}

                                    {crossesMidnight(schedule, window)
                                        ? ' (+1)'
                                        : ''}
                                </small>
                            </div>

                            <div className="shift-timeline-track">
                                <div
                                    className={`shift-timeline-bar ${window.is_reporting
                                        ? `reporting color-${index % 3}`
                                        : 'additional'
                                        }`}
                                    style={{
                                        left: `${window.start_offset_minutes / DAY_MINUTES * 100}%`,

                                        width: `${window.duration_minutes / DAY_MINUTES * 100}%`,
                                    }}
                                    title={`${window.shift_name}: ${formatDuration(window.duration_minutes)}`}
                                >
                                    {formatDuration(window.duration_minutes)}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {!windows.length && (
                <p className="master-hint">
                    Belum ada rentang shift.
                </p>
            )}

            <div className="shift-timeline-legend">
                <span>
                    <i className="reporting-dot" />
                    Shift pelaporan
                </span>

                <span>
                    <i className="additional-dot" />
                    Shift kerja tambahan
                </span>

                <span>+1 = pulang keesokan hari</span>
            </div>

            <div className={`shift-coverage ${complete ? 'complete' : 'incomplete'
                }`}>
                {complete
                    ? <CircleCheck size={20} />
                    : <AlertCircle size={20} />}

                <span>
                    {complete
                        ? 'Cakupan shift pelaporan lengkap: 24 jam tanpa celah.'
                        : 'Cakupan pelaporan belum lengkap atau masih bertumpang tindih.'}
                </span>
            </div>
        </article>
    );
}