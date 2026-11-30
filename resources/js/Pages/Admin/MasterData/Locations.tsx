import { useEffect, useState } from 'react';

import type { FormEvent } from 'react';

import {
    Head,
    Link,
    router,
} from '@inertiajs/react';

import {
    Plus,
    Search,
    MapPin,
    Layers,
    Pencil,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    X,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import LocationForm from '@/Components/MasterData/LocationForm';

import type {
    LocationCategory,
    LocationFilters,
    LocationMasterKind,
    LocationMasterRecord,
    PaginatedData,
} from '@/types/location';

interface LocationsProps {
    kind: LocationMasterKind;

    records: PaginatedData<LocationMasterRecord>;

    categories: LocationCategory[];

    filters: LocationFilters;
}

export default function Locations({
    kind,
    records,
    categories,
    filters,
}: LocationsProps) {
    const isCategory = kind === 'categories';

    const title = isCategory
        ? 'Kategori Lokasi'
        : 'Lokasi Pemesanan';

    const baseUrl = isCategory
        ? '/admin/location-categories'
        : '/admin/locations';

    const [search, setSearch] =
        useState(filters.q);

    const [status, setStatus] =
        useState<LocationFilters['status']>(
            filters.status
        );

    const [formOpen, setFormOpen] =
        useState(false);

    const [selected, setSelected] =
        useState<LocationMasterRecord | null>(
            null
        );

    const [notification, setNotification] =
        useState('');

    useEffect(() => {
        setSearch(filters.q);
        setStatus(filters.status);
    }, [kind, filters.q, filters.status]);

    useEffect(() => {
        if (!notification) {
            return;
        }

        const timer = window.setTimeout(() => {
            setNotification('');
        }, 4000);

        return () => window.clearTimeout(timer);
    }, [notification]);

    function applyFilters(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        router.get(
            baseUrl,
            {
                q: search,
                status,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    }

    function resetFilters() {
        setSearch('');
        setStatus('all');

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

    function openCreateForm() {
        setSelected(null);
        setFormOpen(true);
    }

    function openEditForm(
        record: LocationMasterRecord
    ) {
        setSelected(record);
        setFormOpen(true);
    }

    function handleSuccess(message: string) {
        setFormOpen(false);
        setSelected(null);
        setNotification(message);
    }

    return (
        <KitchenLayout
            title={title}
            subtitle={
                isCategory
                    ? 'Kelola pengelompokan lokasi pemesanan.'
                    : 'Kelola meja, kamar dan area pelayanan resto.'
            }
        >
            <Head title={title} />

            {notification && (
                <div
                    className="master-toast"
                    role="status"
                >
                    <CircleCheck size={21} />

                    <span>{notification}</span>

                    <button
                        type="button"
                        onClick={() => setNotification('')}
                        aria-label="Tutup pemberitahuan"
                    >
                        <X size={18} />
                    </button>
                </div>
            )}

            <section className="master-overview">
                <div className="master-overview-icon">
                    {isCategory ? (
                        <Layers size={29} />
                    ) : (
                        <MapPin size={29} />
                    )}
                </div>

                <div className="master-overview-copy">
                    <span>MASTER DATA</span>

                    <h2>{title}</h2>

                    <p>
                        {isCategory
                            ? 'Kelompokkan lokasi sesuai kebutuhan hotel.'
                            : 'Lokasi aktif akan tersedia pada workspace Resto.'}
                    </p>
                </div>

                <button
                    type="button"
                    className="master-button gold"
                    onClick={openCreateForm}
                >
                    <Plus size={19} />

                    {isCategory
                        ? 'Tambah kategori'
                        : 'Tambah lokasi'}
                </button>
            </section>

            <div className="master-tabs">
                <Link
                    href="/admin/locations"
                    className={
                        `master-tab ${!isCategory ? 'active' : ''
                        }`
                    }
                >
                    <MapPin size={17} />
                    Lokasi Pemesanan
                </Link>

                <Link
                    href="/admin/location-categories"
                    className={
                        `master-tab ${isCategory ? 'active' : ''
                        }`
                    }
                >
                    <Layers size={17} />
                    Kategori Lokasi
                </Link>
            </div>

            <article className="panel master-panel">
                <div className="master-table-heading">
                    <div>
                        <h2>Daftar {title}</h2>

                        <p>
                            {records.total} data
                            sesuai filter
                        </p>
                    </div>
                </div>

                <form
                    className="master-filters"
                    onSubmit={applyFilters}
                >
                    <div className="master-search">
                        <Search size={18} />

                        <input
                            type="search"
                            value={search}
                            maxLength={100}
                            placeholder="Cari kode atau nama..."
                            aria-label="Cari data"
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <select
                        value={status}
                        aria-label="Filter status"
                        onChange={(event) =>
                            setStatus(
                                event.target.value as
                                LocationFilters['status']
                            )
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

                {records.data.length > 0 ? (
                    <div className="master-table-scroll">
                        <table className="master-table">
                            <thead>
                                <tr>
                                    <th>No.</th>

                                    <th>Kode</th>

                                    <th>Nama</th>

                                    {!isCategory && (
                                        <th>Kategori</th>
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
                                                {
                                                    (records.from ?? 1)
                                                    + index
                                                }
                                            </td>

                                            <td>
                                                <span className="master-code">
                                                    {record.code}
                                                </span>
                                            </td>

                                            <td>
                                                <strong>
                                                    {record.name}
                                                </strong>
                                            </td>

                                            {!isCategory && (
                                                <td>
                                                    {
                                                        record.category
                                                            ?.name ?? '—'
                                                    }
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
                                                        openEditForm(record)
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
                            {isCategory ? (
                                <Layers size={30} />
                            ) : (
                                <MapPin size={30} />
                            )}
                        </div>

                        <strong>
                            Tidak ada data
                        </strong>

                        <p>
                            Tambahkan data baru atau
                            sesuaikan filter pencarian.
                        </p>

                        <button
                            type="button"
                            className="master-button"
                            onClick={openCreateForm}
                        >
                            <Plus size={17} />
                            Tambah data
                        </button>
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
                                className="master-page-button"
                                disabled
                                aria-label="Halaman berikutnya"
                            >
                                <ChevronRight size={18} />
                            </button>
                        )}
                    </div>
                </div>
            </article>

            {formOpen && (
                <LocationForm
                    kind={kind}
                    record={selected}
                    categories={categories}
                    onClose={() => setFormOpen(false)}
                    onSuccess={handleSuccess}
                />
            )}
        </KitchenLayout>
    );
}