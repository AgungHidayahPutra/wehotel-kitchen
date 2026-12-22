import type {
    KitchenReleaseRosterStatus,
} from '@/types/kitchen-food-releases';

/*
|--------------------------------------------------------------------------
| Date Formatting
|--------------------------------------------------------------------------
*/

export function formatOperationalDate(
    value: string | null,
): string {

    if (!value) {
        return '—';
    }

    const date = new Date(
        `${value}T00:00:00+07:00`,
    );

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleDateString(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',

            day: '2-digit',

            month: 'short',

            year: 'numeric',
        },
    );
}

export function formatReleaseDateTime(
    value: string | null,
): string {

    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return date.toLocaleString(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',

            day: '2-digit',

            month: 'short',

            year: 'numeric',

            hour: '2-digit',

            minute: '2-digit',

            second: '2-digit',

            hour12: false,
        },
    ) + ' WIB';
}

/*
|--------------------------------------------------------------------------
| Historical Roster Presentation
|--------------------------------------------------------------------------
*/

export const rosterLabels:
    Record<KitchenReleaseRosterStatus, string> = {

    ready: 'Roster Tersedia',

    missing: 'Roster Belum Tersedia',

    requires_review: 'Roster Perlu Ditinjau',

    unknown: 'Roster Tidak Diketahui',
};