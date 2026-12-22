import type {
    KitchenProductionOrder,
} from '@/types/kitchen-production';

import type {
    KitchenFoodReleaseListResponse,
} from '@/types/kitchen-food-releases';

export interface KitchenDashboardContext {
    recorded_at: string;
    timezone: string;

    operational_date: string;

    reporting_shift: {
        shift_id: number;
        schedule_version_id: number;
        schedule_window_id: number;
        shift_code: string;
        shift_name: string;
        starts_at: string;
        ends_at: string;
    };

    working_shifts: {
        window_id: number;
        shift_id: number;
        shift_code: string;
        shift_name: string;
        is_reporting: boolean;
    }[];

    roster: {
        id: number | null;
        revision: number | null;
        status: 'ready' | 'missing' | 'requires_review';
    };

    scheduled_employees:
    KitchenFoodReleaseListResponse['releases'][number]['scheduled_employees'];

    recorder: {
        user_id: number;
        username: string;
        employee_id: number;
        employee_code: string;
        employee_name: string;
        is_scheduled: boolean | null;
    };

    warnings: string[];
}

export interface KitchenDashboardResponse {
    generated_at: string;

    context: KitchenDashboardContext | null;

    context_warning: string | null;

    operational_day_summary:
    KitchenFoodReleaseListResponse['summary'] | null;

    shift_summary:
    KitchenFoodReleaseListResponse['summary'] | null;

    backlog: {
        order_count: number;
        pending_count: number;
        partial_count: number;
        remaining_quantity: number;
        orders: KitchenProductionOrder[];
    };

    recent_releases:
    KitchenFoodReleaseListResponse['releases'];
}