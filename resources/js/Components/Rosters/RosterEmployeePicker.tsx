import { useState } from 'react';

import {
    Search,
    Check,
    AlertCircle,
    Users,
} from 'lucide-react';

import ShiftDialog from '@/Components/Shifts/ShiftDialog';

import type {
    ShiftSchedule,
    ShiftWindow,
} from '@/types/shifts';

import type {
    RosterEmployee,
    RosterSelection,
} from '@/types/roster';

import {
    windowStart,
    windowEnd,
} from '@/utils/shiftTime';

import {
    employeeConflict,
} from '@/utils/roster';

interface Props {
    schedule: ShiftSchedule;
    window: ShiftWindow;
    employees: RosterEmployee[];
    rows: RosterSelection[];
    onClose: () => void;
    onApply: (rows: RosterSelection[]) => void;
}

export default function RosterEmployeePicker({
    schedule,
    window,
    employees,
    rows,
    onClose,
    onApply,
}: Props) {
    const current = rows.filter(
        row => row.window_id === window.id,
    );

    const [search, setSearch] = useState('');

    const [selected, setSelected] = useState<number[]>(
        () => current.map(row => row.employee_id),
    );

    const available = employees.map(employee => ({
        id: employee.id,
        code: employee.employee_code,
        name: employee.name,
        eligible: true,
    }));

    const unavailable = current
        .filter(row =>
            !employees.some(
                employee => employee.id === row.employee_id,
            ),
        )
        .map(row => ({
            id: row.employee_id,
            code: row.employee_code,
            name: row.employee_name,
            eligible: false,
        }));

    const options = [
        ...available,
        ...unavailable,
    ].sort(
        (a, b) => a.name.localeCompare(b.name, 'id'),
    );

    const keyword = search.trim().toLowerCase();

    const filtered = options.filter(
        employee =>
            `${employee.name} ${employee.code}`
                .toLowerCase()
                .includes(keyword),
    );

    function toggle(id: number) {
        setSelected(previous =>
            previous.includes(id)
                ? previous.filter(item => item !== id)
                : [...previous, id],
        );
    }

    function submit() {
        const next: RosterSelection[] = options
            .filter(employee =>
                selected.includes(employee.id),
            )
            .map(employee => ({
                window_id: window.id,

                employee_id: employee.id,

                employee_code: employee.code,

                employee_name: employee.name,
            }));

        onApply(next);
    }

    return (
        <ShiftDialog
            title={`Pilih Petugas ${window.shift_name}`}
            description={
                `${windowStart(schedule, window)} – ${windowEnd(schedule, window)} WIB`
            }
            submitLabel="Terapkan Petugas"
            onClose={onClose}
            onSubmit={event => {
                event.preventDefault();
                submit();
            }}
        >
            <div className="roster-search">
                <Search size={19} />

                <input
                    type="search"
                    aria-label="Cari petugas"
                    placeholder="Cari nama atau kode petugas..."
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                />
            </div>

            <div className="roster-picker-toolbar">
                <strong>
                    {selected.length} petugas dipilih
                </strong>

                <button
                    type="button"
                    className="master-edit"
                    disabled={!selected.length}
                    onClick={() => setSelected([])}
                >
                    Kosongkan
                </button>
            </div>

            <div className="roster-picker-list">
                {filtered.map(employee => {
                    const checked =
                        selected.includes(employee.id);

                    const conflict = employeeConflict(
                        employee.id,
                        window,
                        rows,
                        schedule.windows,
                    );

                    const blocked =
                        !employee.eligible
                        || Boolean(conflict);

                    return (
                        <button
                            key={employee.id}
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            disabled={blocked && !checked}
                            className={`roster-picker-option ${checked ? 'selected' : ''
                                }`}
                            onClick={() =>
                                toggle(employee.id)
                            }
                        >
                            <div className="roster-avatar">
                                {employee.name
                                    .charAt(0)
                                    .toUpperCase()}
                            </div>

                            <div className="roster-picker-identity">
                                <strong>
                                    {employee.name}
                                </strong>

                                <small>
                                    {employee.code}
                                </small>

                                {!employee.eligible && (
                                    <span className="roster-conflict">
                                        <AlertCircle size={13} />

                                        Tidak lagi memenuhi syarat
                                    </span>
                                )}

                                {conflict && (
                                    <span className="roster-conflict">
                                        <AlertCircle size={13} />

                                        Bentrok dengan {conflict}
                                    </span>
                                )}
                            </div>

                            <span className={`roster-check ${checked ? 'checked' : ''
                                }`}>
                                {checked && (
                                    <Check size={15} />
                                )}
                            </span>
                        </button>
                    );
                })}

                {!filtered.length && (
                    <div className="modern-empty">
                        <div className="empty-icon">
                            <Users size={26} />
                        </div>

                        <strong>
                            Petugas tidak ditemukan
                        </strong>

                        <p>
                            Periksa nama, kode,
                            dan departemen petugas.
                        </p>
                    </div>
                )}
            </div>

            <div className="shift-settings-note">
                Hanya petugas Kitchen aktif yang
                dapat ditambahkan. Petugas tidak
                wajib memiliki akun login.
            </div>
        </ShiftDialog>
    );
}