import {
    request,
} from '@/Services/restoOrderApi';

import type {
    KitchenOrderFilters,
    KitchenOrderListResponse,
    KitchenOrderDetailResponse,
    KitchenFoodReleasePayload,
    KitchenFoodReleaseResponse,
} from '@/types/kitchen-orders';

/*
|--------------------------------------------------------------------------
| Kitchen Captain Order List
|--------------------------------------------------------------------------
*/

export function fetchKitchenCaptainOrders(
    filters: KitchenOrderFilters,
    signal?: AbortSignal,
): Promise<KitchenOrderListResponse> {

    const params = new URLSearchParams();

    if (filters.q.trim() !== '') {

        params.set(
            'q',
            filters.q.trim(),
        );
    }

    if (filters.date !== '') {

        params.set(
            'date',
            filters.date,
        );
    }

    params.set(
        'page',
        String(filters.page),
    );

    return request<KitchenOrderListResponse>(
        `/kitchen/captain-orders?${params.toString()}`,
        {
            method: 'GET',
            signal,
        },
    );
}

/*
|--------------------------------------------------------------------------
| Kitchen Captain Order Detail
|--------------------------------------------------------------------------
*/

export function fetchKitchenCaptainOrderDetail(
    orderId: number,
    signal?: AbortSignal,
): Promise<KitchenOrderDetailResponse> {

    return request<KitchenOrderDetailResponse>(
        `/kitchen/captain-orders/${orderId}`,
        {
            method: 'GET',
            signal,
        },
    );
}

/*
|--------------------------------------------------------------------------
| Confirm Kitchen Food Release
|--------------------------------------------------------------------------
*/

export async function releaseKitchenFood(
    orderId: number,
    itemId: number,
    payload: KitchenFoodReleasePayload,
): Promise<KitchenFoodReleaseResponse> {

    const controller = new AbortController();

    const timeout = window.setTimeout(
        () => controller.abort(),
        20000,
    );

    try {

        const result =
            await request<KitchenFoodReleaseResponse>(
                `/kitchen/captain-orders/${orderId}/items/${itemId}/release`,
                {
                    method: 'POST',

                    signal: controller.signal,

                    body: JSON.stringify(payload),
                },
            );

        /*
         * Do not consider an incomplete response
         * a confirmed release.
         */

        if (
            !result?.release
            || !result.item
            || typeof result.replayed !== 'boolean'
            || !Number.isInteger(result.release.id)
            || result.release.captain_order_id !== orderId
            || result.release.captain_order_item_id !== itemId
            || result.release.quantity !== payload.quantity
            || result.item.id !== itemId
            || result.item.captain_order_id !== orderId
            || typeof result.release.shift_name !== 'string'
            || typeof result.release.operational_date !== 'string'
        ) {
            throw new Error(
                'Hasil konfirmasi belum dapat dipastikan.',
            );
        }

        return result;

    } finally {

        window.clearTimeout(timeout);
    }
}
