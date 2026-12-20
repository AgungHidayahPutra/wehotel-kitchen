import {
    request,
    createRequestKey,
    RestoOrderApiError,
} from '@/Services/restoOrderApi';

export {
    createRequestKey,
    RestoOrderApiError as PrintingApiError,
};

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

export type PrintingDestination =
    | 'resto'
    | 'kitchen';

export interface PrintingActivity {
    id: number;

    activity: 'automatic' | 'reprint';

    status: string;

    requested_by_username: string | null;

    reason: string | null;

    created_at: string | null;

    finished_at: string | null;
}

export interface OrderPrintingInfo {
    actor_id: number;

    captain_order_id: number;

    co_number: string;

    destination: PrintingDestination;

    reprint: {
        allowed: boolean;
        reason: string | null;
        latest_job_id: number | null;
        latest_copy_number: number | null;
        next_copy_number: number | null;
        latest_status: string | null;
        claim_enabled: boolean;
    };

    receipt: {
        columns: number;
        text: string | null;
        error: string | null;
    };

    history: PrintingActivity[];

    history_total: number;
}

export interface ReprintRequest {
    request_key: string;

    expected_latest_job_id: number;

    reason: string;
}

export interface ReprintResult {
    message: string;

    replayed: boolean;

    job: {
        id: number;
        captain_order_id: number;
        destination: PrintingDestination;
        copy_number: number;
        status: string;
        reprint_of_job_id: number;
        reprint_reason: string;
    };
}

/*
|--------------------------------------------------------------------------
| Order Printing Information
|--------------------------------------------------------------------------
*/

export async function fetchOrderPrintingInfo(
    orderId: number,
    destination: PrintingDestination,
    signal?: AbortSignal,
): Promise<OrderPrintingInfo> {

    const result = await request<OrderPrintingInfo>(
        `/${destination}/printing/orders/${orderId}/${destination}`,
        { signal },
    );

    if (
        !result
        || result.captain_order_id !== orderId
        || result.destination !== destination
        || !Number.isSafeInteger(result.actor_id)
        || result.actor_id < 1
        || !result.receipt
        || !result.reprint
        || typeof result.reprint.allowed !== 'boolean'
        || !Array.isArray(result.history)
    ) {
        throw new Error(
            'Informasi pencetakan tidak sesuai.',
        );
    }

    return result;
}

/*
|--------------------------------------------------------------------------
| Submit Manual Reprint
|--------------------------------------------------------------------------
*/

export async function submitOrderReprint(
    orderId: number,
    destination: PrintingDestination,
    payload: ReprintRequest,
): Promise<ReprintResult> {

    const controller = new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {

        const result = await request<ReprintResult>(
            `/${destination}/printing/orders/${orderId}/${destination}/reprint`,
            {
                method: 'POST',

                body: JSON.stringify(payload),

                signal: controller.signal,
            },
        );

        if (
            !result
            || !result.job
            || !Number.isSafeInteger(result.job.id)
            || result.job.id < 1
            || result.job.captain_order_id !== orderId
            || result.job.destination !== destination
            || result.job.reprint_of_job_id
            !== payload.expected_latest_job_id
            || typeof result.replayed !== 'boolean'
            || typeof result.message !== 'string'
        ) {
            throw new Error(
                'Hasil permintaan cetak ulang belum dapat dipastikan.',
            );
        }

        return result;

    } finally {

        window.clearTimeout(timeout);
    }
}

/*
|--------------------------------------------------------------------------
| Pending Reprint Request
|--------------------------------------------------------------------------
*/

function pendingReprintKey(
    actorId: number,
    orderId: number,
    destination: PrintingDestination,
): string {

    return `we-kitchen:pending-reprint:${actorId}:${destination}:${orderId}`;
}

export function readPendingReprint(
    actorId: number,
    orderId: number,
    destination: PrintingDestination,
): ReprintRequest | null {

    const raw = sessionStorage.getItem(
        pendingReprintKey(
            actorId,
            orderId,
            destination,
        ),
    );

    if (raw === null) {
        return null;
    }

    const value = JSON.parse(raw) as ReprintRequest | null;

    if (
        !value
        || typeof value.request_key !== 'string'
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            value.request_key,
        )
        || !Number.isSafeInteger(
            value.expected_latest_job_id,
        )
        || value.expected_latest_job_id < 1
        || typeof value.reason !== 'string'
        || value.reason.trim().length < 3
        || value.reason.trim().length > 500
    ) {
        throw new Error(
            'Data permintaan cetak sebelumnya tidak dapat dibaca.',
        );
    }

    return value;
}

export function storePendingReprint(
    actorId: number,
    orderId: number,
    destination: PrintingDestination,
    payload: ReprintRequest,
): void {

    sessionStorage.setItem(
        pendingReprintKey(
            actorId,
            orderId,
            destination,
        ),
        JSON.stringify(payload),
    );
}

export function clearPendingReprint(
    actorId: number,
    orderId: number,
    destination: PrintingDestination,
    requestKey: string,
): void {

    const current = readPendingReprint(
        actorId,
        orderId,
        destination,
    );

    if (current?.request_key === requestKey) {

        sessionStorage.removeItem(
            pendingReprintKey(
                actorId,
                orderId,
                destination,
            ),
        );
    }
}