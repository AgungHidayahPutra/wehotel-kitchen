import {
    request,
} from '@/Services/restoOrderApi';

import type {
    KitchenProductionFilters,
    KitchenProductionListResponse,
    KitchenProductionDetailResponse,
} from '@/types/kitchen-production';

import type {
    KitchenFoodReleaseListResponse,
} from '@/types/kitchen-food-releases';

/*
|--------------------------------------------------------------------------
| Production History List
|--------------------------------------------------------------------------
*/

export function fetchKitchenProductionOrders(
    filters: KitchenProductionFilters,
    signal?: AbortSignal,
): Promise<KitchenProductionListResponse> {

    const params = new URLSearchParams();

    if (filters.date_from !== '') {
        params.set('date_from', filters.date_from);
    }

    if (filters.date_to !== '') {
        params.set('date_to', filters.date_to);
    }

    if (filters.q.trim() !== '') {
        params.set('q', filters.q.trim());
    }

    if (filters.production_status !== '') {
        params.set(
            'production_status',
            filters.production_status,
        );
    }

    params.set(
        'page',
        String(filters.page),
    );

    return request<KitchenProductionListResponse>(
        `/kitchen/production-orders?${params.toString()}`,
        {
            method: 'GET',
            signal,
        },
    );
}

/*
|--------------------------------------------------------------------------
| Production History Detail
|--------------------------------------------------------------------------
*/

export function fetchKitchenProductionDetail(
    orderId: number,
    signal?: AbortSignal,
): Promise<KitchenProductionDetailResponse> {

    return request<KitchenProductionDetailResponse>(
        `/kitchen/production-orders/${orderId}`,
        {
            method: 'GET',
            signal,
        },
    );
}

/*
|--------------------------------------------------------------------------
| Production Release Timeline
|--------------------------------------------------------------------------
*/

export function fetchKitchenProductionReleases(
    orderId: number,
    page = 1,
    signal?: AbortSignal,
): Promise<KitchenFoodReleaseListResponse> {

    const params = new URLSearchParams({
        page: String(page),
    });

    return request<KitchenFoodReleaseListResponse>(
        `/kitchen/production-orders/${orderId}/releases?${params.toString()}`,
        {
            method: 'GET',
            signal,
        },
    );
}