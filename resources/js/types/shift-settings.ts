import type {
    Shift,
    ShiftPageProps,
} from '@/types/shifts';

export interface ShiftSettingMaster extends Shift {
    schedule_windows_exists: boolean;
}

export type ShiftSettingRow = {
    id: number | null;
    code: string;
    name: string;
    enabled: boolean;
    start_time: string;
    end_time: string;
    is_reporting: boolean;
};

export type ShiftSettingsData = {
    master_signature: string;
    base_version_id: number | null;
    effective_from: string;
    day_start: string;
    rows: ShiftSettingRow[];
};

export interface ShiftSettingsPageProps
    extends ShiftPageProps {
    shifts: ShiftSettingMaster[];
    master_signature: string;
}