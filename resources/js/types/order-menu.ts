export type OrderMenuItemType =
    'food' | 'beverage';

export interface OrderMenuOption {
    id: number;
    code: string;
    name: string;
}

export interface OrderMenuGroupOption
    extends OrderMenuOption {
    category_id: number;
}

export interface OrderMenuItem {
    id: number;
    code: string;
    name: string;

    item_type: OrderMenuItemType;
    is_favorite: boolean;

    category: OrderMenuOption;
    group: OrderMenuOption | null;
    station: OrderMenuOption;
}

export interface OrderMenuFilters {
    q: string;

    item_type: 'all' | OrderMenuItemType;

    category_id: number | null;
    group_id: number | null;

    favorites_only: boolean;

    page: number;
}

export interface OrderMenuFilterOptions {
    categories: OrderMenuOption[];

    groups: OrderMenuGroupOption[];
}

export interface OrderMenuPage {
    data: OrderMenuItem[];

    current_page: number;
    last_page: number;
    per_page: number;

    total: number;
    from: number | null;
    to: number | null;

    options: OrderMenuFilterOptions;
}

export const DEFAULT_ORDER_MENU_FILTERS: OrderMenuFilters = {
    q: '',
    item_type: 'all',
    category_id: null,
    group_id: null,
    favorites_only: false,
    page: 1,
};