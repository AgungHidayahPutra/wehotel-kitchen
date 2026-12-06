import type {
    ShiftSchedule,
    ShiftWindow,
} from '@/types/shifts';

import type {
    RosterData,
    RosterAssignment,
    RosterSelection,
} from '@/types/roster';

export function moveDate(
    date: string,
    amount: number,
): string {
    const value = new Date(
        `${date}T00:00:00Z`,
    );

    value.setUTCDate(
        value.getUTCDate() + amount,
    );

    return value.toISOString().slice(0, 10);
}

export function formatRosterDate(
    date: string,
): string {
    return new Intl.DateTimeFormat(
        'id-ID',
        {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
        },
    ).format(
        new Date(`${date}T00:00:00Z`),
    );
}

export function orderedWindows(
    schedule: ShiftSchedule,
): ShiftWindow[] {
    return [...schedule.windows].sort(
        (a, b) =>
            a.start_offset_minutes
            - b.start_offset_minutes
            || a.id - b.id,
    );
}

export function getDisplaySchedule(
    data: RosterData,
): ShiftSchedule | null {
    if (
        !data.can_edit
        && data.roster
    ) {
        return data.roster.schedule_version;
    }

    return data.schedule
        ?? data.roster?.schedule_version
        ?? null;
}

export function createRosterDraft(
    data: RosterData,
): {
    rows: RosterSelection[];
    unmatched: RosterAssignment[];
} {
    const schedule = getDisplaySchedule(data);

    const roster = data.roster;

    const rows: RosterSelection[] = [];

    const unmatched: RosterAssignment[] = [];

    if (!roster) {
        return { rows, unmatched };
    }

    const previousWindows =
        roster.schedule_version?.windows ?? [];

    for (const assignment of roster.assignments) {
        let window = schedule?.windows.find(
            item =>
                item.id
                === assignment.shift_schedule_window_id,
        );

        if (!window && data.requires_review) {
            const oldWindow = previousWindows.find(
                item =>
                    item.id
                    === assignment.shift_schedule_window_id,
            );

            if (oldWindow) {
                window = schedule?.windows.find(
                    item =>
                        item.shift_id
                        === oldWindow.shift_id,
                );
            }
        }

        if (!window) {
            unmatched.push(assignment);

            continue;
        }

        rows.push({
            window_id: window.id,

            employee_id: assignment.employee_id,

            employee_code: assignment.employee_code,

            employee_name: assignment.employee_name,
        });
    }

    return { rows, unmatched };
}

export function rosterFingerprint(
    rows: RosterSelection[],
): string {
    return rows
        .map(row =>
            `${row.window_id}:${row.employee_id}`,
        )
        .sort()
        .join('|');
}

export function windowsOverlap(
    first: ShiftWindow,
    second: ShiftWindow,
): boolean {
    const firstEnd =
        first.start_offset_minutes
        + first.duration_minutes;

    const secondEnd =
        second.start_offset_minutes
        + second.duration_minutes;

    return (
        first.start_offset_minutes < secondEnd
        && second.start_offset_minutes < firstEnd
    );
}

export function employeeConflict(
    employeeId: number,
    target: ShiftWindow,
    rows: RosterSelection[],
    windows: ShiftWindow[],
): string | null {
    for (const row of rows) {
        if (
            row.employee_id !== employeeId
            || row.window_id === target.id
        ) {
            continue;
        }

        const existing = windows.find(
            window => window.id === row.window_id,
        );

        if (
            existing
            && windowsOverlap(target, existing)
        ) {
            return existing.shift_name;
        }
    }

    return null;
}

export function rosterValidationError(
    data: RosterData,
    rows: RosterSelection[],
): string | null {
    if (!data.can_edit) {
        return null;
    }

    if (!data.schedule) {
        return 'Belum ada konfigurasi shift.';
    }

    if (rows.length > 500) {
        return 'Maksimal 500 penempatan petugas dalam satu roster.';
    }

    const validEmployees = new Set(
        data.employees.map(employee => employee.id),
    );

    const keys = new Set<string>();

    for (const row of rows) {
        const key =
            `${row.window_id}:${row.employee_id}`;

        if (keys.has(key)) {
            return `${row.employee_name} terdaftar dua kali pada shift yang sama.`;
        }

        keys.add(key);

        if (!validEmployees.has(row.employee_id)) {
            return `${row.employee_name} sudah tidak memenuhi syarat sebagai petugas Kitchen aktif. Hapus penempatannya sebelum menyimpan.`;
        }

        const window = data.schedule.windows.find(
            item => item.id === row.window_id,
        );

        if (!window) {
            return 'Terdapat shift yang tidak sesuai konfigurasi.';
        }

        const conflict = employeeConflict(
            row.employee_id,
            window,
            rows,
            data.schedule.windows,
        );

        if (conflict) {
            return `${row.employee_name} memiliki jadwal bertabrakan antara ${window.shift_name} dan ${conflict}.`;
        }
    }

    return null;
}