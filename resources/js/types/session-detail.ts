import type {
    OrderSession,
} from '@/types/orders';

import type {
    CaptainOrderDetail,
} from '@/types/order-submit';

export interface SessionOrderSummary {
    id: number;
    co_number: string;

    location_code: string;
    location_name?: string;

    writer_name?: string;
    ordered_at?: string;

    status?: string;

    items_count: number;
    original_quantity: number;
    total_quantity: number;
    kitchen_quantity: number;
    resto_quantity: number;
}

export interface SessionDetailPage<T> {
    data: T[];

    current_page: number;
    last_page: number;
    total: number;

    from: number | null;
    to: number | null;

    prev_page_url: string | null;
    next_page_url: string | null;
}

export interface SessionDetailResponse {
    session: OrderSession;

    orders: SessionDetailPage<SessionOrderSummary>;

    events: SessionDetailPage<SessionLocationEvent>;

    menu_summary: SessionMenuSummary;
}

export interface CaptainOrderDetailResponse {
    order: CaptainOrderDetail;
}

export interface SessionLocationEvent {
    id: number;

    event_type: string;

    from_location_id: number | null;
    from_location_code: string | null;
    from_location_name: string | null;

    to_location_id: number | null;
    to_location_code: string | null;
    to_location_name: string | null;

    actor_name: string;
    actor_username: string;

    occurred_at: string;

    previous_guest_name?: string | null;
    new_guest_name?: string | null;
}

export interface TransferSessionPayload {
    location_id: number;
    expected_event_id: number;
    request_key: string;
}

export interface TransferSessionResponse {
    message: string;
    session: OrderSession;
    replayed: boolean;
}

export interface PendingSessionTransfer {
    payload: TransferSessionPayload;

    from_code: string;
    to_code: string;
    to_name: string;
}

export interface SessionMenuSummaryItem {
    menu_item_id: number | null;

    menu_code: string;
    menu_name: string;

    item_type: 'food' | 'beverage';

    station_code: string;
    station_name: string;

    total_quantity: number;

    orders_count: number;
}

export interface SessionMenuSummary {
    menu_count: number;

    total_quantity: number;
    kitchen_quantity: number;
    resto_quantity: number;

    items: SessionMenuSummaryItem[];
}

export interface UpdateGuestPayload {
    guest_name: string | null;

    expected_event_id: number;

    request_key: string;
}

export type UpdateGuestResponse =
    TransferSessionResponse;

export interface CancelSessionPayload {
    expected_event_id: number;

    request_key: string;
}

export type CancelSessionResponse =
    TransferSessionResponse;

/*
|--------------------------------------------------------------------------
| Close Session Types
|--------------------------------------------------------------------------
*/

export interface CloseSessionPayload {
    expected_event_id: number;

    expected_orders_count: number;

    request_key: string;
}

export interface CloseSessionResponse {
    message: string;

    session: OrderSession;

    replayed: boolean;
}

export interface PendingSessionClosure {
    session_id: number;

    payload: CloseSessionPayload;
}