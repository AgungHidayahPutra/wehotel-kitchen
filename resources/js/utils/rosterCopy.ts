import type {
    RosterData,
    RosterSelection,
} from '@/types/roster';

export interface SkippedAssignment {
    assignmentId: number;
    employeeName: string;
    shiftName: string;
    reason: string;
}

export interface RosterCopyPreview {
    rows: RosterSelection[];
    skipped: SkippedAssignment[];
}

export function buildRosterCopy(
    source: RosterData,
    target: RosterData,
): RosterCopyPreview {
    const rows: RosterSelection[] = [];

    const skipped: SkippedAssignment[] = [];

    const sourceRoster = source.roster;

    const targetSchedule = target.schedule;

    if (!sourceRoster || !targetSchedule) {
        return { rows, skipped };
    }

    const sourceWindows =
        sourceRoster.schedule_version?.windows ?? [];

    const targetWindows =
        targetSchedule.windows;

    const eligibleEmployees = new Map(
        target.employees.map(employee => [
            employee.id,
            employee,
        ]),
    );

    const keys = new Set<string>();

    for (const assignment of sourceRoster.assignments) {
        const sourceWindow = sourceWindows.find(
            window =>
                window.id
                === assignment.shift_schedule_window_id,
        );

        function skip(reason: string) {
            skipped.push({
                assignmentId: assignment.id,

                employeeName:
                    assignment.employee_name,

                shiftName:
                    sourceWindow?.shift_name
                    ?? 'Shift tidak ditemukan',

                reason,
            });
        }

        if (!sourceWindow) {
            skip(
                'Rentang shift sumber tidak ditemukan.',
            );

            continue;
        }

        const candidates = targetWindows.filter(
            window =>
                window.shift_id
                === sourceWindow.shift_id,
        );

        if (candidates.length !== 1) {
            skip(
                candidates.length === 0
                    ? 'Shift tidak tersedia pada tanggal tujuan.'
                    : 'Terdapat lebih dari satu rentang shift tujuan.',
            );

            continue;
        }

        const targetWindow = candidates[0];

        const employee = eligibleEmployees.get(
            assignment.employee_id,
        );

        if (!employee || !employee.is_active) {
            skip(
                'Petugas tidak lagi terdaftar sebagai petugas Kitchen aktif.',
            );

            continue;
        }

        const key =
            `${targetWindow.id}:${employee.id}`;

        if (keys.has(key)) {
            skip(
                'Penempatan petugas sudah tersedia.',
            );

            continue;
        }

        keys.add(key);

        rows.push({
            window_id: targetWindow.id,

            employee_id: employee.id,

            employee_code:
                employee.employee_code,

            employee_name:
                employee.name,
        });
    }

    return { rows, skipped };
}