import type {
    PaginatedData,
} from '@/types/location';

export type AccountAuditEvent =
    | 'account_created'
    | 'account_updated'
    | 'password_reset'
    | 'password_changed';

export interface AccountAuditRecord {
    id: number;
    actor_user_id: number;
    target_user_id: number;
    actor_username: string;
    target_username: string;
    event: AccountAuditEvent;
    changed_fields: string[] | null;
    created_at: string;
}

export type AccountAuditFilters = {
    q: string;

    event: AccountAuditEvent | 'all';
};

export interface AccountAuditProps {
    records: PaginatedData<AccountAuditRecord>;

    filters: AccountAuditFilters;
}

export const AUDIT_EVENT_LABELS:
    Record<AccountAuditEvent, string> = {
    account_created: 'Akun dibuat',
    account_updated: 'Akun diperbarui',
    password_reset: 'Password direset',
    password_changed: 'Password diubah sendiri',
};

export const AUDIT_FIELD_LABELS:
    Record<string, string> = {
    name: 'Nama',
    username: 'Username',
    email: 'Email',
    role: 'Role',
    employee_id: 'Petugas terkait',
    is_active: 'Status akun',
    password: 'Password',
};