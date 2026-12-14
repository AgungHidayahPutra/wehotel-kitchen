import {
    useEffect,
    useState,
} from 'react';

import {
    createRequestKey,
} from '@/Services/restoOrderApi';

import type {
    OrderMenuItem,
} from '@/types/order-menu';

import type {
    CartMenuSnapshot,
    OrderCartDraft,
    OrderCartLine,
} from '@/types/order-cart';

import {
    emptyCart,
    MAX_CART_LINES,
    MAX_LINE_QUANTITY,
    MAX_ORDER_NOTES,
} from '@/types/order-cart';

/*
|--------------------------------------------------------------------------
| Storage Helpers
|--------------------------------------------------------------------------
*/

function storageKey(
    username: string,
    sessionId: number,
): string {
    return [
        'we-kitchen',
        'order-cart',
        'v1',
        encodeURIComponent(username),
        sessionId,
    ].join(':');
}

function isValidMenu(
    value: unknown,
): value is CartMenuSnapshot {
    if (
        typeof value !== 'object'
        || value === null
    ) {
        return false;
    }

    const menu =
        value as Partial<CartMenuSnapshot>;

    return (
        typeof menu.id === 'number'
        && Number.isInteger(menu.id)
        && menu.id > 0
        && typeof menu.code === 'string'
        && typeof menu.name === 'string'
        && (
            menu.item_type === 'food'
            || menu.item_type === 'beverage'
        )
        && (
            menu.station_code === 'KITCHEN'
            || menu.station_code === 'RESTO'
        )
        && typeof menu.station_name === 'string'
    );
}

function isValidLine(
    value: unknown,
): value is OrderCartLine {
    if (
        typeof value !== 'object'
        || value === null
    ) {
        return false;
    }

    const line =
        value as Partial<OrderCartLine>;

    return (
        typeof line.id === 'string'
        && line.id.length > 0
        && isValidMenu(line.menu)
        && typeof line.quantity === 'number'
        && Number.isInteger(line.quantity)
        && line.quantity >= 1
        && line.quantity <= MAX_LINE_QUANTITY
        && typeof line.notes === 'string'
        && line.notes.length <= MAX_ORDER_NOTES
    );
}

function readDraft(key: string): {
    draft: OrderCartDraft;
    warning: string;
} {
    if (typeof window === 'undefined') {
        return {
            draft: emptyCart(),
            warning: '',
        };
    }

    try {
        const raw =
            window.sessionStorage.getItem(key);

        if (!raw) {
            return {
                draft: emptyCart(),
                warning: '',
            };
        }

        const data = JSON.parse(raw) as Partial<OrderCartDraft>;

        if (
            !data
            || !Array.isArray(data.lines)
            || data.lines.length > MAX_CART_LINES
            || !data.lines.every(isValidLine)
            || new Set(
                data.lines.map(line => line.id),
            ).size !== data.lines.length
            || typeof data.notes !== 'string'
            || data.notes.length > MAX_ORDER_NOTES
        ) {
            throw new Error('Invalid cart draft');
        }

        return {
            draft: {
                lines: data.lines,
                notes: data.notes,
            },

            warning: '',
        };

    } catch {
        return {
            draft: emptyCart(),

            warning:
                'Draft sebelumnya tidak dapat dipulihkan. Periksa kembali pesanan tamu.',
        };
    }
}

function snapshot(
    menu: OrderMenuItem,
): CartMenuSnapshot {
    return {
        id: menu.id,
        code: menu.code,
        name: menu.name,
        item_type: menu.item_type,

        station_code: menu.station.code,
        station_name: menu.station.name,
    };
}

/*
|--------------------------------------------------------------------------
| Order Cart Hook
|--------------------------------------------------------------------------
*/

export function useOrderCart(
    username: string,
    sessionId: number,
) {
    const key = storageKey(
        username,
        sessionId,
    );

    const [initial] = useState(
        () => readDraft(key),
    );

    const [draft, setDraft] =
        useState<OrderCartDraft>(
            initial.draft,
        );

    const [storageError, setStorageError] =
        useState('');

    /*
     * Save draft on every change.
     */

    useEffect(() => {
        try {
            if (
                draft.lines.length === 0
                && draft.notes === ''
            ) {
                window.sessionStorage.removeItem(key);
            } else {
                window.sessionStorage.setItem(
                    key,
                    JSON.stringify(draft),
                );
            }

            setStorageError('');

        } catch {
            setStorageError(
                'Draft tidak dapat disimpan di browser. Jangan tutup atau muat ulang halaman sebelum pesanan diselesaikan.',
            );
        }
    }, [
        key,
        draft,
    ]);

    /*
    |--------------------------------------------------------------------------
    | Quantity Summary
    |--------------------------------------------------------------------------
    */

    const totalQuantity = draft.lines.reduce(
        (total, line) =>
            total + line.quantity,
        0,
    );

    const kitchenQuantity = draft.lines.reduce(
        (total, line) =>
            line.menu.station_code === 'KITCHEN'
                ? total + line.quantity
                : total,
        0,
    );

    const restoStationQuantity =
        totalQuantity - kitchenQuantity;

    function quantityFor(menuId: number): number {
        return draft.lines
            .filter(line => line.menu.id === menuId)
            .reduce(
                (total, line) =>
                    total + line.quantity,
                0,
            );
    }

    function canIncrease(menuId: number): boolean {
        const last = draft.lines
            .filter(line => line.menu.id === menuId)
            .at(-1);

        return last
            ? last.quantity < MAX_LINE_QUANTITY
            : draft.lines.length < MAX_CART_LINES;
    }

    /*
    |--------------------------------------------------------------------------
    | Quick Quantity Controls
    |--------------------------------------------------------------------------
    */

    function increase(menu: OrderMenuItem) {
        const id = createRequestKey();

        setDraft(previous => {
            const last = previous.lines
                .filter(line => line.menu.id === menu.id)
                .at(-1);

            if (last) {
                if (last.quantity >= MAX_LINE_QUANTITY) {
                    return previous;
                }

                return {
                    ...previous,

                    lines: previous.lines.map(line =>
                        line.id === last.id
                            ? {
                                ...line,
                                quantity: line.quantity + 1,
                            }
                            : line,
                    ),
                };
            }

            if (
                previous.lines.length >= MAX_CART_LINES
            ) {
                return previous;
            }

            return {
                ...previous,

                lines: [
                    ...previous.lines,
                    {
                        id,
                        menu: snapshot(menu),
                        quantity: 1,
                        notes: '',
                    },
                ],
            };
        });
    }

    function decrease(menuId: number) {
        setDraft(previous => {
            const last = previous.lines
                .filter(line => line.menu.id === menuId)
                .at(-1);

            if (!last) {
                return previous;
            }

            return {
                ...previous,

                lines: previous.lines
                    .map(line =>
                        line.id === last.id
                            ? {
                                ...line,
                                quantity: line.quantity - 1,
                            }
                            : line,
                    )
                    .filter(line => line.quantity > 0),
            };
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Individual Cart Lines
    |--------------------------------------------------------------------------
    */

    function setQuantity(
        lineId: string,
        quantity: number,
    ) {
        if (!Number.isFinite(quantity)) return;

        const normalized = Math.max(
            1,
            Math.min(
                MAX_LINE_QUANTITY,
                Math.trunc(quantity),
            ),
        );

        setDraft(previous => ({
            ...previous,

            lines: previous.lines.map(line =>
                line.id === lineId
                    ? {
                        ...line,
                        quantity: normalized,
                    }
                    : line,
            ),
        }));
    }

    function setLineNotes(
        lineId: string,
        notes: string,
    ) {
        setDraft(previous => ({
            ...previous,

            lines: previous.lines.map(line =>
                line.id === lineId
                    ? {
                        ...line,

                        notes: notes.slice(
                            0,
                            MAX_ORDER_NOTES,
                        ),
                    }
                    : line,
            ),
        }));
    }

    function setNotes(notes: string) {
        setDraft(previous => ({
            ...previous,

            notes: notes.slice(
                0,
                MAX_ORDER_NOTES,
            ),
        }));
    }

    function addVariant(lineId: string) {
        const id = createRequestKey();

        setDraft(previous => {
            if (
                previous.lines.length >= MAX_CART_LINES
            ) {
                return previous;
            }

            const source = previous.lines.find(
                line => line.id === lineId,
            );

            if (!source) {
                return previous;
            }

            return {
                ...previous,

                lines: [
                    ...previous.lines,
                    {
                        id,
                        menu: { ...source.menu },
                        quantity: 1,
                        notes: '',
                    },
                ],
            };
        });
    }

    function removeLine(lineId: string) {
        setDraft(previous => ({
            ...previous,

            lines: previous.lines.filter(
                line => line.id !== lineId,
            ),
        }));
    }

    function clearCart() {
        setDraft(emptyCart());
    }

    function clearSubmittedDraft() {
        window.sessionStorage.removeItem(key);

        setDraft(emptyCart());
    }

    return {
        draft,

        totalQuantity,
        kitchenQuantity,
        restoStationQuantity,

        lineCount: draft.lines.length,

        storageError,
        restorationWarning: initial.warning,

        quantityFor,
        canIncrease,

        increase,
        decrease,

        setQuantity,
        setLineNotes,
        setNotes,

        addVariant,
        removeLine,
        clearCart,
        clearSubmittedDraft,
    };
}

export type OrderCart =
    ReturnType<typeof useOrderCart>;