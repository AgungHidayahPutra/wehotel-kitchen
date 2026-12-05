import { useEffect, useState } from 'react';

import type { FormEvent } from 'react';

import {
    Head,
    Link,
    router,
} from '@inertiajs/react';

import {
    ShieldCheck,
    Users,
    CircleCheck,
    UserRoundMinus,
    Plus,
    Search,
    ArrowRight,
    History,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import UserForm from '@/Components/Users/UserForm';
import UserTable from '@/Components/Users/UserTable';
import ResetPasswordForm from '@/Components/Users/ResetPasswordForm';

import {
    ACCOUNT_ROLES,
} from '@/types/users';

import type {
    UserManagementProps,
    UserRecord,
    UserFilters,
} from '@/types/users';

type AccountModal =
    | {
        type: 'create';
    }
    | {
        type: 'edit';
        record: UserRecord;
    }
    | {
        type: 'reset';
        record: UserRecord;
    }
    | null;

export default function Index({
    records,
    filters,
    employees,
    currentUserId,
    summary,
    success,
}: UserManagementProps) {
    const [query, setQuery] =
        useState(filters);

    const [modal, setModal] =
        useState<AccountModal>(null);

    useEffect(() => {
        setQuery(filters);
    }, [filters]);

    const cards = [
        {
            label: 'Total Akun',
            value: summary.total,
            icon: Users,
            variant: 'total',
        },
        {
            label: 'Akun Aktif',
            value: summary.active,
            icon: CircleCheck,
            variant: 'active',
        },
        {
            label: 'Akun Nonaktif',
            value: summary.inactive,
            icon: UserRoundMinus,
            variant: 'inactive',
        },
    ];

    function applyFilters(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        router.get(
            '/admin/users',
            { ...query },
            {
                preserveScroll: true,
                preserveState: true,
                replace: true,
            }
        );
    }

    function resetFilters() {
        setQuery({
            q: '',
            role: 'all',
            status: 'all',
        });

        router.get(
            '/admin/users',
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    }

    return (
        <KitchenLayout
            title="Manajemen Pengguna"
            subtitle="Kelola akun, role, dan keamanan akses aplikasi."
        >
            <Head title="Manajemen Pengguna" />

            <section className="master-overview">
                <div className="master-overview-icon">
                    <ShieldCheck size={29} />
                </div>

                <div className="master-overview-copy">
                    <span>
                        ACCESS & SECURITY MANAGEMENT
                    </span>

                    <h2>Manajemen Pengguna</h2>

                    <p>
                        Atur identitas login dan hak akses
                        operasional WE HOTEL.
                    </p>
                </div>

                <button
                    type="button"
                    className="master-button gold"
                    onClick={() =>
                        setModal({ type: 'create' })
                    }
                >
                    <Plus size={19} />
                    Tambah Akun
                </button>
            </section>

            <div className="people-summary-grid account-summary-grid">
                {cards.map((card) => {
                    const Icon = card.icon;

                    return (
                        <article
                            className="panel people-summary-card"
                            key={card.label}
                        >
                            <div
                                className={
                                    `people-summary-icon ${card.variant}`
                                }
                            >
                                <Icon size={23} />
                            </div>

                            <div>
                                <span>{card.label}</span>
                                <strong>{card.value}</strong>
                            </div>
                        </article>
                    );
                })}
            </div>

            {success && (
                <div
                    className="account-success"
                    role="status"
                >
                    <CircleCheck size={20} />
                    {success}
                </div>
            )}

            <div className="account-people-link">
                <div>
                    <strong>
                        Petugas belum terdaftar?
                    </strong>

                    <small>
                        Buat identitas petugas terlebih dahulu
                        sebelum membuat akun staff.
                    </small>
                </div>

                <Link
                    href="/admin/people/employees"
                    className="master-button secondary"
                >
                    Manajemen Petugas
                    <ArrowRight size={17} />
                </Link>
            </div>

            <div className="account-people-link">
                <div>
                    <strong>
                        Riwayat aktivitas akun
                    </strong>

                    <small>
                        Pantau pembuatan akun,
                        perubahan hak akses,
                        dan reset password.
                    </small>
                </div>

                <Link
                    href="/admin/users/audit"
                    className="master-button secondary security-link"
                >
                    <History size={18} />

                    Riwayat Aktivitas
                </Link>
            </div>

            <article className="panel master-panel">
                <div className="master-table-heading">
                    <h2>Daftar Pengguna</h2>

                    <p>
                        {records.total} akun sesuai filter
                    </p>
                </div>

                <form
                    className="master-filters"
                    onSubmit={applyFilters}
                >
                    <div className="master-search">
                        <Search size={18} />

                        <input
                            type="search"
                            maxLength={100}
                            value={query.q}
                            aria-label="Cari pengguna"
                            placeholder="Cari nama, username, email..."
                            onChange={(event) =>
                                setQuery((current) => ({
                                    ...current,
                                    q: event.target.value,
                                }))
                            }
                        />
                    </div>

                    <select
                        value={query.role}
                        aria-label="Filter role"
                        onChange={(event) =>
                            setQuery((current) => ({
                                ...current,

                                role: event.target.value as
                                    UserFilters['role'],
                            }))
                        }
                    >
                        <option value="all">
                            Semua role
                        </option>

                        {Object.entries(
                            ACCOUNT_ROLES
                        ).map(([value, label]) => (
                            <option
                                key={value}
                                value={value}
                            >
                                {label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={query.status}
                        aria-label="Filter status akun"
                        onChange={(event) =>
                            setQuery((current) => ({
                                ...current,

                                status: event.target.value as
                                    UserFilters['status'],
                            }))
                        }
                    >
                        <option value="all">
                            Semua status akun
                        </option>

                        <option value="active">
                            Akun aktif
                        </option>

                        <option value="inactive">
                            Akun nonaktif
                        </option>
                    </select>

                    <button
                        type="submit"
                        className="master-button"
                    >
                        Cari
                    </button>

                    <button
                        type="button"
                        className="master-button secondary"
                        onClick={resetFilters}
                    >
                        Reset
                    </button>
                </form>

                <UserTable
                    records={records}
                    currentUserId={currentUserId}
                    onEdit={(record) =>
                        setModal({
                            type: 'edit',
                            record,
                        })
                    }
                    onReset={(record) =>
                        setModal({
                            type: 'reset',
                            record,
                        })
                    }
                />
            </article>

            {modal?.type === 'create' && (
                <UserForm
                    key="create"
                    record={null}
                    employees={employees}
                    currentUserId={currentUserId}
                    onClose={() => setModal(null)}
                />
            )}

            {modal?.type === 'edit' && (
                <UserForm
                    key={`edit-${modal.record.id}`}
                    record={modal.record}
                    employees={employees}
                    currentUserId={currentUserId}
                    onClose={() => setModal(null)}
                />
            )}

            {modal?.type === 'reset' && (
                <ResetPasswordForm
                    key={`reset-${modal.record.id}`}
                    record={modal.record}
                    onClose={() => setModal(null)}
                />
            )}
        </KitchenLayout>
    );
}