import { Link } from '@inertiajs/react';

import {
    History,
    UserRoundPlus,
    Pencil,
    KeyRound,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

import {
    AUDIT_EVENT_LABELS,
    AUDIT_FIELD_LABELS,
} from '@/types/account-security';

import type {
    AccountAuditEvent,
    AccountAuditRecord,
} from '@/types/account-security';

import type {
    PaginatedData,
} from '@/types/location';

interface AccountAuditTableProps {
    records: PaginatedData<AccountAuditRecord>;
}

const eventIcons = {
    account_created: UserRoundPlus,
    account_updated: Pencil,
    password_reset: KeyRound,
    password_changed: KeyRound,
} as const;

function eventStyle(
    event: AccountAuditEvent
) {
    if (event === 'account_created') {
        return 'active';
    }

    if (event === 'account_updated') {
        return 'inactive';
    }

    return 'security-password';
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

export default function AccountAuditTable({
    records,
}: AccountAuditTableProps) {
    return (
        <>
            {records.data.length > 0 ? (
                <div className="master-table-scroll">
                    <table className="master-table security-audit-table">
                        <thead>
                            <tr>
                                <th>Waktu</th>
                                <th>Aktivitas</th>
                                <th>Pelaku</th>
                                <th>Akun terkait</th>
                                <th>Perubahan</th>
                            </tr>
                        </thead>

                        <tbody>
                            {records.data.map((record) => {
                                const Icon =
                                    eventIcons[record.event];

                                return (
                                    <tr key={record.id}>
                                        <td>
                                            <div className="account-login-date">
                                                {formatDate(
                                                    record.created_at
                                                )}

                                                {' WIB'}
                                            </div>
                                        </td>

                                        <td>
                                            <span
                                                className={
                                                    `master-status ${eventStyle(record.event)}`
                                                }
                                            >
                                                <Icon size={14} />

                                                {
                                                    AUDIT_EVENT_LABELS[
                                                    record.event
                                                    ]
                                                }
                                            </span>
                                        </td>

                                        <td>
                                            <strong>
                                                @{record.actor_username}
                                            </strong>
                                        </td>

                                        <td>
                                            @{record.target_username}
                                        </td>

                                        <td>
                                            <div className="security-audit-fields">
                                                {record.changed_fields
                                                    ?.length ? (
                                                    record.changed_fields.map(
                                                        (field) => (
                                                            <span key={field}>
                                                                {
                                                                    AUDIT_FIELD_LABELS[field]
                                                                    ?? field
                                                                }
                                                            </span>
                                                        )
                                                    )
                                                ) : (
                                                    '—'
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="modern-empty">
                    <div className="empty-icon">
                        <History size={30} />
                    </div>

                    <strong>
                        Belum ada aktivitas
                    </strong>

                    <p>
                        Aktivitas pengelolaan akun baru
                        akan tercatat di halaman ini.
                    </p>
                </div>
            )}

            <div className="master-pagination">
                <span>
                    {records.from ?? 0}–{records.to ?? 0}
                    {' '}dari {records.total} aktivitas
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