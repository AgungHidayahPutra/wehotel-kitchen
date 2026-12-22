import {
    useEffect,
    useState,
} from 'react';

import {
    fetchKitchenFoodReleases,
    fetchKitchenFoodReleaseOptions,
    fetchKitchenFoodReleaseOperationalDate,
} from '@/Services/kitchenFoodReleaseApi';

import type {
    KitchenFoodReleaseFilters,
    KitchenFoodReleaseListResponse,
    KitchenFoodReleaseOptions,
    KitchenFoodReleaseDateRange,
} from '@/types/kitchen-food-releases';

export type KitchenReleaseFilterField =
    Exclude<keyof KitchenFoodReleaseFilters, 'page'>;

const emptyFilters: KitchenFoodReleaseFilters = {
    q: '',
    date_from: '',
    date_to: '',
    shift_id: '',
    menu_item_id: '',
    recorded_by_employee_id: '',
    page: 1,
};

const emptyOptions: KitchenFoodReleaseOptions = {
    shifts: [],
    menus: [],
    recorders: [],
};

function createDefaultFilters(
    operationalDate: string,
): KitchenFoodReleaseFilters {

    return {
        ...emptyFilters,

        date_from: operationalDate,

        date_to: operationalDate,
    };
}

function validateDateRange(
    range: KitchenFoodReleaseDateRange,
): string {

    if (
        Boolean(range.date_from)
        !== Boolean(range.date_to)
    ) {
        return 'Lengkapi kedua tanggal atau kosongkan keduanya.';
    }

    if (
        range.date_from
        && range.date_to
        && range.date_from > range.date_to
    ) {
        return 'Tanggal akhir tidak boleh mendahului tanggal awal.';
    }

    return '';
}

function getErrorMessage(
    exception: unknown,
    fallback: string,
): string {

    return exception instanceof Error
        ? exception.message
        : fallback;
}

export function useKitchenFoodReleases() {

    const [initializing, setInitializing] =
        useState(true);

    const [defaultDate, setDefaultDate] =
        useState('');

    const [contextWarning, setContextWarning] =
        useState('');

    const [draft, setDraft] =
        useState<KitchenFoodReleaseFilters>(
            emptyFilters,
        );

    const [applied, setApplied] =
        useState<KitchenFoodReleaseFilters | null>(
            null,
        );

    const [result, setResult] =
        useState<KitchenFoodReleaseListResponse | null>(
            null,
        );

    const [options, setOptions] =
        useState<KitchenFoodReleaseOptions>(
            emptyOptions,
        );

    const [loading, setLoading] =
        useState(true);

    const [optionsLoading, setOptionsLoading] =
        useState(true);

    const [error, setError] =
        useState('');

    const [optionsError, setOptionsError] =
        useState('');

    const [filterError, setFilterError] =
        useState('');

    const [revision, setRevision] =
        useState(0);

    /*
    |--------------------------------------------------------------------------
    | Resolve Initial Operational Date
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller =
            new AbortController();

        async function initialize(): Promise<void> {

            let operationalDate = '';

            try {

                operationalDate =
                    await fetchKitchenFoodReleaseOperationalDate(
                        controller.signal,
                    );

            } catch {

                if (controller.signal.aborted) {
                    return;
                }

                setContextWarning(
                    'Tanggal operasional saat ini tidak dapat dimuat. '
                    + 'Anda tetap dapat memilih tanggal pengeluaran secara manual.',
                );
            }

            if (controller.signal.aborted) {
                return;
            }

            const initialFilters =
                createDefaultFilters(
                    operationalDate,
                );

            setDefaultDate(operationalDate);

            setDraft(initialFilters);

            setApplied(initialFilters);

            setInitializing(false);
        }

        void initialize();

        return () => {
            controller.abort();
        };

    }, []);

    /*
    |--------------------------------------------------------------------------
    | Fetch Release Records
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        if (!applied) {
            return;
        }

        const controller =
            new AbortController();

        setLoading(true);
        setError('');
        setResult(null);

        fetchKitchenFoodReleases(
            applied,
            controller.signal,
        )
            .then(response => {

                if (!controller.signal.aborted) {
                    setResult(response);
                }
            })
            .catch((exception: unknown) => {

                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    getErrorMessage(
                        exception,
                        'Data pengeluaran gagal dimuat.',
                    ),
                );
            })
            .finally(() => {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => {
            controller.abort();
        };

    }, [
        applied,
        revision,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Fetch Historical Filter Options
    |--------------------------------------------------------------------------
    */

    const dateFrom = draft.date_from;

    const dateTo = draft.date_to;

    const dateRangeError = validateDateRange({
        date_from: dateFrom,

        date_to: dateTo,
    });

    useEffect(() => {

        if (initializing) {
            return;
        }

        if (dateRangeError) {

            setOptions(emptyOptions);

            setOptionsError('');

            setOptionsLoading(false);

            return;
        }

        const controller =
            new AbortController();

        setOptionsLoading(true);
        setOptionsError('');
        setOptions(emptyOptions);

        fetchKitchenFoodReleaseOptions(
            {
                date_from: dateFrom,

                date_to: dateTo,
            },
            controller.signal,
        )
            .then(response => {

                if (!controller.signal.aborted) {
                    setOptions(response.options);
                }
            })
            .catch((exception: unknown) => {

                if (controller.signal.aborted) {
                    return;
                }

                setOptionsError(
                    getErrorMessage(
                        exception,
                        'Pilihan filter gagal dimuat.',
                    ),
                );
            })
            .finally(() => {

                if (!controller.signal.aborted) {
                    setOptionsLoading(false);
                }
            });

        return () => {
            controller.abort();
        };

    }, [
        initializing,
        dateFrom,
        dateTo,
        dateRangeError,
        revision,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Update Draft Filter
    |--------------------------------------------------------------------------
    */

    function updateFilter(
        field: KitchenReleaseFilterField,
        value: string,
    ): void {

        setFilterError('');

        setDraft(previous => {

            const next = {

                ...previous,

                [field]: value,

                page: 1,
            };

            /*
             * Dropdown options depend on
             * the selected operational dates.
             */

            if (
                (
                    field === 'date_from'
                    || field === 'date_to'
                )
                && previous[field] !== value
            ) {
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
    | Apply Filters
    |--------------------------------------------------------------------------
    */

    function applyFilters(): void {

        const validationError =
            validateDateRange(draft);

        if (validationError) {

            setFilterError(validationError);

            return;
        }

        const next = {

            ...draft,

            q: draft.q.trim(),

            page: 1,
        };

        setFilterError('');

        setLoading(true);

        setResult(null);

        setDraft(next);

        setApplied(next);
    }

    /*
    |--------------------------------------------------------------------------
    | Reset Filters
    |--------------------------------------------------------------------------
    */

    function resetFilters(): void {

        const next =
            createDefaultFilters(defaultDate);

        setFilterError('');

        setLoading(true);

        setResult(null);

        setDraft(next);

        setApplied(next);
    }

    /*
    |--------------------------------------------------------------------------
    | Pagination
    |--------------------------------------------------------------------------
    */

    function changePage(page: number): void {

        if (
            loading
            || !applied
            || !result
            || page < 1
            || page > result.pagination.last_page
            || page === result.pagination.current_page
        ) {
            return;
        }

        setLoading(true);

        setResult(null);

        setApplied({
            ...applied,

            page,
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Refresh Current Results
    |--------------------------------------------------------------------------
    */

    function refresh(): void {

        if (!applied) {
            return;
        }

        setLoading(true);

        setResult(null);

        setRevision(value => value + 1);
    }

    const hasUnappliedFilters =
        applied !== null
        && (
            draft.q !== applied.q
            || draft.date_from !== applied.date_from
            || draft.date_to !== applied.date_to
            || draft.shift_id !== applied.shift_id
            || draft.menu_item_id !== applied.menu_item_id
            || draft.recorded_by_employee_id
            !== applied.recorded_by_employee_id
        );

    return {

        initializing,

        contextWarning,

        draft,

        applied,

        result,

        options,

        loading,

        optionsLoading,

        error,

        optionsError,

        filterError,

        dateRangeError,

        hasUnappliedFilters,

        updateFilter,

        applyFilters,

        resetFilters,

        changePage,

        refresh,
    };
}