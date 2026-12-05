import { Link } from '@inertiajs/react';

import {
    Pencil,
    KeyRound,
    ChevronLeft,
    ChevronRight,
    ShieldCheck,
    Users,
} from 'lucide-react';

import {
    ACCOUNT_ROLES,
} from '@/types/users';

import type {
    UserRecord,
} from '@/types/users';

import type {
    PaginatedData,
} from '@/types/location';

interface UserTableProps {
    records: PaginatedData<UserRecord>;
    currentUserId: number;
    onEdit: (record: UserRecord) => void;
    onReset: (record: UserRecord) => void;
}

function formatLogin(value: string | null) {
    if (!value) {
        return 'Belum pernah login';
    }

    return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

function accountStatus(record: UserRecord) {
    if (!record.is_active) {
        return {
            label: 'Nonaktif',
            style: 'inactive',
        };
    }

    if (
        record.role !== 'admin' &&
        !record.employee?.is_active
    ) {
        return {
            label: 'Akses diblokir',
            style: 'unavailable',
        };
    }

    return {
        label: 'Aktif',
        style: 'active',
    };
}

export default function UserTable({
    records,
    currentUserId,
    onEdit,
    onReset,
}: UserTableProps) {
    return (
        <>
            {records.data.length > 0 ? (
                <div className="master-table-scroll">
                    <table className="master-table account-table">
                        <thead>
                            <tr>
                                <th>No.</th>
                                <th>Pengguna</th>
                                <th>Role</th>
                                <th>Petugas</th>
                                <th>Login terakhir</th>
                                <th>Status akses</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>

                        <tbody>
                            {records.data.map(
                                (record, index) => {
                                    const status =
                                        accountStatus(record);

                                    const isSelf =
                                        record.id === currentUserId;

                                    return (
                                        <tr key={record.id}>
                                            <td>
                                                {(records.from ?? 1) + index}
                                            </td>

                                            <td>
                                                <div className="people-identity">
                                                    <div className="people-avatar">
                                                        {record.name
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>

                                                    <div>
                                                        <strong>
                                                            {record.name}
                                                        </strong>

                                                        <small>
                                                            @{record.username}
                                                        </small>

                                                        <small>
                                                            {record.email}
                                                        </small>

                                                        {isSelf && (
                                                            <small className="account-self-label">
                                                                Akun Anda
                                                            </small>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <span className={`account-role ${record.role}`}>
                                                    {record.role === 'admin' && (
                                                        <ShieldCheck size={15} />
                                                    )}

                                                    {
                                                        ACCOUNT_ROLES[
                                                        record.role
                                                        ]
                                                    }
                                                </span>
                                            </td>

                                            <td>
                                                {record.employee ? (
                                                    <>
                                                        <strong>
                                                            {record.employee.name}
                                                        </strong>

                                                        <small className="menu-cell-subtitle">
                                                            {
                                                                record.employee
                                                                    .department_assignment
                                                                    ?.department.name
                                                                ?? 'Belum ada departemen'
                                                            }
                                                        </small>
                                                    </>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>

                                            <td>
                                                <span className="account-login-date">
                                                    {formatLogin(record.last_login_at)}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={
                                                        `master-status ${status.style}`
                                                    }
                                                >
                                                    <i />

                                                    {status.label}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="account-actions">
                                                    <button
                                                        type="button"
                                                        className="master-edit"
                                                        onClick={() =>
                                                            onEdit(record)
                                                        }
                                                    >
                                                        <Pencil size={15} />
                                                        Edit
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="master-edit"
                                                        disabled={isSelf}
                                                        title={
                                                            isSelf
                                                                ? 'Gunakan keamanan profil'
                                                                : 'Reset password pengguna'
                                                        }
                                                        aria-label={
                                                            `Reset password ${record.username}`
                                                        }
                                                        onClick={() =>
                                                            onReset(record)
                                                        }
                                                    >
                                                        <KeyRound size={15} />
                                                        Reset
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                }
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="modern-empty">
                    <div className="empty-icon">
                        <Users size={30} />
                    </div>

                    <strong>
                        Tidak ada akun ditemukan
                    </strong>

                    <p>
                        Tambahkan akun baru atau
                        sesuaikan filter pencarian.
                    </p>
                </div>
            )}

            <div className="master-pagination">
                <span>
                    {records.from ?? 0}–{records.to ?? 0}
                    {' '}dari {records.total} akun
                </span>

                <div className="master-pagination-buttons">
                    {records.prev_page_url ? (
                        <Link
                            href={records.prev_page_url}
                            className="master-page-button"
                            preserveScroll
                            aria-label="Halaman sebelumnya"
                        >
                            <ChevronLeft size={18} />
                        </Link>
                    ) : (
                        <button
                            type="button"
                            className="master-page-button"
                            disabled
                            aria-label="Halaman sebelumnya"
                        >
                            <ChevronLeft size={18} />
                        </button>
                    )}

                    <span>
                        {records.current_page}
                        {' / '}
                        {records.last_page}
                    </span>

                    {records.next_page_url ? (
                        <Link
                            href={records.next_page_url}
                            className="master-page-button"
                            preserveScroll
                            aria-label="Halaman berikutnya"
                        >
                            <ChevronRight size={18} />
                        </Link>
                    ) : (
                        <button
                            type="button"
                            className="master-page-button"
                            disabled
                            aria-label="Halaman berikutnya"
                        >
                            <ChevronRight size={18} />
                        </button>
                    )}
                </div>
            </div>
        </>
    );
}