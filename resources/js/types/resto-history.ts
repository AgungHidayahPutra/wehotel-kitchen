import type {
    OrderSession,
} from '@/types/orders';

/*
|--------------------------------------------------------------------------
| History Date Filters
|--------------------------------------------------------------------------
*/

export type HistoryPeriod =
    | 'all'
    | 'today'
    | 'yesterday'
    | 'last_7_days'
    | 'this_month'
    | 'custom';

export interface HistoryDateFilters {
    period: HistoryPeriod;

    date_from: string | null;

    date_to: string | null;
}

export const DEFAULT_HISTORY_DATE_FILTERS:
    HistoryDateFilters = {
    period: 'all',

    date_from: null,

    date_to: null,
};

/*
|--------------------------------------------------------------------------
| Session History Status
|--------------------------------------------------------------------------
*/

export type SessionHistoryStatus =
    | 'open'
    | 'cancelled'
    | 'closed';

/*
|--------------------------------------------------------------------------
| Session History Item
|--------------------------------------------------------------------------
*/

export interface SessionHistoryItem
    extends OrderSession {

    history_status: SessionHistoryStatus;

    is_cancelled: boolean;
}

/*
|--------------------------------------------------------------------------
| Session History Filters
|--------------------------------------------------------------------------
*/

export interface SessionHistoryFilters
    extends HistoryDateFilters {

    q: string;

    status: SessionHistoryStatus | 'all';

    location_id: number | null;

    opened_by_user_id: number | null;
}

/*
|--------------------------------------------------------------------------
| Pagination Response
|--------------------------------------------------------------------------
*/

export interface HistoryPage<T> {
    data: T[];

    current_page: number;

    last_page: number;

    per_page: number;

    total: number;

    from: number | null;

    to: number | null;

    prev_page_url: string | null;

    next_page_url: string | null;
}

export type SessionHistoryPage =
    HistoryPage<SessionHistoryItem> & {
        summary: SessionHistorySummary;
    };

/*
|--------------------------------------------------------------------------
| Default Filters
|--------------------------------------------------------------------------
*/

export const DEFAULT_SESSION_HISTORY_FILTERS:
    SessionHistoryFilters = {
    ...DEFAULT_HISTORY_DATE_FILTERS,

    q: '',

    status: 'all',

    location_id: null,

    opened_by_user_id: null,
};

/*
|--------------------------------------------------------------------------
| Captain Order History
|--------------------------------------------------------------------------
*/

export type CaptainOrderHistoryStatus =
    | 'submitted'
    | 'cancelled';

export interface CaptainOrderHistoryItem {
    id: number;

    order_session_id: number;
    session_number: string;

    co_number: string;
    co_date: string;
    sequence: number;

    status: CaptainOrderHistoryStatus;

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
}

export interface CaptainOrderHistoryFilters
    extends HistoryDateFilters {

    q: string;

    status: CaptainOrderHistoryStatus | 'all';

    location_id: number | null;

    session_id: number | null;

    created_by_user_id: number | null;
}

export type CaptainOrderHistoryPage =
    HistoryPage<CaptainOrderHistoryItem> & {
        summary: CaptainOrderHistorySummary;
    };

export const DEFAULT_CAPTAIN_ORDER_HISTORY_FILTERS:
    CaptainOrderHistoryFilters = {
    ...DEFAULT_HISTORY_DATE_FILTERS,

    q: '',

    status: 'all',

    location_id: null,

    session_id: null,

    created_by_user_id: null,
};

/*
|--------------------------------------------------------------------------
| History Staff Options
|--------------------------------------------------------------------------
*/

export interface HistoryStaffOption {
    id: number;

    name: string;

    username: string;

    employee_code: string | null;

    is_active: boolean;
}

export interface HistoryStaffOptions {
    session_openers: HistoryStaffOption[];

    co_writers: HistoryStaffOption[];
}

/*
|--------------------------------------------------------------------------
| History Summary
|--------------------------------------------------------------------------
*/

export interface SessionHistorySummary {
    total_sessions: number;

    open_sessions: number;

    cancelled_sessions: number;

    closed_sessions: number;
}

export interface CaptainOrderHistorySummary {
    total_orders: number;

    total_quantity: number;

    kitchen_quantity: number;

    resto_quantity: number;
}