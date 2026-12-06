import type { ShiftSchedule } from '@/types/shifts';

export interface RosterEmployee {
    id: number;
    employee_code: string;
    name: string;
    is_active: boolean;
}

export interface RosterAssignment {
    id: number;
    kitchen_shift_roster_id: number;
    shift_schedule_window_id: number;
    employee_id: number;
    employee_code: string;
    employee_name: string;
}

export interface KitchenRoster {
    id: number;
    operational_date: string;
    shift_schedule_version_id: number;
    revision: number;
    assignments: RosterAssignment[];
    schedule_version: ShiftSchedule;
}

export interface RosterData {
    operational_date: string;
    current_operational_date: string;
    schedule: ShiftSchedule | null;
    roster: KitchenRoster | null;
    revision: number;
    requires_review: boolean;
    can_edit: boolean;
    employees: RosterEmployee[];
}

export interface RosterSelection {
    window_id: number;
    employee_id: number;
    employee_code: string;
    employee_name: string;
}

export interface RosterPayload {
    operational_date: string;
    schedule_version_id: number;
    revision: number;

    assignments: {
        window_id: number;
        employee_id: number;
    }[];
}

export interface RosterSaveResponse {
    message: string;
    data: RosterData;
}