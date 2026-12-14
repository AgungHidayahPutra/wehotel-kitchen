/*
|--------------------------------------------------------------------------
| WE KITCHEN — Pending Session Recovery
|--------------------------------------------------------------------------
*/

export type PendingRecoveryKind =
    | 'order'
    | 'transfer'
    | 'guest'
    | 'cancel'
    | 'close';

export interface PendingRecoveryItem {
    sessionId: number;

    kinds: PendingRecoveryKind[];
}

export interface PendingRecoveryResult {
    items: PendingRecoveryItem[];

    error: string;
}

export const RECOVERY_LABELS: Record<
    PendingRecoveryKind,
    string
> = {
    order: 'Pengiriman Captain Order',

    transfer: 'Perpindahan lokasi',

    guest: 'Perubahan identitas tamu',

    cancel: 'Pembatalan sesi',

    close: 'Penutupan sesi',
};

/*
|--------------------------------------------------------------------------
| Read Pending Session Keys
|--------------------------------------------------------------------------
*/

export function readPendingRecoveries(
    username: string,
): PendingRecoveryResult {
    const prefixes: {
        kind: PendingRecoveryKind;
        prefix: string;
    }[] = [
            {
                kind: 'order',

                prefix:
                    `we-kitchen:pending-order:v1:${encodeURIComponent(username)}:`,
            },

            {
                kind: 'transfer',

                prefix:
                    `we-kitchen:pending-transfer:${username}:`,
            },

            {
                kind: 'guest',

                prefix:
                    `we-kitchen:pending-guest:${username}:`,
            },

            {
                kind: 'cancel',

                prefix:
                    `we-kitchen:pending-cancel:${username}:`,
            },

            {
                kind: 'close',
                prefix:
                    `we-kitchen:pending-close:${encodeURIComponent(username)}:`,
            },
        ];

    const grouped = new Map<
        number,
        Set<PendingRecoveryKind>
    >();

    let invalidKey = false;

    try {
        const storage =
            window.sessionStorage;

        for (
            let index = 0;
            index < storage.length;
            index++
        ) {
            const key = storage.key(index);

            if (!key) continue;

            for (const entry of prefixes) {
                if (
                    !key.startsWith(entry.prefix)
                ) {
                    continue;
                }

                const rawId = key.slice(
                    entry.prefix.length,
                );

                if (!/^[1-9]\d*$/.test(rawId)) {
                    invalidKey = true;

                    continue;
                }

                const sessionId =
                    Number(rawId);

                if (
                    !Number.isSafeInteger(sessionId)
                    || sessionId < 1
                ) {
                    invalidKey = true;

                    continue;
                }

                const kinds =
                    grouped.get(sessionId)
                    ?? new Set<PendingRecoveryKind>();

                kinds.add(entry.kind);

                grouped.set(
                    sessionId,
                    kinds,
                );
            }
        }

        const items = Array.from(
            grouped.entries(),
        )
            .map(([sessionId, kinds]) => ({
                sessionId,

                kinds: Array.from(kinds),
            }))
            .sort(
                (first, second) =>
                    first.sessionId
                    - second.sessionId,
            );

        return {
            items,

            error: invalidKey
                ? 'Terdapat key request sementara yang tidak valid. Hubungi administrator sebelum menghapus data penyimpanan browser.'
                : '',
        };

    } catch {
        return {
            items: [],

            error:
                'Penyimpanan request sementara tidak dapat diperiksa.',
        };
    }
}