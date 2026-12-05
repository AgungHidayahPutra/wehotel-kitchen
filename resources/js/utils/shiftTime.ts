import type {
    ShiftSchedule,
    ShiftWindow,
} from '@/types/shifts';

export const DAY_MINUTES = 1440;

export function minutesToTime(minutes: number): string {
    const normalized =
        ((minutes % DAY_MINUTES) + DAY_MINUTES)
        % DAY_MINUTES;

    const hours = Math.floor(normalized / 60);
    const mins = normalized % 60;

    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function windowStart(
    schedule: ShiftSchedule,
    window: ShiftWindow,
): string {
    return minutesToTime(
        schedule.day_start_minutes
        + window.start_offset_minutes,
    );
}

export function windowEnd(
    schedule: ShiftSchedule,
    window: ShiftWindow,
): string {
    return minutesToTime(
        schedule.day_start_minutes
        + window.start_offset_minutes
        + window.duration_minutes,
    );
}

export function crossesMidnight(
    schedule: ShiftSchedule,
    window: ShiftWindow,
): boolean {
    const start =
        schedule.day_start_minutes
        + window.start_offset_minutes;

    const end = start + window.duration_minutes;

    return Math.floor(end / DAY_MINUTES)
        > Math.floor(start / DAY_MINUTES);
}

export function formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;

    return [
        hours > 0 ? `${hours} jam` : '',
        remainder > 0 ? `${remainder} menit` : '',
    ].filter(Boolean).join(' ') || '0 menit';
}

export function formatDate(value: string): string {
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(
        new Date(`${value.slice(0, 10)}T00:00:00Z`),
    );
}

export function formatDateTime(value: string): string {
    return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
    }).format(new Date(value));
}

export function hasCompleteCoverage(
    windows: ShiftWindow[],
): boolean {
    const reporting = windows
        .filter(window => window.is_reporting)
        .sort(
            (a, b) =>
                a.start_offset_minutes
                - b.start_offset_minutes,
        );

    if (!reporting.length) {
        return false;
    }

    let cursor = 0;

    for (const window of reporting) {
        if (
            window.start_offset_minutes !== cursor
            || window.duration_minutes <= 0
        ) {
            return false;
        }

        cursor += window.duration_minutes;
    }

    return cursor === DAY_MINUTES;
}