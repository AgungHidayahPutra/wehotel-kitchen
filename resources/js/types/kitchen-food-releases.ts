/*
|--------------------------------------------------------------------------
| Kitchen Food Release Types
|--------------------------------------------------------------------------
*/

export type KitchenReleaseRosterStatus =
    | 'ready'
    | 'missing'
    | 'requires_review'
    | 'unknown';

/*
|--------------------------------------------------------------------------
| Historical Recording Employee
|--------------------------------------------------------------------------
*/

export interface KitchenReleaseRecorder {
    user_id: number;

    employee_id: number;

    employee_code: string | null;

    employee_name: string | null;

    is_scheduled: boolean | null;
}

/*
|--------------------------------------------------------------------------
| Historical Scheduled Employees
|--------------------------------------------------------------------------
*/

export interface KitchenReleaseWorkingShift {
    window_id: number;

    shift_id: number;

    shift_code: string;

    shift_name: string;
}

export interface KitchenReleaseScheduledEmployee {
    employee_id: number;

    employee_code: string;

    employee_name: string;

    working_shifts: KitchenReleaseWorkingShift[];
}

/*
|--------------------------------------------------------------------------
| Food Release Record
|--------------------------------------------------------------------------
*/

export interface KitchenFoodRelease {
    id: number;

    captain_order_id: number;

    captain_order_item_id: number;

    co_number: string;

    menu_item_id: number;

    menu_code: string;

    menu_name: string;

    quantity: number;

    released_at: string | null;

    operational_date: string | null;

    shift_id: number;

    shift_code: string;

    shift_name: string;

    recorder: KitchenReleaseRecorder;

    roster_status: KitchenReleaseRosterStatus;

    scheduled_employees:
    KitchenReleaseScheduledEmployee[];

    warnings: string[];
}

/*
|--------------------------------------------------------------------------
| Release Summary
|--------------------------------------------------------------------------
*/

export interface KitchenFoodReleaseSummary {
    release_count: number;

    order_count: number;

    total_quantity: number;
}

/*
|--------------------------------------------------------------------------
| Pagination
|--------------------------------------------------------------------------
*/

export interface KitchenFoodReleasePagination {
    current_page: number;

    last_page: number;

    per_page: number;

    total: number;
}

/*
|--------------------------------------------------------------------------
| Filters
|--------------------------------------------------------------------------
*/

export interface KitchenFoodReleaseDateRange {
    date_from: string;

    date_to: string;
}

export interface KitchenFoodReleaseFilters
    extends KitchenFoodReleaseDateRange {

    q: string;

    shift_id: string;

    menu_item_id: string;

    recorded_by_employee_id: string;

    page: number;
}

/*
|--------------------------------------------------------------------------
| Filter Options
|--------------------------------------------------------------------------
*/

export interface KitchenFoodReleaseOption {
    id: number;

    code: string | null;

    name: string | null;
}

export interface KitchenFoodReleaseOptions {
    shifts: KitchenFoodReleaseOption[];

    menus: KitchenFoodReleaseOption[];

    recorders: KitchenFoodReleaseOption[];
}

/*
|--------------------------------------------------------------------------
| API Responses
|--------------------------------------------------------------------------
*/

export interface KitchenFoodReleaseListResponse {
    summary: KitchenFoodReleaseSummary;

    releases: KitchenFoodRelease[];

    pagination: KitchenFoodReleasePagination;
}

export interface KitchenFoodReleaseOptionsResponse {
    options: KitchenFoodReleaseOptions;
}

export interface KitchenFoodReleaseContextResponse {
    context: {
        operational_date: string;
    };
}