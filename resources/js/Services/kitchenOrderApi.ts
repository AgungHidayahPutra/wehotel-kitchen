import {
    request,
} from '@/Services/restoOrderApi';

import type {
    KitchenOrderFilters,
    KitchenOrderListResponse,
    KitchenOrderDetailResponse,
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