import type {
    OrderSessionPage,
    CreateSessionPayload,
    CreateSessionResponse,
    PendingSessionRequest,
    OrderLocationOverviewResponse,
} from '@/types/orders';

import type {
    OrderMenuFilters,
    OrderMenuPage,
} from '@/types/order-menu';

import type {
    SubmitOrderPayload,
    SubmitOrderResponse,
} from '@/types/order-submit';

import type {
    SessionDetailResponse,
    CaptainOrderDetailResponse,
    TransferSessionPayload,
    TransferSessionResponse,
    UpdateGuestPayload,
    UpdateGuestResponse,
    CancelSessionPayload,
    CancelSessionResponse,
    CloseSessionPayload,
    CloseSessionResponse,
} from '@/types/session-detail';

import type {
    SessionHistoryFilters,
    SessionHistoryPage,
    CaptainOrderHistoryFilters,
    CaptainOrderHistoryPage,
    HistoryDateFilters,
} from '@/types/resto-history';

export class RestoOrderApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly errors: Record<string, string[]> = {},
    ) {
        super(message);

        this.name = 'RestoOrderApiError';
    }
}

function csrfHeaders(): Record<string, string> {
    const cookie = document.cookie
        .split('; ')
        .find(value =>
            value.startsWith('XSRF-TOKEN='),
        );

    if (cookie) {
        return {
            'X-XSRF-TOKEN': decodeURIComponent(
                cookie.slice('XSRF-TOKEN='.length),
            ),
        };
    }

    const token = document
        .querySelector<HTMLMetaElement>(
            'meta[name="csrf-token"]',
        )
        ?.content;

    return token
        ? { 'X-CSRF-TOKEN': token }
        : {};
}

export async function request<T>(
    url: string,
    options: RequestInit = {},
): Promise<T> {
    const headers = new Headers(
        options.headers,
    );

    headers.set(
        'Accept',
        'application/json',
    );

    headers.set(
        'X-Requested-With',
        'XMLHttpRequest',
    );

    const method =
        (options.method ?? 'GET').toUpperCase();

    if (!['GET', 'HEAD'].includes(method)) {
        headers.set(
            'Content-Type',
            'application/json',
        );

        Object.entries(csrfHeaders())
            .forEach(([key, value]) => {
                headers.set(key, value);
            });
    }

    const response = await fetch(url, {
        ...options,

        credentials: 'same-origin',

        cache: 'no-store',

        headers,
    });

    const contentType =
        response.headers.get('content-type') ?? '';

    if (!contentType.includes('application/json')) {
        throw new RestoOrderApiError(
            'Respons server tidak sesuai. Periksa sesi login dan muat ulang halaman.',
            response.status,
        );
    }

    const body = await response.json();

    if (!response.ok) {
        const errors: Record<string, string[]> =
            body.errors ?? {};

        const firstError =
            Object.values(errors).flat()[0];

        const fallback =
            response.status === 419
                ? 'Sesi keamanan kedaluwarsa. Muat ulang halaman.'
                : 'Permintaan tidak dapat diproses.';

        throw new RestoOrderApiError(
            firstError
            ?? body.message
            ?? fallback,

            response.status,

            errors,
        );
    }

    return body as T;
}

export function getLocationOverview(
    signal?: AbortSignal,
): Promise<OrderLocationOverviewResponse> {
    return request<OrderLocationOverviewResponse>(
        '/resto/order-locations/overview',
        { signal },
    );
}

export function getOrderSessions(
    locationId: number,
    page = 1,
    signal?: AbortSignal,
): Promise<OrderSessionPage> {
    const params = new URLSearchParams({
        location_id: String(locationId),
        page: String(page),
    });

    return request<OrderSessionPage>(
        `/resto/order-sessions?${params.toString()}`,
        { signal },
    );
}

export async function createOrderSession(
    payload: CreateSessionPayload,
): Promise<CreateSessionResponse> {
    const controller =
        new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {
        const result =
            await request<CreateSessionResponse>(
                '/resto/order-sessions',
                {
                    method: 'POST',

                    signal: controller.signal,

                    body: JSON.stringify(payload),
                },
            );

        if (
            !result.session
            || !Number.isInteger(result.session.id)
        ) {
            throw new Error(
                'Hasil penyimpanan belum dapat dipastikan.',
            );
        }

        return result;
    } finally {
        window.clearTimeout(timeout);
    }
}

/*
|--------------------------------------------------------------------------
| Request UUID
|--------------------------------------------------------------------------
|
| getRandomValues digunakan agar tetap bekerja
| pada pengujian melalui jaringan lokal HTTP.
|
*/

export function createRequestKey(): string {
    const bytes = new Uint8Array(16);

    crypto.getRandomValues(bytes);

    bytes[6] =
        (bytes[6] & 0x0f) | 0x40;

    bytes[8] =
        (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(
        bytes,
        byte => byte
            .toString(16)
            .padStart(2, '0'),
    ).join('');

    return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20, 32),
    ].join('-');
}

/*
|--------------------------------------------------------------------------
| Pending session request
|--------------------------------------------------------------------------
|
| Simpan request yang belum diketahui hasilnya
| agar refresh halaman tidak menghasilkan UUID baru.
|
*/

function pendingKey(
    username: string,
): string {
    return `we-kitchen:pending-session:${username}`;
}

export function readPendingSession(
    username: string,
): PendingSessionRequest | null {
    const raw = sessionStorage.getItem(
        pendingKey(username),
    );

    if (!raw) {
        return null;
    }

    const value = JSON.parse(raw) as PendingSessionRequest;

    if (
        !value
        || !value.location
        || !value.payload
        || value.location.id !== value.payload.location_id
        || typeof value.payload.request_key !== 'string'
    ) {
        throw new Error(
            'Data request sementara tidak valid.',
        );
    }

    return value;
}

export function storePendingSession(
    username: string,
    pending: PendingSessionRequest,
): void {
    sessionStorage.setItem(
        pendingKey(username),

        JSON.stringify(pending),
    );
}

export function clearPendingSession(
    username: string,
): void {
    sessionStorage.removeItem(
        pendingKey(username),
    );
}

export function getOrderMenu(
    filters: OrderMenuFilters,
    signal?: AbortSignal,
): Promise<OrderMenuPage> {
    const params = new URLSearchParams();

    params.set(
        'page',
        String(filters.page),
    );

    const keyword = filters.q.trim();

    if (keyword !== '') {
        params.set('q', keyword);
    }

    if (filters.item_type !== 'all') {
        params.set(
            'item_type',
            filters.item_type,
        );
    }

    if (filters.category_id !== null) {
        params.set(
            'category_id',
            String(filters.category_id),
        );
    }

    if (filters.group_id !== null) {
        params.set(
            'group_id',
            String(filters.group_id),
        );
    }

    if (filters.favorites_only) {
        params.set('favorites_only', '1');
    }

    return request<OrderMenuPage>(
        `/resto/order-menu?${params.toString()}`,
        { signal },
    );
}

/*
|--------------------------------------------------------------------------
| Submit Captain Order
|--------------------------------------------------------------------------
*/

export async function submitCaptainOrder(
    sessionId: number,
    payload: SubmitOrderPayload,
): Promise<SubmitOrderResponse> {
    const controller =
        new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {
        const result =
            await request<SubmitOrderResponse>(
                `/resto/order-sessions/${sessionId}/orders`,
                {
                    method: 'POST',

                    signal: controller.signal,

                    body: JSON.stringify(payload),
                },
            );

        if (
            !result
            || !result.order
            || !Number.isInteger(result.order.id)
            || result.order.id < 1
            || result.order.order_session_id !== sessionId
            || typeof result.order.co_number !== 'string'
            || result.order.co_number.trim() === ''
            || !Number.isInteger(result.order.total_quantity)
            || !Number.isInteger(result.order.kitchen_quantity)
            || typeof result.replayed !== 'boolean'
            || !Array.isArray(result.order.items)
        ) {
            throw new Error(
                'Hasil penyimpanan Captain Order belum dapat dipastikan.',
            );
        }

        return result;

    } finally {
        window.clearTimeout(timeout);
    }
}

/*
|--------------------------------------------------------------------------
| Order Session Detail
|--------------------------------------------------------------------------
*/

export async function fetchRestoSessionDetail(
    sessionId: number,
    query = '',
    signal?: AbortSignal,
): Promise<SessionDetailResponse> {
    const result =
        await request<SessionDetailResponse>(
            `/resto/order-sessions/${sessionId}${query}`,
            { signal },
        );

    if (
        !result
        || !result.session
        || result.session.id !== sessionId

        || !result.orders
        || !Array.isArray(result.orders.data)

        || !result.orders.data.every(order =>
            Number.isInteger(order.id)
            && typeof order.co_number === 'string'
        )

        || !result.events
        || !Array.isArray(result.events.data)

        || !result.menu_summary
        || !Array.isArray(result.menu_summary.items)

        || !Number.isInteger(
            result.menu_summary.menu_count,
        )

        || !Number.isInteger(
            result.menu_summary.total_quantity,
        )

        || !Number.isInteger(
            result.menu_summary.kitchen_quantity,
        )

        || !Number.isInteger(
            result.menu_summary.resto_quantity,
        )

        || !result.menu_summary.items.every(item =>
            typeof item.menu_name === 'string'
            && typeof item.menu_code === 'string'
            && typeof item.station_code === 'string'
            && Number.isInteger(item.total_quantity)
            && Number.isInteger(item.orders_count)
        )
    ) {
        throw new Error(
            'Respons detail sesi tidak sesuai.',
        );
    }

    return result;
}

/*
|--------------------------------------------------------------------------
| Captain Order Detail
|--------------------------------------------------------------------------
*/

export async function fetchRestoCaptainOrderDetail(
    orderId: number,
    sessionId: number,
    signal?: AbortSignal,
): Promise<CaptainOrderDetailResponse> {
    const result =
        await request<CaptainOrderDetailResponse>(
            `/resto/captain-orders/${orderId}`,
            { signal },
        );

    if (
        !result
        || !result.order
        || result.order.id !== orderId
        || result.order.order_session_id !== sessionId
        || !Array.isArray(result.order.items)
    ) {
        throw new Error(
            'Respons detail Captain Order tidak sesuai.',
        );
    }

    return result;
}

/*
|--------------------------------------------------------------------------
| Transfer Order Session
|--------------------------------------------------------------------------
*/

export async function transferRestoSession(
    sessionId: number,
    payload: TransferSessionPayload,
): Promise<TransferSessionResponse> {
    const controller = new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {
        const result =
            await request<TransferSessionResponse>(
                `/resto/order-sessions/${sessionId}/location`,
                {
                    method: 'PUT',

                    signal: controller.signal,

                    body: JSON.stringify(payload),
                },
            );

        if (
            !result
            || !result.session
            || result.session.id !== sessionId
            || typeof result.message !== 'string'
            || typeof result.replayed !== 'boolean'
            || !Number.isInteger(
                result.session.current_location_id,
            )
            || result.session.current_location_id < 1
            || !result.session.location
            || typeof result.session.location.code !== 'string'
        ) {
            throw new Error(
                'Hasil perpindahan belum dapat dipastikan.',
            );
        }

        return result;

    } finally {
        window.clearTimeout(timeout);
    }
}

/*
|--------------------------------------------------------------------------
| Update Guest Identity
|--------------------------------------------------------------------------
*/

export async function updateRestoGuest(
    sessionId: number,
    payload: UpdateGuestPayload,
): Promise<UpdateGuestResponse> {
    const controller =
        new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {
        const result =
            await request<UpdateGuestResponse>(
                `/resto/order-sessions/${sessionId}/guest`,
                {
                    method: 'PUT',

                    signal: controller.signal,

                    body: JSON.stringify(payload),
                },
            );

        if (
            !result
            || !result.session
            || result.session.id !== sessionId
            || typeof result.message !== 'string'
            || typeof result.replayed !== 'boolean'
            || !Number.isInteger(
                result.session.latest_event_id,
            )
            || (
                result.session.guest_name !== null
                && typeof result.session.guest_name
                !== 'string'
            )
        ) {
            throw new Error(
                'Hasil perubahan identitas belum dapat dipastikan.',
            );
        }

        return result;

    } finally {
        window.clearTimeout(timeout);
    }
}

/*
|--------------------------------------------------------------------------
| Cancel Empty Session
|--------------------------------------------------------------------------
*/

export async function cancelRestoSession(
    sessionId: number,
    payload: CancelSessionPayload,
): Promise<CancelSessionResponse> {
    const controller =
        new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {
        const result =
            await request<CancelSessionResponse>(
                `/resto/order-sessions/${sessionId}/cancel`,
                {
                    method: 'PUT',

                    signal: controller.signal,

                    body: JSON.stringify(payload),
                },
            );

        if (
            !result
            || !result.session
            || result.session.id !== sessionId
            || result.session.status !== 'closed'
            || result.session.orders_count !== 0
            || result.session.ordered_quantity !== 0
            || typeof result.message !== 'string'
            || typeof result.replayed !== 'boolean'
            || !Number.isInteger(
                result.session.latest_event_id,
            )
        ) {
            throw new Error(
                'Hasil pembatalan sesi belum dapat dipastikan.',
            );
        }

        return result;

    } finally {
        window.clearTimeout(timeout);
    }
}

/*
|--------------------------------------------------------------------------
| Close Order Session
|--------------------------------------------------------------------------
*/

export async function closeRestoSession(
    sessionId: number,
    payload: CloseSessionPayload,
): Promise<CloseSessionResponse> {

    const controller =
        new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {
        const result =
            await request<CloseSessionResponse>(
                `/resto/order-sessions/${sessionId}/close`,
                {
                    method: 'PUT',

                    signal: controller.signal,

                    body: JSON.stringify(payload),
                },
            );

        if (
            !result
            || !result.session
            || result.session.id !== sessionId
            || result.session.status !== 'closed'
            || result.session.orders_count
            !== payload.expected_orders_count
            || typeof result.session.closed_at
            !== 'string'
            || Number.isNaN(
                Date.parse(result.session.closed_at),
            )
            || typeof result.session.latest_event_id
            !== 'number'
            || !Number.isSafeInteger(
                result.session.latest_event_id,
            )
            || result.session.latest_event_id
            <= payload.expected_event_id
            || typeof result.message !== 'string'
            || typeof result.replayed !== 'boolean'
        ) {
            throw new Error(
                'Hasil penutupan sesi belum dapat dipastikan.',
            );
        }

        return result;

    } finally {
        window.clearTimeout(timeout);
    }
}

/*
|--------------------------------------------------------------------------
| History Date Query Parameters
|--------------------------------------------------------------------------
*/

function appendHistoryDateParams(
    params: URLSearchParams,
    filters: HistoryDateFilters,
): void {
    if (filters.period === 'all') {
        return;
    }

    params.set(
        'period',
        filters.period,
    );

    if (filters.period === 'custom') {
        if (
            !filters.date_from
            || !filters.date_to
            || filters.date_from > filters.date_to
        ) {
            throw new Error(
                'Rentang tanggal belum valid.',
            );
        }

        params.set(
            'date_from',
            filters.date_from,
        );

        params.set(
            'date_to',
            filters.date_to,
        );
    }
}

/*
|--------------------------------------------------------------------------
| History Summary Validation
|--------------------------------------------------------------------------
*/

function isValidHistoryCount(
    value: unknown,
): value is number {
    return (
        typeof value === 'number'
        && Number.isSafeInteger(value)
        && value >= 0
    );
}

/*
|--------------------------------------------------------------------------
| Resto Session History
|--------------------------------------------------------------------------
*/

export async function fetchRestoSessionHistory(
    filters: SessionHistoryFilters,
    page = 1,
    signal?: AbortSignal,
): Promise<SessionHistoryPage> {

    const params = new URLSearchParams({
        page: String(page),
    });

    appendHistoryDateParams(
        params,
        filters,
    );

    const keyword = filters.q.trim();

    if (keyword !== '') {
        params.set(
            'q',
            keyword,
        );
    }

    if (filters.status !== 'all') {
        params.set(
            'status',
            filters.status,
        );
    }

    if (filters.location_id !== null) {
        params.set(
            'location_id',
            String(filters.location_id),
        );
    }

    if (filters.opened_by_user_id !== null) {
        params.set(
            'opened_by_user_id',
            String(filters.opened_by_user_id),
        );
    }

    const result = await request<SessionHistoryPage>(
        `/resto/order-session-history?${params.toString()}`,
        { signal },
    );

    /*
    |--------------------------------------------------------------------------
    | Validate Response Structure
    |--------------------------------------------------------------------------
    */

    if (
        !result

        || !result.summary

        || ![
            result.summary.total_sessions,
            result.summary.open_sessions,
            result.summary.cancelled_sessions,
            result.summary.closed_sessions,
        ].every(isValidHistoryCount)

        || !Array.isArray(result.data)

        || !Number.isInteger(result.total)
        || result.total < 0

        || !Number.isInteger(result.current_page)
        || result.current_page < 1

        || !Number.isInteger(result.last_page)
        || result.last_page < 1

        || !Number.isInteger(result.per_page)
        || result.per_page < 1

        || !result.data.every(session =>
            session
            && Number.isInteger(session.id)
            && session.id > 0
            && typeof session.session_number === 'string'
            && Number.isInteger(session.orders_count)
            && Number.isInteger(session.ordered_quantity)
            && typeof session.is_cancelled === 'boolean'
            && [
                'open',
                'cancelled',
                'closed',
            ].includes(session.history_status)
        )
    ) {
        throw new Error(
            'Respons riwayat sesi tidak sesuai.',
        );
    }

    return result;
}

/*
|--------------------------------------------------------------------------
| Captain Order History
|--------------------------------------------------------------------------
*/

export async function fetchRestoCaptainOrderHistory(
    filters: CaptainOrderHistoryFilters,
    page = 1,
    signal?: AbortSignal,
): Promise<CaptainOrderHistoryPage> {

    const params = new URLSearchParams({
        page: String(page),
    });

    appendHistoryDateParams(
        params,
        filters,
    );

    const keyword = filters.q.trim();

    if (keyword !== '') {
        params.set('q', keyword);
    }

    if (filters.status !== 'all') {
        params.set(
            'status',
            filters.status,
        );
    }

    if (filters.location_id !== null) {
        params.set(
            'location_id',
            String(filters.location_id),
        );
    }

    if (filters.session_id !== null) {
        params.set(
            'session_id',
            String(filters.session_id),
        );
    }

    if (filters.created_by_user_id !== null) {
        params.set(
            'created_by_user_id',
            String(filters.created_by_user_id),
        );
    }

    const result =
        await request<CaptainOrderHistoryPage>(
            `/resto/captain-order-history?${params.toString()}`,
            { signal },
        );

    /*
    |--------------------------------------------------------------------------
    | Validate Response Structure
    |--------------------------------------------------------------------------
    */

    if (
        !result

        || !result.summary

        || ![
            result.summary.total_orders,
            result.summary.total_quantity,
            result.summary.kitchen_quantity,
            result.summary.resto_quantity,
        ].every(isValidHistoryCount)

        || !Array.isArray(result.data)

        || !Number.isInteger(result.total)
        || result.total < 0

        || !Number.isInteger(result.current_page)
        || result.current_page < 1

        || !Number.isInteger(result.last_page)
        || result.last_page < 1

        || !Number.isInteger(result.per_page)
        || result.per_page < 1

        || !result.data.every(order =>
            order
            && Number.isInteger(order.id)
            && order.id > 0
            && Number.isInteger(order.order_session_id)
            && order.order_session_id > 0
            && typeof order.co_number === 'string'
            && typeof order.session_number === 'string'
            && typeof order.writer_name === 'string'
            && typeof order.ordered_at === 'string'
            && [
                'submitted',
                'cancelled',
            ].includes(order.status)
            && [
                order.items_count,
                order.total_quantity,
                order.kitchen_quantity,
                order.resto_quantity,
            ].every(quantity =>
                Number.isInteger(quantity)
                && quantity >= 0,
            )
        )
    ) {
        throw new Error(
            'Respons riwayat Captain Order tidak sesuai.',
        );
    }

    return result;
}