import type { ReactNode } from 'react';

import { Link } from '@inertiajs/react';

import Brand from '@/Components/Brand';

import { restoNavigation } from '@/config/navigation';

import { useAuthenticatedUser } from '@/Hooks/useAuth';

export type RestoSection =
    | 'home'
    | 'orders'
    | 'history'
    | 'profile';

interface RestoLayoutProps {
    active: RestoSection;
    children: ReactNode;
}

export default function RestoLayout({
    active,
    children,
}: RestoLayoutProps) {
    const user = useAuthenticatedUser();

    return (
        <div className="resto-shell">

            {/* Header */}
            <header className="resto-topbar">
                <Brand />

                <Link
                    href="/resto/profile"
                    className="resto-profile-link"
                    aria-label="Profil saya"
                >
                    <div className="resto-profile-meta">
                        <strong>{user.name}</strong>
                        <small>Resto Staff</small>
                    </div>

                    <div className="resto-avatar">
                        {user.name
                            .charAt(0)
                            .toUpperCase()}
                    </div>
                </Link>
            </header>

            {/* Responsive Navigation */}
            <nav
                className="resto-bottom-nav"
                aria-label="Navigasi Resto"
            >
                <div className="resto-nav-heading">
                    RESTAURANT WORKSPACE
                </div>

                {restoNavigation.map((item) => {
                    const Icon = item.icon;

                    const selected =
                        active === item.key;

                    return (
                        <Link
                            key={item.key}
                            href={item.href}
                            className={
                                `resto-nav-item ${selected
                                    ? 'active'
                                    : ''
                                }`
                            }
                            aria-current={
                                selected
                                    ? 'page'
                                    : undefined
                            }
                        >
                            <div className="resto-nav-icon">
                                <Icon
                                    size={21}
                                    strokeWidth={
                                        selected ? 2.2 : 1.7
                                    }
                                />
                            </div>

                            <span>{item.label}</span>
                        </Link>
                    );
                })}

                <div className="resto-nav-footer">
                    <strong>WE HOTEL</strong>

                    <small>
                        Food & Beverage System
                    </small>
                </div>
            </nav>

            {/* Page Content */}
            <main
                className={
                    `resto-content resto-content--${active} page-enter`
                }
                key={active}
            >
                {children}
            </main>

        </div>
    );
}