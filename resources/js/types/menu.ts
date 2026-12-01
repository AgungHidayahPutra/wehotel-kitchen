export type MenuMasterKind =
    | 'items'
    | 'categories'
    | 'groups'
    | 'stations';

export type MenuItemType =
    | 'food'
    | 'beverage';

export interface MenuOption {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
}

export interface MenuGroupOption extends MenuOption {
    menu_category_id: number;
}

export interface MenuAlias {
    id: number;
    alias: string;
}

export interface MenuMasterRecord extends MenuOption {
    menu_category_id?: number;
    menu_group_id?: number | null;
    preparation_station_id?: number;

    category?: MenuOption;
    group?: MenuGroupOption | null;
    station?: MenuOption;

    item_type?: MenuItemType;
    is_available?: boolean;
    is_favorite?: boolean;

    aliases?: MenuAlias[];
}

export type MenuFormData = {
    code: string;
    name: string;
    menu_category_id: string;
    menu_group_id: string;
    preparation_station_id: string;
    item_type: MenuItemType;
    is_available: boolean;
    is_favorite: boolean;
    is_active: boolean;
    aliases: string;
};

export type MenuFilters = {
    q: string;

    status:
    | 'all'
    | 'active'
    | 'inactive';

    type:
    | 'all'
    | 'food'
    | 'beverage';

    availability:
    | 'all'
    | 'available'
    | 'unavailable';

    category_id: string;
};

export const MENU_MASTER_LABELS:
    Record<MenuMasterKind, string> = {
    items: 'Daftar Menu',
    categories: 'Kategori Menu',
    groups: 'Kelompok Menu',
    stations: 'Tujuan Produksi',
};