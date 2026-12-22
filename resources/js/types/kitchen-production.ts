import type {
    KitchenItemStatus,
    KitchenOrderPagination,
} from '@/types/kitchen-orders';

export type KitchenProductionStatus =
    | 'pending'
    | 'partial'
    | 'completed'
    | 'completed_with_cancellation'
    | 'cancelled';

export interface KitchenProductionQuantities {
    total_quantity: number;
    released_quantity: number;
    cancelled_quantity: number;
    remaining_quantity: number;
}

export interface KitchenProductionOrder
    extends KitchenProductionQuantities {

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
    active_items_count: number;

    production_status: KitchenProductionStatus;
}

export interface KitchenProductionItem {
    id: number;
    line_number: number;

    menu_item_id: number;
    menu_code: string;
    menu_name: string;

    item_type: string;

    station_code: string;
    station_name: string;

    quantity: number;

    released_quantity: number;
    cancelled_quantity: number;
    remaining_quantity: number;

    notes: string | null;

    status: KitchenItemStatus;

    is_cancelled: boolean;
}

export interface KitchenProductionOrderDetail
    extends KitchenProductionOrder {

    notes: string | null;

    items: KitchenProductionItem[];
}

export interface KitchenProductionSummary
    extends KitchenProductionQuantities {

    order_count: number;
    pending_count: number;
    partial_count: number;
    completed_count: number;
    cancelled_count: number;
}

export interface KitchenProductionFilters {
    date_from: string;
    date_to: string;
    q: string;
    production_status: KitchenProductionStatus | '';
    page: number;
}

export type KitchenProductionFilterDraft =
    Omit<KitchenProductionFilters, 'page'>;

export interface KitchenProductionListResponse {
    summary: KitchenProductionSummary;

    orders: KitchenProductionOrder[];

    pagination: KitchenOrderPagination;
}

export interface KitchenProductionDetailResponse {
    order: KitchenProductionOrderDetail;
}