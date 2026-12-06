import type {
    RosterData,
    RosterPayload,
    RosterSaveResponse,
} from '@/types/roster';

const BASE_URL = '/admin/shifts/roster';

function csrfHeaders(): Record<string, string> {
    const cookie = document.cookie
        .split('; ')
        .find(item => item.startsWith('XSRF-TOKEN='));

    if (cookie) {
        return {
            'X-XSRF-TOKEN': decodeURIComponent(
                cookie.substring('XSRF-TOKEN='.length),
            ),
        };
    }

    const token = document
        .querySelector<HTMLMetaElement>(
            'meta[name="csrf-token"]',
        )?.content;

    return token
        ? { 'X-CSRF-TOKEN': token }
        : {};
}

async function request<T>(
    url: string,
    options: RequestInit = {},
): Promise<T> {
    const response = await fetch(url, {
        ...options,

        credentials: 'same-origin',

        headers: {
            Accept: 'application/json',

            'Content-Type': 'application/json',

            'X-Requested-With': 'XMLHttpRequest',

            ...csrfHeaders(),
        },
    });

    if (response.status === 419) {
        throw new Error(
            'Sesi telah berakhir. Muat ulang halaman sebelum menyimpan.',
        );
    }

    if (response.status === 401) {
        throw new Error(
            'Silakan login kembali.',
        );
    }

    if (response.status === 403) {
        throw new Error(
            'Anda tidak memiliki izin mengelola jadwal petugas.',
        );
    }

    const contentType =
        response.headers.get('content-type') ?? '';

    if (!contentType.includes('application/json')) {
        throw new Error(
            'Server tidak memberikan respons JSON yang valid. Periksa sesi login dan konfigurasi backend.',
        );
    }

    const body = await response.json();

    if (!response.ok) {
        const errors = body.errors as
            Record<string, string[]> | undefined;

        const messages = errors
            ? Object.values(errors).flat()
            : [];

        throw new Error(
            messages.join(' ')
            || body.message
            || 'Terjadi kesalahan saat memproses jadwal.',
        );
    }

    return body as T;
}

export function getRoster(
    date?: string,
    signal?: AbortSignal,
): Promise<RosterData> {
    const query = date
        ? `?date=${encodeURIComponent(date)}`
        : '';

    return request<RosterData>(
        `${BASE_URL}/data${query}`,
        {
            method: 'GET',
            signal,
            cache: 'no-store',
        },
    );
}

export function saveRoster(
    payload: RosterPayload,
): Promise<RosterSaveResponse> {
    return request<RosterSaveResponse>(
        BASE_URL,
        {
            method: 'PUT',
            body: JSON.stringify(payload),
        },
    );
}