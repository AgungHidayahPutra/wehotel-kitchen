import {
    request,
} from '@/Services/restoOrderApi';

import type {
    KitchenReportFilters,
    KitchenReportOptions,
    KitchenReportResponse,
} from '@/types/kitchen-reports';

/*
|--------------------------------------------------------------------------
| Build Report Query Parameters
|--------------------------------------------------------------------------
*/

export function buildKitchenReportParams(
    filters: KitchenReportFilters,
): URLSearchParams {

    const params = new URLSearchParams();

    params.set(
        'date_from',
        filters.date_from,
    );

    params.set(
        'date_to',
        filters.date_to,
    );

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

    if (filters.q.trim() !== '') {

        params.set(
            'q',
            filters.q.trim(),
        );
    }

    return params;
}

/*
|--------------------------------------------------------------------------
| Generate Kitchen Report
|--------------------------------------------------------------------------
*/

export function fetchKitchenReport(
    filters: KitchenReportFilters,
    signal?: AbortSignal,
): Promise<KitchenReportResponse> {

    const params =
        buildKitchenReportParams(filters);

    return request<KitchenReportResponse>(
        `/kitchen/reports/data?${params.toString()}`,
        {
            method: 'GET',
            signal,
        },
    );
}

/*
|--------------------------------------------------------------------------
| Historical Report Filter Options
|--------------------------------------------------------------------------
*/

export async function fetchKitchenReportOptions(
    dateFrom: string,
    dateTo: string,
    signal?: AbortSignal,
): Promise<KitchenReportOptions> {

    const params = new URLSearchParams({
        date_from: dateFrom,
        date_to: dateTo,
    });

    const response = await request<
        KitchenReportOptions |
        { options: KitchenReportOptions }
    >(
        `/kitchen/food-releases/options?${params.toString()}`,
        {
            method: 'GET',
            signal,
        },
    );

    return 'options' in response
        ? response.options
        : response;
}

/*
|--------------------------------------------------------------------------
| Download Kitchen Report Excel
|--------------------------------------------------------------------------
*/

export async function downloadKitchenReportExcel(
    filters: KitchenReportFilters,
): Promise<void> {

    const params =
        buildKitchenReportParams(filters);

    const response = await fetch(

        `/kitchen/reports/export?${params.toString()}`,

        {
            method: 'GET',

            credentials: 'same-origin',

            cache: 'no-store',

            headers: {
                Accept: 'application/json',
            },
        },
    );

    if (!response.ok) {

        const payload = await response
            .json()
            .catch(() => null);

        throw new Error(
            typeof payload?.message === 'string'
                ? payload.message
                : 'File laporan Excel tidak dapat diunduh.',
        );
    }

    const contentType =
        response.headers.get('content-type') ?? '';

    if (
        !contentType.includes(
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
    ) {

        throw new Error(
            'Respons server bukan file Excel. Silakan periksa sesi login Anda.',
        );
    }

    const blob = await response.blob();

    if (blob.size === 0) {

        throw new Error(
            'File laporan Excel kosong.',
        );
    }

    const url =
        URL.createObjectURL(blob);

    const anchor =
        document.createElement('a');

    anchor.href = url;

    anchor.download =
        `laporan-kitchen-${filters.date_from}_${filters.date_to}.xlsx`;

    document.body.appendChild(anchor);

    try {

        anchor.click();

    } finally {

        anchor.remove();

        window.setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 1000);
    }
}