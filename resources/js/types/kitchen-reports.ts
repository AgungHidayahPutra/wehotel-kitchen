export type KitchenReportPeriodMode =
    | 'daily'
    | 'monthly'
    | 'range';

export type KitchenReportRosterStatus =
    | 'ready'
    | 'missing'
    | 'requires_review'
    | 'unknown';

export interface KitchenReportEmployee {
    employee_id: number;
    employee_code: string;
    employee_name: string;
}

export interface KitchenReportRow {
    captain_order_id: number;
    co_number: string;

    menu_item_id: number;
    menu_code: string;
    menu_name: string;

    quantity: number;
    release_count: number;
}

export interface KitchenReportGroup {
    operational_date: string;

    shift_id: number;
    shift_code: string;
    shift_name: string;

    roster_status: KitchenReportRosterStatus;

    scheduled_employees: KitchenReportEmployee[];

    order_count: number;
    release_count: number;
    row_count: number;
    total_quantity: number;

    rows: KitchenReportRow[];
}

export interface KitchenReportSummary {
    order_count: number;
    release_count: number;
    total_quantity: number;
    row_count: number;
    group_count: number;
}

export interface KitchenReportResponse {
    period: {
        date_from: string;
        date_to: string;
    };

    summary: KitchenReportSummary;

    groups: KitchenReportGroup[];
}

export interface KitchenReportFilters {
    date_from: string;
    date_to: string;

    shift_id: string;
    menu_item_id: string;
    recorded_by_employee_id: string;

    q: string;
}

export interface KitchenReportDraft
    extends KitchenReportFilters {

    mode: KitchenReportPeriodMode;

    daily_date: string;
    month: string;
}

export interface KitchenReportFilterOption {
    id: number;
    code: string | null;
    name: string | null;
}

export interface KitchenReportOptions {
    shifts: KitchenReportFilterOption[];
    menus: KitchenReportFilterOption[];
    recorders: KitchenReportFilterOption[];
}