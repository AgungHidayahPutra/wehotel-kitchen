import {
    request,
} from '@/Services/restoOrderApi';

import type {
    KitchenShiftOverviewResponse,
} from '@/types/kitchen-shift-overview';

export function fetchKitchenShiftOverview(
    signal?: AbortSignal,
): Promise<KitchenShiftOverviewResponse> {

    return request<KitchenShiftOverviewResponse>(
        '/kitchen/shift-overview',
        {
            method: 'GET',
            signal,
        },
    );
}