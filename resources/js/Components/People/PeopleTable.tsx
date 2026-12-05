import { Link } from '@inertiajs/react';

import {
    Users,
    Building2,
    Pencil,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

import type {
    PeopleMasterKind,
    PeopleRecord,
} from '@/types/people';

import type {
    PaginatedData,
} from '@/types/location';

interface PeopleTableProps {
    kind: PeopleMasterKind;
    records: PaginatedData<PeopleRecord>;
    onEdit: (record: PeopleRecord) => void;
}

export default function PeopleTable({
    kind,
    records,
    onEdit,
}: PeopleTableProps) {
    const isEmployee = kind === 'employees';

    return (
        <>
            {records.data.length > 0 ? (
                <div className="master-table-scroll">
                    <table className="master-table">
                        <thead>
                            <tr>
                                <th>No.</th>

                                <th>
                                    {isEmployee
                                        ? 'Nama Petugas'
                                        : 'Departemen'}
                                </th>

                                {isEmployee ? (
                                    <>
                                        <th>Departemen</th>
                                        <th>Akun Login</th>
                                    </>
                                ) : (
                                    <th>Jumlah Petugas</th>
                                )}

                                <th>Status</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>

                        <tbody>
                            {records.data.map(
                                (record, index) => (
                                    <tr key={record.id}>
                                        <td>
                                            {(records.from ?? 1) + index}
                                        </td>

                                        <td>
                                            <div className="people-identity">
                                                <div className="people-avatar">
                                                    {isEmployee
                                                        ? record.name
                                                            .charAt(0)
                                                            .toUpperCase()
                                                        : <Building2 size={21} />}
                                                </div>

                                                <div>
                                                    <strong>
                                                        {record.name}
                                                    </strong>

                                                    <small>
                                                        {
                                                            record.employee_code ??
                                                            record.code
                                                        }
                                                    </small>
                                                </div>
                                            </div>
                                        </td>

                                        {isEmployee ? (
                                            <>
                                                <td>
                                                    {
                                                        record.department_assignment
                                                            ?.department?.name
                                                        ?? 'Belum diatur'
                                                    }
                                                </td>

                                                <td>
                                                    <span
                                                        className={
                                                            `master-status ${(record.linked_accounts_count ?? 0) > 0
                                                                ? 'active'
                                                                : 'inactive'
                                                            }`
                                                        }
                                                    >
                                                        {
                                                            (record.linked_accounts_count ?? 0) > 0
                                                                ? `${record.linked_accounts_count} akun`
                                                                : 'Belum ada'
                                                        }
                                                    </span>
                                                </td>
                                            </>
                                        ) : (
                                            <td>
                                                {record.assignments_count ?? 0}
                                                {' '}petugas
                                            </td>
                                        )}

                                        <td>
                                            <span
                                                className={
                                                    `master-status ${record.is_active
                                                        ? 'active'
                                                        : 'inactive'
                                                    }`
                                                }
                                            >
                                                <i />

                                                {record.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </span>
                                        </td>

                                        <td>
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
                                        </td>
                                    </tr>
                                )
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="modern-empty">
                    <div className="empty-icon">
                        {isEmployee ? (
                            <Users size={30} />
                        ) : (
                            <Building2 size={30} />
                        )}
                    </div>

                    <strong>
                        Tidak ada data
                    </strong>

                    <p>
                        Tambahkan data baru atau
                        sesuaikan filter pencarian.
                    </p>
                </div>
            )}

            <div className="master-pagination">
                <span>
                    {records.from ?? 0}–{records.to ?? 0}
                    {' '}dari {records.total} data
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