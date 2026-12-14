import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import {
    fetchRestoSessionHistory,
} from '@/Services/restoOrderApi';

import {
    DEFAULT_SESSION_HISTORY_FILTERS,
} from '@/types/resto-history';

import type {
    SessionHistoryFilters,
    SessionHistoryPage,
} from '@/types/resto-history';

interface HistoryResult {
    key: string;

    data: SessionHistoryPage | null;

    error: string;
}

/*
|--------------------------------------------------------------------------
| Session History Hook
|--------------------------------------------------------------------------
*/

export function useSessionHistory() {

    const [filters, setFilters] =
        useState<SessionHistoryFilters>({
            ...DEFAULT_SESSION_HISTORY_FILTERS,
        });

    const [page, setPage] =
        useState(1);

    const [revision, setRevision] =
        useState(0);

    const [result, setResult] =
        useState<HistoryResult | null>(
            null,
        );

    /*
     * Identify the latest request.
     *
     * Prevent old responses from being
     * displayed under newer filters.
     */

    const requestKey = JSON.stringify({
        filters,
        page,
        revision,
    });

    const currentResult =
        result?.key === requestKey
            ? result
            : null;

    const data =
        currentResult?.data ?? null;

    const loading =
        currentResult === null;

    const error =
        currentResult?.error ?? '';

    /*
    |--------------------------------------------------------------------------
    | Fetch History
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        const controller =
            new AbortController();

        let active = true;

        let timedOut = false;

        const timeout =
            window.setTimeout(() => {
                timedOut = true;

                controller.abort();
            }, 20000);

        async function load() {
            try {
                const response =
                    await fetchRestoSessionHistory(
                        filters,
                        page,
                        controller.signal,
                    );

                if (
                    !active
                    || controller.signal.aborted
                ) {
                    return;
                }

                setResult({
                    key: requestKey,

                    data: response,

                    error: '',
                });

            } catch (exception: unknown) {
                if (!active) {
                    return;
                }

                if (
                    controller.signal.aborted
                    && !timedOut
                ) {
                    return;
                }

                setResult({
                    key: requestKey,

                    data: null,

                    error: timedOut
                        ? 'Waktu pengambilan riwayat habis. Silakan coba lagi.'
                        : exception instanceof Error
                            ? exception.message
                            : 'Riwayat sesi belum dapat dimuat.',
                });

            } finally {
                window.clearTimeout(
                    timeout,
                );
            }
        }

        void load();

        return () => {
            active = false;

            controller.abort();

            window.clearTimeout(
                timeout,
            );
        };

    }, [
        filters,
        page,
        requestKey,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Update Filters
    |--------------------------------------------------------------------------
    */

    const updateFilters = useCallback(
        (
            changes: Partial<SessionHistoryFilters>,
        ) => {
            setFilters(previous => ({
                ...previous,

                ...changes,
            }));

            setPage(1);

            setRevision(previous =>
                previous + 1,
            );
        },
        [],
    );

    /*
    |--------------------------------------------------------------------------
    | Reset Filters
    |--------------------------------------------------------------------------
    */

    function resetFilters() {
        setFilters({
            ...DEFAULT_SESSION_HISTORY_FILTERS,
        });

        setPage(1);

        setRevision(previous =>
            previous + 1,
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Pagination
    |--------------------------------------------------------------------------
    */

    function changePage(
        nextPage: number,
    ) {
        if (
            loading
            || !data
            || !Number.isInteger(nextPage)
            || nextPage < 1
            || nextPage > data.last_page
            || nextPage === page
        ) {
            return;
        }

        setPage(nextPage);
    }

    /*
    |--------------------------------------------------------------------------
    | Refresh
    |--------------------------------------------------------------------------
    */

    function refresh() {
        setRevision(previous =>
            previous + 1,
        );
    }

    return {
        filters,

        page,

        data,

        loading,

        error,

        updateFilters,

        resetFilters,

        changePage,

        refresh,
    };
}

export type SessionHistoryState =
    ReturnType<typeof useSessionHistory>;