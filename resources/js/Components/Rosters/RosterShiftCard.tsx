import {
    Sunrise,
    Sunset,
    Sun,
    Moon,
    Clock3,
    UserRoundPlus,
    Users,
    X,
} from 'lucide-react';

import type {
    ShiftSchedule,
    ShiftWindow,
} from '@/types/shifts';

import type {
    RosterSelection,
} from '@/types/roster';

import {
    windowStart,
    windowEnd,
    crossesMidnight,
} from '@/utils/shiftTime';

interface Props {
    schedule: ShiftSchedule;
    window: ShiftWindow;
    assignments: RosterSelection[];
    eligibleIds: number[];
    editable: boolean;
    onChoose: () => void;
    onRemove: (employeeId: number) => void;
}

const shiftIcons = {
    MORNING: Sunrise,
    EVENING: Sunset,
    MIDDLE: Sun,
    NIGHT: Moon,
};

export default function RosterShiftCard({
    schedule,
    window,
    assignments,
    eligibleIds,
    editable,
    onChoose,
    onRemove,
}: Props) {
    const Icon =
        shiftIcons[
        window.shift_code as keyof typeof shiftIcons
        ] ?? Clock3;

    return (
        <article className="roster-shift-card">
            <header className="roster-shift-heading">
                <div className="roster-shift-icon">
                    <Icon size={24} />
                </div>

                <div className="roster-shift-copy">
                    <h3>{window.shift_name}</h3>

                    <small>
                        {windowStart(schedule, window)}
                        {' – '}
                        {windowEnd(schedule, window)}

                        {crossesMidnight(schedule, window)
                            ? ' (+1)'
                            : ''}
                        {' WIB'}
                    </small>
                </div>

                <span className={`shift-detail-type ${window.is_reporting
                        ? 'main'
                        : 'additional'
                    }`}>
                    {window.is_reporting
                        ? 'Utama'
                        : 'Tambahan'}
                </span>
            </header>

            <div className="roster-shift-count">
                <Users size={16} />

                {assignments.length} petugas terjadwal
            </div>

            <div className="roster-assignment-list">
                {assignments.map(employee => (
                    <div
                        key={employee.employee_id}
                        className="roster-assignment"
                    >
                        <div className="roster-avatar">
                            {employee.employee_name
                                .charAt(0)
                                .toUpperCase()}
                        </div>

                        <div className="roster-assignment-copy">
                            <strong>
                                {employee.employee_name}
                            </strong>

                            <small>
                                {employee.employee_code}
                            </small>

                            {editable
                                && !eligibleIds.includes(
                                    employee.employee_id,
                                )
                                && (
                                    <small className="roster-conflict">
                                        Petugas tidak lagi tersedia
                                    </small>
                                )}
                        </div>

                        {editable && (
                            <button
                                type="button"
                                className="roster-remove"
                                aria-label={
                                    `Hapus ${employee.employee_name} dari ${window.shift_name}`
                                }
                                onClick={() =>
                                    onRemove(employee.employee_id)
                                }
                            >
                                <X size={17} />
                            </button>
                        )}
                    </div>
                ))}

                {!assignments.length && (
                    <div className="roster-empty-assignment">
                        <Users size={23} />

                        <span>
                            Belum ada petugas
                        </span>
                    </div>
                )}
            </div>

            {editable && (
                <button
                    type="button"
                    className="master-button secondary roster-choose"
                    onClick={onChoose}
                >
                    <UserRoundPlus size={18} />

                    Pilih Petugas
                </button>
            )}
        </article>
    );
}