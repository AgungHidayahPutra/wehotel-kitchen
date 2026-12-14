import type {
    OrderMenuItemType,
} from '@/types/order-menu';

export const MAX_CART_LINES = 100;
export const MAX_LINE_QUANTITY = 99;
export const MAX_ORDER_NOTES = 500;

export interface CartMenuSnapshot {
    id: number;
    code: string;
    name: string;

    item_type: OrderMenuItemType;

    station_code: string;
    station_name: string;
}

export interface OrderCartLine {
    id: string;

    menu: CartMenuSnapshot;

    quantity: number;

    notes: string;
}

export interface OrderCartDraft {
    lines: OrderCartLine[];

    notes: string;
}

export function emptyCart(): OrderCartDraft {
    return {
        lines: [],
        notes: '',
    };
}