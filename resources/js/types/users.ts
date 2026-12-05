import type { UserRole } from '@/types';

import type {
    DepartmentAssignment,
    PeopleSummary,
} from '@/types/people';

import type {
    PaginatedData,
} from '@/types/location';

export interface UserEmployee {
    id: number;
    employee_code: string;
    name: string;
    is_active: boolean;

    department_assignment?:
    | DepartmentAssignment
    | null;
}

export interface UserRecord {
    id: number;
    employee_id: number | null;
    name: string;
    username: string;
    email: string;
    role: UserRole;
    is_active: boolean;

    last_login_at: string | null;
    created_at: string;

    employee: UserEmployee | null;
}

export type UserFormData = {
    name: string;
    username: string;
    email: string;
    role: UserRole;
    employee_id: string;
    is_active: boolean;
    password: string;
    password_confirmation: string;
    account?: string;
};

export type UserFilters = {
    q: string;
    role: UserRole | 'all';
    status: 'all' | 'active' | 'inactive';
};

export interface UserManagementProps {
    records: PaginatedData<UserRecord>;
    filters: UserFilters;
    employees: UserEmployee[];
    currentUserId: number;
    summary: PeopleSummary;
    success: string | null;
}

export const ACCOUNT_ROLES: Record<UserRole, string> = {
    admin: 'Administrator',
    kitchen_staff: 'Kitchen Staff',
    resto_staff: 'Resto Staff',
};