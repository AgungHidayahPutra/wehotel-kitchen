import { useEffect, useState } from 'react';

import type { FormEvent } from 'react';

import {
    Head,
    Link,
    router,
} from '@inertiajs/react';

import {
    History,
    ArrowLeft,
    Search,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import AccountAuditTable from '@/Components/Security/AccountAuditTable';

import {
    AUDIT_EVENT_LABELS,
} from '@/types/account-security';

import type {
    AccountAuditProps,
    AccountAuditFilters,
} from '@/types/account-security';

export default function Audit({
    records,
    filters,
}: AccountAuditProps) {
    const [query, setQuery] =
        useState(filters);

    useEffect(() => {
        setQuery(filters);
    }, [filters]);

    function submit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        router.get(
            '/admin/users/audit',
            { ...query },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    }

    function reset() {
        setQuery({
            q: '',
            event: 'all',
        });

        router.get(
            '/admin/users/audit',
            {},
            {
                preserveState: true,
                replace: true,
            }
        );
    }

    return (
        <KitchenLayout
            title="Riwayat Aktivitas Akun"
            subtitle="Pantau perubahan akun dan aktivitas keamanan."
        >
            <Head title="Riwayat Aktivitas Akun" />

            <section className="master-overview">
                <div className="master-overview-icon">
                    <History size={29} />
                </div>

                <div className="master-overview-copy">
                    <span>SECURITY AUDIT</span>

                    <h2>Riwayat Aktivitas Akun</h2>

                    <p>
                        Catatan pengelolaan akun
                        WE KITCHEN.
                    </p>
                </div>

                <Link
                    href="/admin/users"
                    className="master-button gold"
                >
                    <ArrowLeft size={18} />

                    Daftar Pengguna
                </Link>
            </section>

            <article className="panel master-panel">
                <div className="master-table-heading">
                    <h2>Audit Log</h2>

                    <p>
                        {records.total} aktivitas
                        sesuai filter
                    </p>
                </div>

                <form
                    className="master-filters"
                    onSubmit={submit}
                >
                    <div className="master-search">
                        <Search size={18} />

                        <input
                            type="search"
                            value={query.q}
                            maxLength={100}
                            aria-label="Cari aktivitas akun"
                            placeholder="Cari username..."
                            onChange={(event) =>
                                setQuery((current) => ({
                                    ...current,
                                    q: event.target.value,
                                }))
                            }
                        />
                    </div>

                    <select
                        value={query.event}
                        aria-label="Filter aktivitas"
                        onChange={(event) =>
                            setQuery((current) => ({
                                ...current,

                                event: event.target.value as
                                    AccountAuditFilters['event'],
                            }))
                        }
                    >
                        <option value="all">
                            Semua aktivitas
                        </option>

                        {Object.entries(
                            AUDIT_EVENT_LABELS
                        ).map(([value, label]) => (
                            <option
                                key={value}
                                value={value}
                            >
                                {label}
                            </option>
                        ))}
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
                        onClick={reset}
                    >
                        Reset
                    </button>
                </form>

                <AccountAuditTable
                    records={records}
                />
            </article>
        </KitchenLayout>
    );
}