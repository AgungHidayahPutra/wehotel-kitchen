import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import {
    fetchKitchenShiftOverview,
} from '@/Services/kitchenShiftOverviewApi';

import type {
    KitchenShiftOverviewResponse,
} from '@/types/kitchen-shift-overview';

const REFRESH_INTERVAL = 30_000;

export function useKitchenShiftOverview() {

    const [data, setData] =
        useState<KitchenShiftOverviewResponse | null>(
            null,
        );

    const [refreshing, setRefreshing] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [revision, setRevision] =
        useState(0);

    const refresh = useCallback(() => {

        setRevision(
            (current) => current + 1,
        );

    }, []);

    useEffect(() => {

        let disposed = false;

        let pending: AbortController | null = null;

        async function load() {

            if (disposed || pending) {
                return;
            }

            const controller =
                new AbortController();

            pending = controller;

            setRefreshing(true);

            try {

                const response =
                    await fetchKitchenShiftOverview(
                        controller.signal,
                    );

                if (!disposed) {

                    setData(response);

                    setError(null);
                }

            } catch (exception) {

                if (
                    disposed ||
                    controller.signal.aborted
                ) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Informasi sesi shift tidak dapat dimuat.',
                );

            } finally {

                if (pending === controller) {
                    pending = null;
                }

                if (!disposed) {
                    setRefreshing(false);
                }
            }
        }

        function refreshWhenVisible() {

            if (
                document.visibilityState === 'visible'
            ) {
                void load();
            }
        }

        void load();

        const timer = window.setInterval(
            refreshWhenVisible,
            REFRESH_INTERVAL,
        );

        window.addEventListener(
            'focus',
            refreshWhenVisible,
        );

        document.addEventListener(
            'visibilitychange',
            refreshWhenVisible,
        );

        return () => {

            disposed = true;

            pending?.abort();

            window.clearInterval(timer);

            window.removeEventListener(
                'focus',
                refreshWhenVisible,
            );

            document.removeEventListener(
                'visibilitychange',
                refreshWhenVisible,
            );
        };

    }, [revision]);

    return {
        data,
        refreshing,
        error,
        refresh,
    };
}