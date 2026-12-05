export type PeopleMasterKind =
    | 'employees'
    | 'departments';

export interface DepartmentOption {
    id: number;
    code: string;
    name: string;
    is_active: boolean;
}

export interface DepartmentAssignment {
    id: number;
    employee_id: number;
    department_id: number;
    department: DepartmentOption;
}

export interface PeopleRecord {
    id: number;
    name: string;
    is_active: boolean;

    code?: string;
    employee_code?: string;

    department_assignment?:
    | DepartmentAssignment
    | null;

    linked_accounts_count?: number;

    assignments_count?: number;
}

export type PeopleFormData = {
    code: string;
    name: string;
    department_id: string;
    is_active: boolean;
};

export type PeopleFilters = {
    q: string;

    status:
    | 'all'
    | 'active'
    | 'inactive';

    department_id: string;

    account:
    | 'all'
    | 'linked'
    | 'unlinked';
};

export interface PeopleSummary {
    total: number;
    active: number;
    inactive: number;
}

export const PEOPLE_LABELS:
    Record<PeopleMasterKind, string> = {
    employees: 'Petugas',
    departments: 'Departemen',
};