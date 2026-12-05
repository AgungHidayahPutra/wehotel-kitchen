import { useState } from 'react';
import type { ReactNode } from 'react';

import { Link, usePage } from '@inertiajs/react';

import {
    PanelLeft,
    LogOut,
    X,
} from 'lucide-react';

import Brand from '@/Components/Brand';

import {
    adminNavigation,
    kitchenNavigation,
} from '@/config/navigation';

import type {
    NavigationGroup,
} from '@/config/navigation';

import { useAuthenticatedUser } from '@/Hooks/useAuth';

import { ROLE_LABELS } from '@/types';

interface LayoutProps {
    title: string;
    subtitle?: string;
    children: ReactNode;
}

interface SidebarProps {
    groups: NavigationGroup[];
    currentPath: string;
    onNavigate: () => void;
}

function SidebarNavigation({
    groups,
    currentPath,
    onNavigate,
}: SidebarProps) {
    return (
        <nav aria-label="Navigasi workspace">
            {groups.map((group) => (
                <div key={group.title}>
                    <div className="nav-label">
                        {group.title}
                    </div>

                    {group.items.map((item) => {
                        const Icon = item.icon;

                        const active =
                            currentPath === item.href ||
                            (
                                item.href === '/admin/locations' &&
                                currentPath === '/admin/location-categories'
                            ) ||
                            (
                                item.href === '/admin/menu-master/items' &&
                                currentPath.startsWith('/admin/menu-master/')
                            ) ||
                            (
                                item.href === '/admin/people/employees' &&
                                currentPath.startsWith('/admin/people/')
                            ) ||
                            (
                                item.href === '/admin/users' &&
                                currentPath.startsWith('/admin/users/')
                            );

                        return item.href ? (
                            <Link
                                key={item.label}
                                href={item.href}
                                onClick={onNavigate}
                                title={item.label}
                                aria-current={
                                    active
                                        ? 'page'
                                        : undefined
                                }
                                className={
                                    `nav-item ${active
                                        ? 'selected'
                                        : ''
                                    }`
                                }
                            >
                                <Icon size={19} />

                                <span>{item.label}</span>
                            </Link>
                        ) : (
                            <div
                                key={item.label}
                                className="nav-item pending"
                                title={`${item.label} — belum tersedia`}
                                aria-disabled="true"
                            >
                                <Icon size={19} />

                                <span>{item.label}</span>

                                <small>•</small>
                            </div>
                        );
                    })}
                </div>
            ))}
        </nav>
    );
}

export default function KitchenLayout({
    title,
    subtitle,
    children,
}: LayoutProps) {
    const user = useAuthenticatedUser();

    const { url } = usePage();

    const [collapsed, setCollapsed] =
        useState(false);

    const [mobileOpen, setMobileOpen] =
        useState(false);

    const isAdmin = user.role === 'admin';

    const groups = isAdmin
        ? adminNavigation
        : kitchenNavigation;

    const currentPath = url.split('?')[0];

    const toggleSidebar = () => {
        if (window.innerWidth < 900) {
            setMobileOpen((current) => !current);
            return;
        }

        setCollapsed((current) => !current);
    };

    const closeMobile = () => setMobileOpen(false);

    const shellClasses = [
        'shell',
        'modern-shell',
        collapsed ? 'collapsed' : '',
        mobileOpen ? 'mobile-open' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div className={shellClasses}>
            {mobileOpen && (
                <button
                    type="button"
                    className="scrim"
                    aria-label="Tutup navigasi"
                    onClick={closeMobile}
                />
            )}

            <aside
                className="sidebar"
                id="workspace-sidebar"
            >
                <Brand />

                <button
                    type="button"
                    className="mobile-close icon-btn"
                    aria-label="Tutup menu"
                    onClick={closeMobile}
                >
                    <X size={20} />
                </button>

                <SidebarNavigation
                    groups={groups}
                    currentPath={currentPath}
                    onNavigate={closeMobile}
                />

                <div className="side-foot">
                    WE HOTEL

                    <small>
                        FOOD & BEVERAGE SYSTEM
                    </small>
                </div>
            </aside>

            <main className="workspace">
                <header className="topbar">
                    <button
                        type="button"
                        className="icon-btn"
                        aria-label="Buka atau tutup sidebar"
                        aria-controls="workspace-sidebar"
                        onClick={toggleSidebar}
                    >
                        <PanelLeft size={21} />
                    </button>

                    <span className="crumb">
                        WE HOTEL / {
                            isAdmin
                                ? 'Management'
                                : 'Kitchen Operations'
                        }
                    </span>

                    <div className="profile">
                        <div className="avatar">
                            {user.name
                                .charAt(0)
                                .toUpperCase()}
                        </div>

                        <div>
                            <strong>{user.name}</strong>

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

                <section
                    className="content page-enter"
                    key={currentPath}
                >
                    <div className="page-title">
                        <div>
                            <div className="eyebrow">
                                {
                                    isAdmin
                                        ? 'F&B MANAGEMENT'
                                        : 'KITCHEN OPERATIONS'
                                }
                            </div>

                            <h1>{title}</h1>

                            {subtitle && (
                                <p>{subtitle}</p>
                            )}
                        </div>
                    </div>

                    {children}
                </section>
            </main>
        </div>
    );
}