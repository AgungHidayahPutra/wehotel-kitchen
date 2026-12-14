export interface OrderLocationOption {
    id: number;
    code: string;
    name: string;
}

export interface OrderLocationCategory {
    id: number;
    code: string;
    name: string;
}

export interface OrderLocationOverview
    extends OrderLocationOption {
    category: OrderLocationCategory;

    active_sessions_count: number;
}

export interface OrderLocationOverviewResponse {
    data: OrderLocationOverview[];
}

export interface OrderSession {
    id: number;
    session_number: string;
    guest_name: string | null;
    status: 'open' | 'closed';

    current_location_id: number;

    location: OrderLocationOption & {
        is_active: boolean;
    };

    opened_by_user_id: number;
    opened_at: string;
    closed_at: string | null;

    orders_count: number;
    ordered_quantity: number;
    latest_event_id: number | null;
}

export interface OrderSessionPage {
    data: OrderSession[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

export interface CreateSessionPayload {
    location_id: number;
    guest_name: string | null;
    request_key: string;
}

export interface CreateSessionResponse {
    message: string;
    session: OrderSession;
    replayed: boolean;
}

export interface PendingSessionRequest {
    location: OrderLocationOption;
    payload: CreateSessionPayload;
}