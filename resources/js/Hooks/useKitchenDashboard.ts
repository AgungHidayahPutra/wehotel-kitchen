import {
    useEffect,
    useState,
} from 'react';

import {
    fetchKitchenDashboard,
} from '@/Services/kitchenDashboardApi';

import type {
    KitchenDashboardResponse,
} from '@/types/kitchen-dashboard';

const REFRESH_INTERVAL = 30_000;

export default function useKitchenDashboard() {

    const [data, setData] =
        useState<KitchenDashboardResponse | null>(
            null,
        );

    const [refreshing, setRefreshing] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [revision, setRevision] =
        useState(0);

    useEffect(() => {

        let disposed = false;

        let controller: AbortController | null =
            null;

        /*
         * Prevent concurrent dashboard requests.
         */

        async function load() {

            if (disposed || controller !== null) {
                return;
            }

            const currentController =
                new AbortController();

            controller = currentController;

            setRefreshing(true);

            try {

                const response =
                    await fetchKitchenDashboard(
                        currentController.signal,
                    );

                if (
                    disposed
                    || currentController.signal.aborted
                ) {
                    return;
                }

                setData(response);

                setError(null);

            } catch (exception) {

                if (
                    disposed
                    || currentController.signal.aborted
                ) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Dashboard Kitchen tidak dapat dimuat.',
                );

            } finally {

                if (controller === currentController) {
                    controller = null;
                }

                if (
                    !disposed
                    && !currentController.signal.aborted
                ) {
                    setRefreshing(false);
                }
            }
        }

        /*
         * Initial request.
         */

        void load();

        /*
         * Refresh only when the page is visible.
         */

        const interval = window.setInterval(() => {

            if (!document.hidden) {
                void load();
            }

        }, REFRESH_INTERVAL);

        function handleVisibility() {

            if (!document.hidden) {
                void load();
            }
        }

        window.addEventListener(
            'focus',
            handleVisibility,
        );

        document.addEventListener(
            'visibilitychange',
            handleVisibility,
        );

        return () => {

            disposed = true;

            controller?.abort();

            window.clearInterval(interval);

            window.removeEventListener(
                'focus',
                handleVisibility,
            );

            document.removeEventListener(
                'visibilitychange',
                handleVisibility,
            );
        };

    }, [revision]);

    function refresh() {

        setRevision(
            (current) => current + 1,
        );
    }

    return {

        data,

        error,

        refreshing,

        loading: data === null && refreshing,

        refresh,
    };
}