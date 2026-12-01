import { useEffect, useState } from 'react';

import type { FormEvent } from 'react';

import { createPortal } from 'react-dom';

import {
    Head,
    Link,
    router,
} from '@inertiajs/react';

import {
    Utensils,
    Layers,
    FolderTree,
    ChefHat,
    Search,
    Plus,
    CircleCheck,
    X,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import MenuForm from '@/Components/MasterData/MenuForm';
import MenuTable from '@/Components/MasterData/MenuTable';

import {
    MENU_MASTER_LABELS,
} from '@/types/menu';

import type {
    MenuFilters,
    MenuMasterKind,
    MenuMasterRecord,
    MenuOption,
    MenuGroupOption,
} from '@/types/menu';

import type {
    PaginatedData,
} from '@/types/location';

interface MenusProps {
    kind: MenuMasterKind;
    records: PaginatedData<MenuMasterRecord>;
    filters: MenuFilters;
    categories: MenuOption[];
    groups: MenuGroupOption[];
    stations: MenuOption[];
}

const tabs = [
    {
        key: 'items',
        icon: Utensils,
    },
    {
        key: 'categories',
        icon: Layers,
    },
    {
        key: 'groups',
        icon: FolderTree,
    },
    {
        key: 'stations',
        icon: ChefHat,
    },
] as const;

export default function Menus(props: MenusProps) {
    return (
        <MenuMasterPage
            key={props.kind}
            {...props}
        />
    );
}

function MenuMasterPage({
    kind,
    records,
    filters,
    categories,
    groups,
    stations,
}: MenusProps) {
    const isItem = kind === 'items';
    const isGroup = kind === 'groups';
    const isStation = kind === 'stations';

    const title = MENU_MASTER_LABELS[kind];

    const baseUrl = `/admin/menu-master/${kind}`;

    const [query, setQuery] = useState(filters);

    const [formOpen, setFormOpen] =
        useState(false);

    const [selected, setSelected] =
        useState<MenuMasterRecord | null>(null);

    const [notification, setNotification] =
        useState('');

    const canCreate =
        !isStation &&
        (!(isItem || isGroup) || categories.length > 0) &&
        (!isItem || stations.length > 0);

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

        return () => window.clearTimeout(timer);
    }, [notification]);

    function applyFilters(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        router.get(
            baseUrl,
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
            status: 'all',
            type: 'all',
            availability: 'all',
            category_id: '',
        });

        router.get(
            baseUrl,
            {},
            {
                preserveScroll: true,
                preserveState: true,
                replace: true,
            }
        );
    }

    function openCreate() {
        setSelected(null);
        setFormOpen(true);
    }

    function openEdit(
        record: MenuMasterRecord
    ) {
        setSelected(record);
        setFormOpen(true);
    }

    function handleSuccess(message: string) {
        setSelected(null);
        setFormOpen(false);
        setNotification(message);
    }

    return (
        <KitchenLayout
            title="Manajemen Menu"
            subtitle="Kelola katalog makanan dan minuman WE HOTEL."
        >
            <Head title={title} />

            {notification && createPortal(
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
                </div>,
                document.body
            )}

            <section className="master-overview">
                <div className="master-overview-icon">
                    <Utensils size={29} />
                </div>

                <div className="master-overview-copy">
                    <span>FOOD & BEVERAGE MANAGEMENT</span>

                    <h2>{title}</h2>

                    <p>
                        Katalog operasional,
                        kategori dan tujuan produksi.
                    </p>
                </div>

                {!isStation && (
                    <button
                        type="button"
                        className="master-button gold"
                        disabled={!canCreate}
                        onClick={openCreate}
                    >
                        <Plus size={19} />

                        {isItem
                            ? 'Tambah Menu'
                            : `Tambah ${title}`}
                    </button>
                )}
            </section>

            <nav
                className="master-tabs"
                aria-label="Navigasi master menu"
            >
                {tabs.map(({ key, icon: Icon }) => (
                    <Link
                        key={key}
                        href={`/admin/menu-master/${key}`}
                        className={
                            `master-tab ${kind === key
                                ? 'active'
                                : ''
                            }`
                        }
                        aria-current={
                            kind === key
                                ? 'page'
                                : undefined
                        }
                    >
                        <Icon size={17} />

                        {MENU_MASTER_LABELS[key]}
                    </Link>
                ))}
            </nav>

            {!isStation && !canCreate && (
                <div className="menu-master-notice">
                    Buat kategori terlebih dahulu
                    dan pastikan tujuan produksi
                    sudah tersedia.
                </div>
            )}

            {isStation && (
                <div className="menu-master-notice">
                    KITCHEN dan RESTO adalah tujuan
                    produksi internal. Kode station
                    tidak dapat diubah.
                </div>
            )}

            <article className="panel master-panel">
                <div className="master-table-heading">
                    <div>
                        <h2>{title}</h2>

                        <p>
                            {records.total} data
                            sesuai filter
                        </p>
                    </div>
                </div>

                <form
                    className="master-filters menu-filters"
                    onSubmit={applyFilters}
                >
                    <div className="master-search">
                        <Search size={18} />

                        <input
                            type="search"
                            maxLength={100}
                            value={query.q}
                            aria-label="Cari menu"
                            placeholder={
                                isItem
                                    ? 'Cari nama, kode, alias...'
                                    : 'Cari nama atau kode...'
                            }
                            onChange={(event) =>
                                setQuery((current) => ({
                                    ...current,
                                    q: event.target.value,
                                }))
                            }
                        />
                    </div>

                    {(isItem || isGroup) && (
                        <select
                            value={query.category_id}
                            aria-label="Filter kategori"
                            onChange={(event) =>
                                setQuery((current) => ({
                                    ...current,
                                    category_id: event.target.value,
                                }))
                            }
                        >
                            <option value="">
                                Semua kategori
                            </option>

                            {categories.map((item) => (
                                <option
                                    key={item.id}
                                    value={item.id}
                                >
                                    {item.name}
                                </option>
                            ))}
                        </select>
                    )}

                    {isItem && (
                        <>
                            <select
                                value={query.type}
                                aria-label="Filter jenis menu"
                                onChange={(event) =>
                                    setQuery((current) => ({
                                        ...current,

                                        type: event.target.value as
                                            MenuFilters['type'],
                                    }))
                                }
                            >
                                <option value="all">
                                    Semua jenis
                                </option>

                                <option value="food">
                                    Makanan
                                </option>

                                <option value="beverage">
                                    Minuman
                                </option>
                            </select>

                            <select
                                value={query.availability}
                                aria-label="Filter ketersediaan"
                                onChange={(event) =>
                                    setQuery((current) => ({
                                        ...current,

                                        availability:
                                            event.target.value as
                                            MenuFilters['availability'],
                                    }))
                                }
                            >
                                <option value="all">
                                    Semua ketersediaan
                                </option>

                                <option value="available">
                                    Tersedia
                                </option>

                                <option value="unavailable">
                                    Habis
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

                                status: event.target.value as
                                    MenuFilters['status'],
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

                <MenuTable
                    kind={kind}
                    records={records}
                    onEdit={openEdit}
                />
            </article>

            {formOpen && (
                <MenuForm
                    kind={kind}
                    record={selected}
                    categories={categories}
                    groups={groups}
                    stations={stations}
                    onClose={() => setFormOpen(false)}
                    onSuccess={handleSuccess}
                />
            )}
        </KitchenLayout>
    );
}