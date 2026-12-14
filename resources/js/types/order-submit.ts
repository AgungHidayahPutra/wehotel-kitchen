import type {
    OrderMenuItemType,
} from '@/types/order-menu';

export interface SubmitOrderItem {
    menu_item_id: number;

    quantity: number;

    notes: string | null;
}

export interface SubmitOrderPayload {
    request_key: string;

    expected_event_id: number;

    notes: string | null;

    items: SubmitOrderItem[];
}

export interface CaptainOrderItemDetail {
    id: number;
    line_number: number;

    menu_item_id: number;
    menu_code: string;
    menu_name: string;

    item_type: OrderMenuItemType;

    station_code: string;
    station_name: string;

    quantity: number;

    notes: string | null;

    status: string;
}

export interface CaptainOrderDetail {
    id: number;

    order_session_id: number;

    co_number: string;
    co_date: string;
    sequence: number;

    status: string;

    order_location_id: number;
    location_code: string;
    location_name: string;

    guest_name: string | null;

    created_by_user_id: number;
    created_by_employee_id: number;

    writer_name: string;
    writer_username: string;
    writer_employee_code: string;

    ordered_at: string;

    notes: string | null;

    items_count: number;

    total_quantity: number;
    kitchen_quantity: number;
    resto_quantity: number;

    items: CaptainOrderItemDetail[];
}

export interface SubmitOrderResponse {
    message: string;

    order: CaptainOrderDetail;

    replayed: boolean;
}

export interface PendingOrderSubmission {
    session_id: number;

    payload: SubmitOrderPayload;
}