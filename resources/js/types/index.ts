export type UserRole =
    | 'admin'
    | 'resto_staff'
    | 'kitchen_staff';

export interface AuthUser {
    id: number;
    name: string;
    username: string;
    role: UserRole;
}

export interface AuthData {
    user: AuthUser | null;
}

export interface SharedPageProps {
    auth: AuthData;

    [key: string]: unknown;
}

export type LoginFormData = {
    username: string;
    password: string;
};

export const ROLE_LABELS: Record<UserRole, string> = {
    admin: 'Administrator',
    resto_staff: 'Resto Staff',
    kitchen_staff: 'Kitchen Staff',
};