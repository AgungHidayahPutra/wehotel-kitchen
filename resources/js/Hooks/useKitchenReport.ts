import {
    useEffect,
    useState,
} from 'react';

import {
    fetchKitchenReport,
    fetchKitchenReportOptions,
} from '@/Services/kitchenReportApi';

import type {
    KitchenReportDraft,
    KitchenReportFilters,
    KitchenReportOptions,
    KitchenReportResponse,
} from '@/types/kitchen-reports';

interface ReportPeriod {
    date_from: string;
    date_to: string;
}

const EMPTY_OPTIONS: KitchenReportOptions = {
    shifts: [],
    menus: [],
    recorders: [],
};

/*
|--------------------------------------------------------------------------
| Resolve Monthly Period
|--------------------------------------------------------------------------
*/

function monthPeriod(
    month: string,
): ReportPeriod | null {

    if (!/^\d{4}-\d{2}$/.test(month)) {
        return null;
    }

    const [year, number] =
        month.split('-').map(Number);

    if (
        year < 1000 ||
        number < 1 ||
        number > 12
    ) {
        return null;
    }

    const lastDay = new Date(
        Date.UTC(year, number, 0),
    ).getUTCDate();

    return {
        date_from: `${month}-01`,

        date_to: `${month}-${String(lastDay).padStart(2, '0')
            }`,
    };
}

/*
|--------------------------------------------------------------------------
| Resolve Selected Report Period
|--------------------------------------------------------------------------
*/

function resolvePeriod(
    draft: KitchenReportDraft,
): ReportPeriod | null {

    if (draft.mode === 'monthly') {

        return monthPeriod(
            draft.month,
        );
    }

    const from = draft.mode === 'daily'
        ? draft.daily_date
        : draft.date_from;

    const to = draft.mode === 'daily'
        ? draft.daily_date
        : draft.date_to;

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(to)
    ) {
        return null;
    }

    const start = Date.parse(
        `${from}T00:00:00Z`,
    );

    const end = Date.parse(
        `${to}T00:00:00Z`,
    );

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end < start
    ) {
        return null;
    }

    if (
        new Date(start).toISOString().slice(0, 10)
        !== from ||
        new Date(end).toISOString().slice(0, 10)
        !== to
    ) {
        return null;
    }

    const days =
        (end - start) / 86_400_000;

    if (days > 365) {
        return null;
    }

    return {
        date_from: from,
        date_to: to,
    };
}

/*
|--------------------------------------------------------------------------
| Initial Report Filters
|--------------------------------------------------------------------------
*/

function initialDraft(
    initialDate: string,
): KitchenReportDraft {

    const month =
        initialDate.slice(0, 7);

    const period = monthPeriod(month);

    return {

        mode: 'monthly',

        daily_date: initialDate,

        month,

        date_from:
            period?.date_from ?? initialDate,

        date_to:
            period?.date_to ?? initialDate,

        shift_id: '',

        menu_item_id: '',

        recorded_by_employee_id: '',

        q: '',
    };
}

function buildFilters(
    draft: KitchenReportDraft,
): KitchenReportFilters | null {

    const period =
        resolvePeriod(draft);

    if (!period) {
        return null;
    }

    return {

        ...period,

        shift_id: draft.shift_id,

        menu_item_id: draft.menu_item_id,

        recorded_by_employee_id:
            draft.recorded_by_employee_id,

        q: draft.q.trim(),
    };
}

function initialFilters(
    initialDate: string,
): KitchenReportFilters {

    const draft =
        initialDraft(initialDate);

    return {
        date_from: draft.date_from,
        date_to: draft.date_to,

        shift_id: '',
        menu_item_id: '',
        recorded_by_employee_id: '',

        q: '',
    };
}

/*
|--------------------------------------------------------------------------
| Kitchen Report Hook
|--------------------------------------------------------------------------
*/

export function useKitchenReport(
    initialDate: string,
) {

    const [draft, setDraft] =
        useState<KitchenReportDraft>(
            () => initialDraft(initialDate),
        );

    const [applied, setApplied] =
        useState<KitchenReportFilters>(
            () => initialFilters(initialDate),
        );

    const [report, setReport] =
        useState<KitchenReportResponse | null>(
            null,
        );

    const [options, setOptions] =
        useState<KitchenReportOptions>(
            EMPTY_OPTIONS,
        );

    const [loading, setLoading] =
        useState(true);

    const [optionsLoading, setOptionsLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [optionsError, setOptionsError] =
        useState<string | null>(null);

    const [validationError, setValidationError] =
        useState<string | null>(null);

    const [revision, setRevision] =
        useState(0);

    const draftPeriod =
        resolvePeriod(draft);

    const dateFrom =
        draftPeriod?.date_from ?? '';

    const dateTo =
        draftPeriod?.date_to ?? '';

    /*
    |--------------------------------------------------------------------------
    | Load Report Filter Options
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller =
            new AbortController();

        let disposed = false;

        setOptions(EMPTY_OPTIONS);

        setOptionsError(null);

        if (!dateFrom || !dateTo) {

            setOptionsLoading(false);

            return () => controller.abort();
        }

        setOptionsLoading(true);

        fetchKitchenReportOptions(
            dateFrom,
            dateTo,
            controller.signal,
        )
            .then((response) => {

                if (!disposed) {
                    setOptions(response);
                }
            })
            .catch((exception) => {

                if (
                    disposed ||
                    controller.signal.aborted
                ) {
                    return;
                }

                setOptionsError(
                    exception instanceof Error
                        ? exception.message
                        : 'Pilihan filter tidak dapat dimuat.',
                );
            })
            .finally(() => {

                if (!disposed) {
                    setOptionsLoading(false);
                }
            });

        return () => {

            disposed = true;

            controller.abort();
        };

    }, [dateFrom, dateTo, revision]);

    /*
    |--------------------------------------------------------------------------
    | Load Applied Report
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller =
            new AbortController();

        let disposed = false;

        setLoading(true);

        setError(null);

        fetchKitchenReport(
            applied,
            controller.signal,
        )
            .then((response) => {

                if (!disposed) {
                    setReport(response);
                }
            })
            .catch((exception) => {

                if (
                    disposed ||
                    controller.signal.aborted
                ) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Laporan Kitchen tidak dapat dimuat.',
                );
            })
            .finally(() => {

                if (!disposed) {
                    setLoading(false);
                }
            });

        return () => {

            disposed = true;

            controller.abort();
        };

    }, [applied, revision]);

    /*
    |--------------------------------------------------------------------------
    | Update Draft Filters
    |--------------------------------------------------------------------------
    */

    function updateDraft(
        patch: Partial<KitchenReportDraft>,
    ) {

        setValidationError(null);

        setDraft((current) => {

            const next = {
                ...current,
                ...patch,
            };

            const previousPeriod =
                resolvePeriod(current);

            const nextPeriod =
                resolvePeriod(next);

            const periodChanged =
                previousPeriod?.date_from
                !== nextPeriod?.date_from ||
                previousPeriod?.date_to
                !== nextPeriod?.date_to;

            if (periodChanged) {

                return {

                    ...next,

                    shift_id: '',

                    menu_item_id: '',

                    recorded_by_employee_id: '',
                };
            }

            return next;
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Apply Report Filters
    |--------------------------------------------------------------------------
    */

    function apply() {

        const filters =
            buildFilters(draft);

        if (!filters) {

            setValidationError(
                'Periksa kembali periode laporan. Rentang tanggal maksimal 366 hari.',
            );

            return;
        }

        setValidationError(null);

        setReport(null);

        setLoading(true);

        setApplied(filters);
    }

    /*
    |--------------------------------------------------------------------------
    | Reset Filters
    |--------------------------------------------------------------------------
    */

    function reset() {

        setDraft(
            initialDraft(initialDate),
        );

        setApplied(
            initialFilters(initialDate),
        );

        setValidationError(null);

        setReport(null);

        setLoading(true);
    }

    /*
    |--------------------------------------------------------------------------
    | Refresh Applied Report
    |--------------------------------------------------------------------------
    */

    function refresh() {

        setRevision(
            (current) => current + 1,
        );
    }

    const hasUnappliedChanges =
        JSON.stringify(buildFilters(draft))
        !== JSON.stringify(applied);

    return {

        draft,

        applied,

        options,

        report,

        loading,

        optionsLoading,

        error,

        optionsError,

        validationError,

        hasUnappliedChanges,

        updateDraft,

        apply,

        reset,

        refresh,
    };
}