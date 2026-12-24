import {
    LayoutDashboard,
    CalendarClock,
    ClipboardList,
    Table2,
    ChartNoAxesCombined,
    Utensils,
    Users,
    ShieldCheck,
    Settings,
    FileUp,
    ReceiptText,
    MapPin,
    Printer,
    ChefHat,
    House,
    History,
    UserRound,
    KeyRound,
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

export interface NavigationItem {
    label: string;
    icon: LucideIcon;
    href?: string;
}

export interface NavigationGroup {
    title: string;
    items: NavigationItem[];
}

export const adminNavigation: NavigationGroup[] = [
    {
        title: 'WORKSPACE',
        items: [
            {
                label: 'Dashboard',
                icon: LayoutDashboard,
                href: '/dashboard',
            },
            {
                label: 'Seluruh CO',
                icon: ReceiptText,
            },
            {
                label: 'Sesi Pesanan',
                icon: ClipboardList,
            },
            {
                label: 'Data Pengeluaran',
                icon: Table2,
            },
            {
                label: 'Analisis & Laporan',
                icon: ChartNoAxesCombined,
            },
        ],
    },
    {
        title: 'MASTER DATA',
        items: [
            {
                label: 'Manajemen Menu',
                icon: Utensils,
                href: '/admin/menu-master/items',
            },
            {
                label: 'Lokasi Pemesanan',
                icon: MapPin,
                href: '/admin/locations',
            },
            {
                label: 'Manajemen Shift',
                icon: CalendarClock,
                href: '/admin/shifts',
            },
            {
                label: 'Manajemen Petugas',
                icon: Users,
                href: '/admin/people/employees',
            },
        ],
    },
    {
        title: 'ADMINISTRASI',
        items: [
            {
                label: 'Import Excel',
                icon: FileUp,
            },
            {
                label: 'Manajemen Printer',
                icon: Printer,
                href: '/admin/printing',
            },
            {
                label: 'Pengguna',
                icon: ShieldCheck,
                href: '/admin/users',
            },
            {
                label: 'Keamanan Akun',
                icon: KeyRound,
                href: '/account/security',
            },
            {
                label: 'Pengaturan',
                icon: Settings,
            },
            {
                label: 'Fondasi Sistem',
                icon: ShieldCheck,
                href: '/admin/foundation',
            },
        ],
    },
];

export const kitchenNavigation: NavigationGroup[] = [
    {
        title: 'KITCHEN OPERATIONS',
        items: [
            {
                label: 'Dashboard',
                icon: LayoutDashboard,
                href: '/dashboard',
            },
            {
                label: 'Kitchen Display',
                icon: ChefHat,
                href: '/kitchen/display',
            },
            {
                label: 'Sesi Shift',
                icon: CalendarClock,
                href: '/kitchen/shift-sessions',
            },
            {
                label: 'Data Pengeluaran',
                icon: Table2,
                href: '/kitchen/expenditures',
            },
            {
                label: 'Riwayat Produksi',
                icon: History,
                href: '/kitchen/production-history',
            },
            {
                label: 'Laporan Kitchen',
                icon: ChartNoAxesCombined,
                href: '/kitchen/reports',
            },
            {
                label: 'Keamanan Akun',
                icon: KeyRound,
                href: '/account/security',
            },
        ],
    },
];

export const restoNavigation = [
    {
        key: 'home',
        label: 'Beranda',
        icon: House,
        href: '/dashboard',
    },
    {
        key: 'orders',
        label: 'Pesanan',
        icon: ClipboardList,
        href: '/resto/orders',
    },
    {
        key: 'history',
        label: 'Riwayat',
        icon: History,
        href: '/resto/history',
    },
    {
        key: 'profile',
        label: 'Profil',
        icon: UserRound,
        href: '/resto/profile',
    },
] as const;