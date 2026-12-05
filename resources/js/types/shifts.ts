import type {
    PaginatedData,
} from '@/types/location';

export interface Shift {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
}

export interface ShiftWindow {
    id: number;
    shift_id: number;
    shift_schedule_version_id: number;
    shift_code: string;
    shift_name: string;
    start_offset_minutes: number;
    duration_minutes: number;
    is_reporting: boolean;
}

export interface ShiftSchedule {
    id: number;
    name: string;
    effective_from: string;
    day_start_minutes: number;
    notes: string | null;
    published_at: string | null;
    windows: ShiftWindow[];
}

export interface ReportingShift {
    shift_id: number;
    schedule_version_id: number;
    schedule_window_id: number;
    shift_code: string;
    shift_name: string;
    operational_date: string;
    starts_at: string;
    ends_at: string;
    recorded_at: string;
    timezone: string;
}

export interface ShiftPageProps {
    shifts: Shift[];
    schedules: PaginatedData<ShiftSchedule>;
    current_schedule: ShiftSchedule | null;
    latest_published_schedule: ShiftSchedule | null;
    current_reporting_shift: ReportingShift | null;
    server_now: string;
    timezone: string;
    success: string | null;
}