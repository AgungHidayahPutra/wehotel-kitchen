import { Link } from '@inertiajs/react';

import {
    ChefHat,
    CupSoda,
    Utensils,
    Star,
    Pencil,
    ChevronLeft,
    ChevronRight,
    Layers,
} from 'lucide-react';

import type {
    MenuMasterKind,
    MenuMasterRecord,
} from '@/types/menu';

import type {
    PaginatedData,
} from '@/types/location';

interface MenuTableProps {
    kind: MenuMasterKind;
    records: PaginatedData<MenuMasterRecord>;
    onEdit: (record: MenuMasterRecord) => void;
}

export default function MenuTable({
    kind,
    records,
    onEdit,
}: MenuTableProps) {
    const isItem = kind === 'items';
    const isGroup = kind === 'groups';

    return (
        <>
            {records.data.length > 0 ? (
                <div className="master-table-scroll">
                    <table className="master-table menu-table">
                        <thead>
                            <tr>
                                <th>No.</th>

                                <th>
                                    {isItem ? 'Menu' : 'Nama'}
                                </th>

                                {(isItem || isGroup) && (
                                    <th>Kategori</th>
                                )}

                                {isItem && (
                                    <>
                                        <th>Produksi</th>
                                        <th>Ketersediaan</th>
                                    </>
                                )}

                                <th>Status</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>

                        <tbody>
                            {records.data.map(
                                (record, index) => {
                                    const Icon = !isItem
                                        ? Layers
                                        : record.item_type === 'beverage'
                                            ? CupSoda
                                            : Utensils;

                                    return (
                                        <tr key={record.id}>
                                            <td>
                                                {(records.from ?? 1) + index}
                                            </td>

                                            <td>
                                                <div className="menu-name-cell">
                                                    <div className="menu-item-icon">
                                                        <Icon size={20} />
                                                    </div>

                                                    <div className="menu-item-copy">
                                                        <div className="menu-item-title">
                                                            <strong>
                                                                {record.name}
                                                            </strong>

                                                            {record.is_favorite && (
                                                                <Star
                                                                    size={15}
                                                                    fill="#b38c4d"
                                                                    color="#b38c4d"
                                                                    aria-label="Favorit"
                                                                />
                                                            )}
                                                        </div>

                                                        <small>
                                                            {record.code}

                                                            {isItem && (
                                                                <>
                                                                    {' · '}
                                                                    {
                                                                        record.item_type === 'food'
                                                                            ? 'Makanan'
                                                                            : 'Minuman'
                                                                    }
                                                                </>
                                                            )}
                                                        </small>

                                                        {!!record.aliases?.length && (
                                                            <small className="menu-alias-preview">
                                                                Alias: {
                                                                    record.aliases
                                                                        .map((item) => item.alias)
                                                                        .join(', ')
                                                                }
                                                            </small>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            {(isItem || isGroup) && (
                                                <td>
                                                    {record.category?.name ?? '—'}

                                                    {record.group && (
                                                        <small className="menu-cell-subtitle">
                                                            {record.group.name}
                                                        </small>
                                                    )}
                                                </td>
                                            )}

                                            {isItem && (
                                                <>
                                                    <td>
                                                        <span className="menu-station">
                                                            {
                                                                record.station?.code === 'KITCHEN'
                                                                    ? <ChefHat size={15} />
                                                                    : <CupSoda size={15} />
                                                            }

                                                            {record.station?.name ?? '—'}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <span
                                                            className={
                                                                `master-status ${record.is_available
                                                                    ? 'active'
                                                                    : 'unavailable'
                                                                }`
                                                            }
                                                        >
                                                            <i />

                                                            {record.is_available
                                                                ? 'Tersedia'
                                                                : 'Habis'}
                                                        </span>
                                                    </td>
                                                </>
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
                                    );
                                }
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="modern-empty">
                    <div className="empty-icon">
                        <Utensils size={30} />
                    </div>

                    <strong>Tidak ada data</strong>

                    <p>
                        Tambahkan data atau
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