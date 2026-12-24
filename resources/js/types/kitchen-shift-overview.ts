import type {
    KitchenDashboardContext,
} from '@/types/kitchen-dashboard';

import type {
    KitchenFoodReleaseListResponse,
} from '@/types/kitchen-food-releases';

export type KitchenShiftTimingStatus =
    | 'upcoming'
    | 'active'
    | 'elapsed';

export interface KitchenShiftScheduledEmployee {
    employee_id: number;
    employee_code: string;
    employee_name: string;
    is_recorder: boolean;
}

export interface KitchenShiftWindow {
    window_id: number;
    shift_id: number;

    shift_code: string;
    shift_name: string;

    is_reporting: boolean;

    starts_at: string;
    ends_at: string;

    timing_status: KitchenShiftTimingStatus;

    is_current_reporting_window: boolean;

    scheduled_employees: KitchenShiftScheduledEmployee[];
}

export interface KitchenShiftSummary {
    shift_id: number;

    shift_code: string | null;
    shift_name: string | null;

    release_count: number;
    order_count: number;
    total_quantity: number;

    is_in_current_schedule: boolean;
    is_current_reporting_shift: boolean;
}

export interface KitchenShiftOverviewResponse {
    generated_at: string;

    context: KitchenDashboardContext;

    operational_day: {
        date: string;
        starts_at: string;
        ends_at: string;
    };

    windows: KitchenShiftWindow[];

    reporting_summaries: KitchenShiftSummary[];

    operational_day_summary:
    KitchenFoodReleaseListResponse['summary'];
}