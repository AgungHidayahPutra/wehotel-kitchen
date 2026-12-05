import type {
    ShiftSettingMaster,
    ShiftSettingRow,
} from '@/types/shift-settings';

import type {
    ShiftSchedule,
} from '@/types/shifts';

import {
    DAY_MINUTES,
    windowStart,
    windowEnd,
} from './shiftTime';

export function createSettingRows(
    shifts: ShiftSettingMaster[],
    schedule: ShiftSchedule | null,
): ShiftSettingRow[] {
    return shifts.map(shift => {
        const window = schedule?.windows.find(
            item => item.shift_id === shift.id,
        );

        return {
            id: shift.id,

            code: shift.code,

            name: shift.name,

            enabled: schedule
                ? Boolean(window)
                : shift.is_active,

            start_time: schedule && window
                ? windowStart(schedule, window)
                : '',

            end_time: schedule && window
                ? windowEnd(schedule, window)
                : '',

            is_reporting: window?.is_reporting
                ?? [
                    'MORNING',
                    'EVENING',
                    'NIGHT',
                ].includes(shift.code),
        };
    });
}

export function timeToMinutes(
    time: string,
): number {
    const [hours, minutes] = time
        .split(':')
        .map(Number);

    return hours * 60 + minutes;
}

function addDays(
    date: string,
    days: number,
): string {
    const value = new Date(
        `${date}T00:00:00Z`,
    );

    value.setUTCDate(
        value.getUTCDate() + days,
    );

    return value.toISOString().slice(0, 10);
}

export function minimumEffectiveDate(
    serverNow: string,
    dayStart: string,
    latest: ShiftSchedule | null,
): string {
    let operationalDate = serverNow.slice(0, 10);

    const currentTime = serverNow.slice(11, 16);

    if (
        dayStart
        && currentTime < dayStart
    ) {
        operationalDate = addDays(
            operationalDate,
            -1,
        );
    }

    if (!latest) {
        return operationalDate;
    }

    const nextOperationalDay = addDays(
        operationalDate,
        1,
    );

    const afterLatest = addDays(
        latest.effective_from,
        1,
    );

    return nextOperationalDay > afterLatest
        ? nextOperationalDay
        : afterLatest;
}

export function coverageError(
    rows: ShiftSettingRow[],
    dayStart: string,
): string | null {
    if (!dayStart) {
        return 'Tentukan awal hari operasional terlebih dahulu.';
    }

    const active = rows.filter(row => row.enabled);

    if (!active.length) {
        return 'Belum ada shift yang digunakan.';
    }

    if (active.length > 50) {
        return 'Maksimal 50 shift dalam satu konfigurasi.';
    }

    const boundary = timeToMinutes(dayStart);

    const reporting: {
        start: number;
        end: number;
        name: string;
    }[] = [];

    for (const row of active) {
        if (!row.start_time || !row.end_time) {
            return `Jam kerja ${row.name} belum lengkap.`;
        }

        const start = timeToMinutes(row.start_time);

        const end = timeToMinutes(row.end_time);

        const duration = (
            end - start + DAY_MINUTES
        ) % DAY_MINUTES;

        const offset = (
            start - boundary + DAY_MINUTES
        ) % DAY_MINUTES;

        if (duration === 0) {
            return `Jam masuk dan pulang ${row.name} tidak boleh sama.`;
        }

        if (offset + duration > DAY_MINUTES) {
            return `${row.name} melewati batas akhir hari operasional.`;
        }

        if (row.is_reporting) {
            reporting.push({
                start: offset,
                end: offset + duration,
                name: row.name,
            });
        }
    }

    reporting.sort((a, b) => a.start - b.start);

    let cursor = 0;

    for (const row of reporting) {
        if (row.start < cursor) {
            return `Shift utama ${row.name} bertumpang tindih dengan shift utama lain.`;
        }

        if (row.start > cursor) {
            return `Ada waktu yang belum tercakup sebelum shift ${row.name}.`;
        }

        cursor = row.end;
    }

    if (cursor !== DAY_MINUTES) {
        return 'Shift utama harus mencakup seluruh 24 jam.';
    }

    return null;
}

export function settingsFingerprint(
    rows: ShiftSettingRow[],
    dayStart: string,
): string {
    const normalized = rows.map(row => ({
        id: row.id,

        code: row.code.trim().toUpperCase(),

        name: row.name.trim(),

        enabled: row.enabled,

        start_time: row.enabled
            ? row.start_time
            : '',

        end_time: row.enabled
            ? row.end_time
            : '',

        is_reporting: row.enabled
            ? row.is_reporting
            : false,
    }));

    return JSON.stringify({
        day_start: dayStart,

        rows: normalized,
    });
}