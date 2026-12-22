import {
    request,
} from '@/Services/restoOrderApi';

import type {
    KitchenDashboardResponse,
} from '@/types/kitchen-dashboard';

export function fetchKitchenDashboard(
    signal?: AbortSignal,
): Promise<KitchenDashboardResponse> {

    return request<KitchenDashboardResponse>(
        '/kitchen/dashboard-data',
        {
            method: 'GET',
            signal,
        },
    );
}