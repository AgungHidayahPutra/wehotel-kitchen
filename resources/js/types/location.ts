export interface LocationCategory {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
}

export interface OrderLocation {
    id: number;
    location_category_id: number;
    code: string;
    name: string;
    is_active: boolean;
    category: LocationCategory;
}

export interface RestoLocation {
    id: number;
    location_category_id: number;
    code: string;
    name: string;
    category: Pick<
        LocationCategory,
        'id' | 'code' | 'name'
    >;
}

export type LocationMasterKind =
    | 'categories'
    | 'locations';

export interface LocationMasterRecord {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
    location_category_id?: number;
    category?: LocationCategory;
}

export interface LocationFilters {
    q: string;
    status: 'all' | 'active' | 'inactive';
}

export interface LocationFormData {
    code: string;
    name: string;
    location_category_id: string;
    is_active: boolean;
}

export interface PaginatedData<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
}