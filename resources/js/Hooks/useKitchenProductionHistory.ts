import {
    useEffect,
    useState,
} from 'react';

import {
    fetchKitchenProductionOrders,
} from '@/Services/kitchenProductionApi';

import type {
    KitchenProductionFilters,
    KitchenProductionFilterDraft,
    KitchenProductionListResponse,
} from '@/types/kitchen-production';

const DEFAULT_DRAFT: KitchenProductionFilterDraft = {
    date_from: '',
    date_to: '',
    q: '',
    production_status: '',
};

const DEFAULT_FILTERS: KitchenProductionFilters = {
    ...DEFAULT_DRAFT,
    page: 1,
};

export default function useKitchenProductionHistory() {

    const [draft, setDraft] =
        useState<KitchenProductionFilterDraft>({
            ...DEFAULT_DRAFT,
        });

    const [applied, setApplied] =
        useState<KitchenProductionFilters>({
            ...DEFAULT_FILTERS,
        });

    const [result, setResult] =
        useState<KitchenProductionListResponse | null>(
            null,
        );

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [filterError, setFilterError] =
        useState<string | null>(null);

    const [revision, setRevision] =
        useState(0);

    /*
    |--------------------------------------------------------------------------
    | Load Production History
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const controller = new AbortController();

        setLoading(true);

        setError(null);

        setResult(null);

        async function load() {
            try {

                const response =
                    await fetchKitchenProductionOrders(
                        applied,
                        controller.signal,
                    );

                if (controller.signal.aborted) {
                    return;
                }

                setResult(response);

            } catch (exception) {

                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Riwayat produksi tidak dapat dimuat.',
                );

            } finally {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => {
            controller.abort();
        };

    }, [applied, revision]);

    /*
    |--------------------------------------------------------------------------
    | Draft Filters
    |--------------------------------------------------------------------------
    */

    function updateFilter<
        K extends keyof KitchenProductionFilterDraft
    >(
        field: K,
        value: KitchenProductionFilterDraft[K],
    ) {

        setDraft((current) => ({
            ...current,
            [field]: value,
        }));

        setFilterError(null);
    }

    /*
    |--------------------------------------------------------------------------
    | Apply Filters
    |--------------------------------------------------------------------------
    */

    function applyFilters() {

        if (
            Boolean(draft.date_from)
            !== Boolean(draft.date_to)
        ) {

            setFilterError(
                'Lengkapi kedua tanggal atau kosongkan keduanya.',
            );

            return;
        }

        if (
            draft.date_from
            && draft.date_to
            && draft.date_from > draft.date_to
        ) {

            setFilterError(
                'Tanggal mulai tidak boleh melebihi tanggal akhir.',
            );

            return;
        }

        setFilterError(null);

        setApplied({
            ...draft,
            q: draft.q.trim(),
            page: 1,
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Reset Filters
    |--------------------------------------------------------------------------
    */

    function resetFilters() {

        setDraft({
            ...DEFAULT_DRAFT,
        });

        setApplied({
            ...DEFAULT_FILTERS,
        });

        setFilterError(null);
    }

    /*
    |--------------------------------------------------------------------------
    | Pagination and Refresh
    |--------------------------------------------------------------------------
    */

    function goToPage(page: number) {

        if (
            loading
            || !result
            || page < 1
            || page > result.pagination.last_page
        ) {
            return;
        }

        setApplied((current) => ({
            ...current,
            page,
        }));
    }

    function refresh() {

        setRevision(
            (current) => current + 1,
        );
    }

    const hasUnappliedFilters =
        draft.date_from !== applied.date_from
        || draft.date_to !== applied.date_to
        || draft.q.trim() !== applied.q
        || draft.production_status
        !== applied.production_status;

    return {

        draft,

        applied,

        result,

        loading,

        error,

        filterError,

        hasUnappliedFilters,

        updateFilter,

        applyFilters,

        resetFilters,

        goToPage,

        refresh,
    };
}