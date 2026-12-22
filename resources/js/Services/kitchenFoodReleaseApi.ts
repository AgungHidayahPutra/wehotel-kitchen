import {
    request,
} from '@/Services/restoOrderApi';

import type {
    KitchenFoodReleaseDateRange,
    KitchenFoodReleaseFilters,
    KitchenFoodReleaseListResponse,
    KitchenFoodReleaseOptionsResponse,
    KitchenFoodReleaseContextResponse,
} from '@/types/kitchen-food-releases';

/*
|--------------------------------------------------------------------------
| Date Range Query Parameters
|--------------------------------------------------------------------------
*/

function appendDateRange(
    params: URLSearchParams,
    range: KitchenFoodReleaseDateRange,
): void {

    if (range.date_from !== '') {

        params.set(
            'date_from',
            range.date_from,
        );
    }

    if (range.date_to !== '') {

        params.set(
            'date_to',
            range.date_to,
        );
    }
}

/*
|--------------------------------------------------------------------------
| Kitchen Food Release List
|--------------------------------------------------------------------------
*/

export function fetchKitchenFoodReleases(
    filters: KitchenFoodReleaseFilters,
    signal?: AbortSignal,
): Promise<KitchenFoodReleaseListResponse> {

    const params = new URLSearchParams();

    appendDateRange(
        params,
        filters,
    );

    if (filters.q.trim() !== '') {

        params.set(
            'q',
            filters.q.trim(),
        );
    }

    if (filters.shift_id !== '') {

        params.set(
            'shift_id',
            filters.shift_id,
        );
    }

    if (filters.menu_item_id !== '') {

        params.set(
            'menu_item_id',
            filters.menu_item_id,
        );
    }

    if (filters.recorded_by_employee_id !== '') {

        params.set(
            'recorded_by_employee_id',
            filters.recorded_by_employee_id,
        );
    }

    params.set(
        'page',
        String(filters.page),
    );

    return request<KitchenFoodReleaseListResponse>(
        `/kitchen/food-releases?${params.toString()}`,
        {
            method: 'GET',

            signal,
        },
    );
}

/*
|--------------------------------------------------------------------------
| Historical Filter Options
|--------------------------------------------------------------------------
*/

export function fetchKitchenFoodReleaseOptions(
    range: KitchenFoodReleaseDateRange,
    signal?: AbortSignal,
): Promise<KitchenFoodReleaseOptionsResponse> {

    const params = new URLSearchParams();

    appendDateRange(
        params,
        range,
    );

    const query = params.toString();

    const url = query
        ? `/kitchen/food-releases/options?${query}`
        : '/kitchen/food-releases/options';

    return request<KitchenFoodReleaseOptionsResponse>(
        url,
        {
            method: 'GET',

            signal,
        },
    );
}

/*
|--------------------------------------------------------------------------
| Current Operational Date
|--------------------------------------------------------------------------
|
| Do not derive the default date from the
| browser clock because Night shift may
| belong to the previous operational date.
|
*/

export async function fetchKitchenFoodReleaseOperationalDate(
    signal?: AbortSignal,
): Promise<string> {

    const response =
        await request<KitchenFoodReleaseContextResponse>(
            '/kitchen/recording-context',
            {
                method: 'GET',

                signal,
            },
        );

    const date =
        response.context?.operational_date;

    if (
        typeof date !== 'string'
        || !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {

        throw new Error(
            'Tanggal operasional Kitchen tidak dapat diketahui.',
        );
    }

    return date;
}