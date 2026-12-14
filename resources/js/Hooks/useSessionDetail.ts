import {
    useEffect,
    useState,
} from 'react';

import {
    fetchRestoSessionDetail,
} from '@/Services/restoOrderApi';

import type {
    SessionDetailResponse,
} from '@/types/session-detail';

export function useSessionDetail(
    sessionId: number,
) {
    const [data, setData] =
        useState<SessionDetailResponse | null>(null);

    const [query, setQuery] =
        useState('');

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState('');

    const [revision, setRevision] =
        useState(0);

    useEffect(() => {
        const controller =
            new AbortController();

        setLoading(true);
        setError('');

        fetchRestoSessionDetail(
            sessionId,
            query,
            controller.signal,
        )
            .then(response => {
                if (!controller.signal.aborted) {
                    setData(response);
                }
            })
            .catch((exception: unknown) => {
                if (controller.signal.aborted) {
                    return;
                }

                setData(null);

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Detail sesi gagal dimuat.',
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
        sessionId,
        query,
        revision,
    ]);

    function refresh(
        resetPage = false,
    ) {
        setLoading(true);
        setError('');
        setData(null);

        if (resetPage) {
            setQuery('');
        }

        setRevision(value => value + 1);
    }

    function changePage(
        url: string | null,
    ) {
        if (!url || loading) {
            return;
        }

        try {
            const target = new URL(
                url,
                window.location.origin,
            );

            const expectedPath =
                `/resto/order-sessions/${sessionId}`;

            if (
                target.pathname !== expectedPath
            ) {
                throw new Error(
                    'Alamat pagination tidak sesuai.',
                );
            }

            if (target.search === query) {
                return;
            }

            setLoading(true);
            setData(null);
            setError('');

            setQuery(target.search);

        } catch {
            setError(
                'Halaman daftar CO tidak dapat dimuat.',
            );
        }
    }

    return {
        data,
        loading,
        error,

        refresh,
        changePage,
    };
}