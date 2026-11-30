import { useState } from 'react';

import type { ReactNode } from 'react';

import { Link, usePage } from '@inertiajs/react';

import {
    LayoutDashboard,
    PanelLeft,
    ClipboardPen,
    CalendarClock,
    Table2,
    ChartNoAxesCombined,
    Utensils,
    Users,
    ShieldCheck,
    Settings,
    LogOut,
    FileUp,
    X,
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

import Brand from '@/Components/Brand';

import { useAuthenticatedUser } from '@/Hooks/useAuth';

import { ROLE_LABELS } from '@/types';

interface NavigationItem {
    label: string;
    icon: LucideIcon;
    href?: string;
}

interface NavigationProps {
    items: NavigationItem[];
    url: string;
    onClose: () => void;
}

interface KitchenLayoutProps {
    title: string;
    subtitle?: string;
    children: ReactNode;
}

const core: NavigationItem[] = [
    {
        label: 'Dashboard',
        icon: LayoutDashboard,
        href: '/dashboard',
    },
    {
        label: 'Sesi Shift',
        icon: CalendarClock,
    },
    {
        label: 'Input Pengeluaran',
        icon: ClipboardPen,
    },
    {
        label: 'Data Pengeluaran',
        icon: Table2,
    },
    {
        label: 'Analisis & Laporan',
        icon: ChartNoAxesCombined,
    },
];

const master: NavigationItem[] = [
    {
        label: 'Import Excel',
        icon: FileUp,
    },
    {
        label: 'Manajemen Makanan',
        icon: Utensils,
    },
    {
        label: 'Manajemen Shift',
        icon: CalendarClock,
    },
    {
        label: 'Manajemen Petugas',
        icon: Users,
    },
    {
        label: 'Pengguna',
        icon: ShieldCheck,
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
];

function Navigation({
    items,
    url,
    onClose,
}: NavigationProps) {
    const currentPath = url.split('?')[0];

    return (
        <>
            {items.map((item) => {
                const Icon = item.icon;

                const isActive =
                    item.href === currentPath;

                if (item.href) {
                    return (
                        <Link
                            key={item.label}
                            href={item.href}
                            onClick={onClose}
                            className={
                                `nav-item ${isActive
                                    ? 'selected'
                                    : ''
                                }`
                            }
                            aria-current={
                                isActive
                                    ? 'page'
                                    : undefined
                            }
                        >
                            <Icon size={19} />

                            <span>
                                {item.label}
                            </span>
                        </Link>
                    );
                }

                return (
                    <div
                        key={item.label}
                        className="nav-item pending"
                        title="Tersedia pada tahap berikutnya"
                        aria-disabled="true"
                    >
                        <Icon size={19} />

                        <span>
                            {item.label}
                        </span>

                        <small>•</small>
                    </div>
                );
            })}
        </>
    );
}

export default function KitchenLayout({
    title,
    subtitle,
    children,
}: KitchenLayoutProps) {
    const user = useAuthenticatedUser();

    const { url } = usePage();

    const [collapsed, setCollapsed] =
        useState<boolean>(false);

    const [mobile, setMobile] =
        useState<boolean>(false);

    const closeMobileMenu = () => {
        setMobile(false);
    };

    const toggleNavigation = () => {
        if (window.innerWidth < 900) {
            setMobile((current) => !current);
            return;
        }

        setCollapsed((current) => !current);
    };

    const shellClassName = [
        'shell',
        collapsed ? 'collapsed' : '',
        mobile ? 'mobile-open' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div className={shellClassName}>
            {mobile && (
                <button
                    type="button"
                    className="scrim"
                    aria-label="Tutup menu"
                    onClick={closeMobileMenu}
                />
            )}

            <aside
                className="sidebar"
                id="main-sidebar"
            >
                <Brand />

                <button
                    type="button"
                    className="mobile-close icon-btn"
                    onClick={closeMobileMenu}
                    aria-label="Tutup menu"
                >
                    <X />
                </button>

                <nav>
                    <div className="nav-label">
                        WORKSPACE
                    </div>

                    <Navigation
                        items={core}
                        url={url}
                        onClose={closeMobileMenu}
                    />

                    {user.role === 'admin' && (
                        <>
                            <div className="nav-label">
                                ADMINISTRASI
                            </div>

                            <Navigation
                                items={master}
                                url={url}
                                onClose={closeMobileMenu}
                            />
                        </>
                    )}
                </nav>

                <div className="side-foot">
                    WE HOTEL

                    <small>
                        FOUNDATION · v0.2
                    </small>
                </div>
            </aside>

            <main className="workspace">
                <header className="topbar">
                    <button
                        type="button"
                        className="icon-btn"
                        aria-label="Toggle navigasi"
                        aria-controls="main-sidebar"
                        onClick={toggleNavigation}
                    >
                        <PanelLeft size={22} />
                    </button>

                    <span className="crumb">
                        WE HOTEL / Kitchen Operations
                    </span>

                    <div className="profile">
                        <div className="avatar">
                            {user.name
                                .charAt(0)
                                .toUpperCase()}
                        </div>

                        <div>
                            <strong>
                                {user.name}
                            </strong>

                            <small>
                                {ROLE_LABELS[user.role]}
                            </small>
                        </div>

                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            className="icon-btn"
                            title="Keluar"
                            aria-label="Keluar"
                        >
                            <LogOut size={19} />
                        </Link>
                    </div>
                </header>

                <section className="content">
                    <div className="page-title">
                        <div>
                            <div className="eyebrow">
                                KITCHEN OPERATIONS
                            </div>

                            <h1>{title}</h1>

                            {subtitle && (
                                <p>{subtitle}</p>
                            )}
                        </div>

                        <span className="pill">
                            Tahap 1.6 · Fondasi
                        </span>
                    </div>

                    {children}
                </section>
            </main>
        </div>
    );
}