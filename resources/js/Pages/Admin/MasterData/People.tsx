import { useEffect, useState } from 'react';

import type { FormEvent } from 'react';

import { createPortal } from 'react-dom';

import {
    Head,
    Link,
    router,
} from '@inertiajs/react';

import {
    Users,
    Building2,
    Plus,
    Search,
    CircleCheck,
    X,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import PeopleForm from '@/Components/People/PeopleForm';
import PeopleTable from '@/Components/People/PeopleTable';
import PeopleSummaryCards from '@/Components/People/PeopleSummaryCards';

import { PEOPLE_LABELS } from '@/types/people';

import type {
    DepartmentOption,
    PeopleMasterKind,
    PeopleRecord,
    PeopleFilters,
    PeopleSummary,
} from '@/types/people';

import type {
    PaginatedData,
} from '@/types/location';

interface PeopleProps {
    kind: PeopleMasterKind;
    records: PaginatedData<PeopleRecord>;
    departments: DepartmentOption[];
    filters: PeopleFilters;
    summary: PeopleSummary;
}

export default function People(
    props: PeopleProps
) {
    return (
        <PeopleMasterPage
            key={props.kind}
            {...props}
        />
    );
}

function PeopleMasterPage({
    kind,
    records,
    departments,
    filters,
    summary,
}: PeopleProps) {
    const isEmployee = kind === 'employees';

    const subject = PEOPLE_LABELS[kind];

    const baseUrl = `/admin/people/${kind}`;

    const [query, setQuery] =
        useState(filters);

    const [formOpen, setFormOpen] =
        useState(false);

    const [selected, setSelected] =
        useState<PeopleRecord | null>(null);

    const [notification, setNotification] =
        useState('');

    useEffect(() => {
        setQuery(filters);
    }, [filters]);

    useEffect(() => {
        if (!notification) {
            return;
        }

        const timer = window.setTimeout(
            () => setNotification(''),
            4000
        );

        return () =>
            window.clearTimeout(timer);
    }, [notification]);

    function applyFilters(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        router.get(
            baseUrl,
            { ...query },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    }

    function resetFilters() {
        setQuery({
            q: '',
            status: 'all',
            department_id: '',
            account: 'all',
        });

        router.get(
            baseUrl,
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    }

    function openCreate() {
        setSelected(null);
        setFormOpen(true);
    }

    function openEdit(
        record: PeopleRecord
    ) {
        setSelected(record);
        setFormOpen(true);
    }

    function handleSuccess(
        message: string
    ) {
        setFormOpen(false);
        setSelected(null);
        setNotification(message);
    }

    return (
        <KitchenLayout
            title="Manajemen Petugas"
            subtitle="Kelola identitas dan departemen petugas hotel."
        >
            <Head title={`Manajemen ${subject}`} />

            {notification && createPortal(
                <div
                    className="master-toast"
                    role="status"
                >
                    <CircleCheck size={21} />

                    <span>{notification}</span>

                    <button
                        type="button"
                        onClick={() =>
                            setNotification('')
                        }
                        aria-label="Tutup pemberitahuan"
                    >
                        <X size={18} />
                    </button>
                </div>,

                document.body
            )}

            <section className="master-overview">
                <div className="master-overview-icon">
                    {isEmployee ? (
                        <Users size={29} />
                    ) : (
                        <Building2 size={29} />
                    )}
                </div>

                <div className="master-overview-copy">
                    <span>
                        HUMAN RESOURCES MANAGEMENT
                    </span>

                    <h2>
                        Manajemen {subject}
                    </h2>

                    <p>
                        {isEmployee
                            ? 'Kelola identitas petugas operasional WE HOTEL.'
                            : 'Kelola departemen dan penempatan petugas.'}
                    </p>
                </div>

                <button
                    type="button"
                    className="master-button gold"
                    onClick={openCreate}
                >
                    <Plus size={19} />

                    Tambah {subject}
                </button>
            </section>

            <nav
                className="master-tabs"
                aria-label="Navigasi master petugas"
            >
                <Link
                    href="/admin/people/employees"
                    className={
                        `master-tab ${isEmployee ? 'active' : ''
                        }`
                    }
                    aria-current={
                        isEmployee
                            ? 'page'
                            : undefined
                    }
                >
                    <Users size={17} />

                    Daftar Petugas
                </Link>

                <Link
                    href="/admin/people/departments"
                    className={
                        `master-tab ${!isEmployee ? 'active' : ''
                        }`
                    }
                    aria-current={
                        !isEmployee
                            ? 'page'
                            : undefined
                    }
                >
                    <Building2 size={17} />

                    Departemen
                </Link>
            </nav>

            <PeopleSummaryCards
                kind={kind}
                summary={summary}
            />

            <article className="panel master-panel">
                <div className="master-table-heading">
                    <h2>Daftar {subject}</h2>

                    <p>
                        {records.total} data
                        sesuai filter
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
                            placeholder="Cari nama atau kode..."
                            aria-label="Cari data petugas"
                            onChange={(event) =>
                                setQuery((current) => ({
                                    ...current,

                                    q: event.target.value,
                                }))
                            }
                        />
                    </div>

                    {isEmployee && (
                        <>
                            <select
                                value={query.department_id}
                                aria-label="Filter departemen"
                                onChange={(event) =>
                                    setQuery((current) => ({
                                        ...current,

                                        department_id:
                                            event.target.value,
                                    }))
                                }
                            >
                                <option value="">
                                    Semua departemen
                                </option>

                                {departments.map((item) => (
                                    <option
                                        key={item.id}
                                        value={item.id}
                                    >
                                        {item.name}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={query.account}
                                aria-label="Filter akun"
                                onChange={(event) =>
                                    setQuery((current) => ({
                                        ...current,

                                        account:
                                            event.target.value as
                                            PeopleFilters['account'],
                                    }))
                                }
                            >
                                <option value="all">
                                    Semua akun
                                </option>

                                <option value="linked">
                                    Memiliki akun
                                </option>

                                <option value="unlinked">
                                    Belum memiliki akun
                                </option>
                            </select>
                        </>
                    )}

                    <select
                        value={query.status}
                        aria-label="Filter status"
                        onChange={(event) =>
                            setQuery((current) => ({
                                ...current,

                                status:
                                    event.target.value as
                                    PeopleFilters['status'],
                            }))
                        }
                    >
                        <option value="all">
                            Semua status
                        </option>

                        <option value="active">
                            Aktif
                        </option>

                        <option value="inactive">
                            Nonaktif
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

                <PeopleTable
                    kind={kind}
                    records={records}
                    onEdit={openEdit}
                />
            </article>

            {formOpen && (
                <PeopleForm
                    kind={kind}
                    record={selected}
                    departments={departments}
                    onClose={() =>
                        setFormOpen(false)
                    }
                    onSuccess={handleSuccess}
                />
            )}
        </KitchenLayout>
    );
}