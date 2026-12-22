export type KitchenItemStatus =
    | 'new'
    | 'preparing'
    | 'ready'
    | 'released'
    | 'cancelled';

export type KitchenReleaseStatus =
    | 'pending'
    | 'partial'
    | 'released';

export interface KitchenReleaseProgress {
    released_quantity: number;
    remaining_quantity: number;
    release_status: KitchenReleaseStatus;
}

export interface KitchenCaptainOrder
    extends KitchenReleaseProgress {

    id: number;
    order_session_id: number;

    co_number: string;
    co_date: string | null;
    ordered_at: string | null;

    location_code: string;
    location_name: string;

    guest_name: string | null;
    writer_name: string;

    status: 'submitted' | 'cancelled';

    items_count: number;
    total_quantity: number;
}

export interface KitchenCaptainOrderItem
    extends KitchenReleaseProgress {

    id: number;
    line_number: number;

    menu_code: string;
    menu_name: string;

    item_type: string;

    station_code: string;
    station_name: string;

    quantity: number;

    notes: string | null;

    status: KitchenItemStatus;

    can_release: boolean;
}

export interface KitchenCaptainOrderDetail
    extends KitchenCaptainOrder {

    notes: string | null;

    items: KitchenCaptainOrderItem[];
}

export interface KitchenOrderPagination {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
}

export interface KitchenOrderFilters {
    q: string;
    date: string;
    page: number;
}

export interface KitchenOrderListResponse {
    orders: KitchenCaptainOrder[];

    pagination: KitchenOrderPagination;
}

export interface KitchenOrderDetailResponse {
    order: KitchenCaptainOrderDetail;
}

/*
|--------------------------------------------------------------------------
| Kitchen Food Release
|--------------------------------------------------------------------------
*/

export interface KitchenFoodReleasePayload {
    request_key: string;
    quantity: number;
}

export interface KitchenFoodReleaseResponse {
    message: string;

    replayed: boolean;

    release: {
        id: number;
        captain_order_id: number;
        captain_order_item_id: number;

        quantity: number;

        released_at: string;
        operational_date: string;

        shift_code: string;
        shift_name: string;
    };

    item: {
        id: number;
        captain_order_id: number;

        quantity: number;
        released_quantity: number;
        remaining_quantity: number;

        status: KitchenItemStatus;
    };
}
