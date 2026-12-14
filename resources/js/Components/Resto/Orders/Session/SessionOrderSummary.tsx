import {
    useState,
} from 'react';

import {
    ReceiptText,
    ChefHat,
    CupSoda,
    Utensils,
    LayoutGrid,
    Layers,
    Info,
} from 'lucide-react';

import type {
    SessionMenuSummary,
} from '@/types/session-detail';

type SummaryFilter =
    | 'all'
    | 'food'
    | 'beverage';

interface Props {
    summary: SessionMenuSummary;
}

export default function SessionOrderSummary({
    summary,
}: Props) {
    const [filter, setFilter] =
        useState<SummaryFilter>('all');

    const filteredItems =
        summary.items.filter(item =>
            filter === 'all'
            || item.item_type === filter
        );

    const filteredQuantity =
        filteredItems.reduce(
            (total, item) =>
                total + item.total_quantity,
            0,
        );

    return (
        <section className="order-panel session-summary-panel">

            {/* Section Heading */}

            <div className="order-panel-heading">
                <div>
                    <span className="order-eyebrow">
                        ORDER SUMMARY
                    </span>

                    <h2>
                        Ringkasan Seluruh Pesanan
                    </h2>

                    <p>
                        Akumulasi menu dari seluruh
                        Captain Order dalam sesi ini.
                    </p>
                </div>

                <Layers
                    size={25}
                    className="session-detail-item-icon"
                />
            </div>

            {/* Summary Cards */}

            <div className="session-summary-stats">

                <article className="session-summary-stat primary">

                    <ReceiptText size={24} />

                    <span>
                        Total CO Resto
                    </span>

                    <strong>
                        {summary.total_quantity}

                        <small> qty</small>
                    </strong>

                    <p>
                        Seluruh makanan dan minuman
                    </p>
                </article>

                <article className="session-summary-stat">

                    <ChefHat size={24} />

                    <span>
                        Total CO Kitchen
                    </span>

                    <strong>
                        {summary.kitchen_quantity}

                        <small> qty</small>
                    </strong>

                    <p>
                        Dikerjakan oleh Kitchen
                    </p>
                </article>

                <article className="session-summary-stat">

                    <CupSoda size={24} />

                    <span>
                        Qty Station Resto
                    </span>

                    <strong>
                        {summary.resto_quantity}

                        <small> qty</small>
                    </strong>

                    <p>
                        Dikerjakan oleh Resto
                    </p>
                </article>

            </div>

            {/* Filters */}

            <div className="session-summary-filters">

                <button
                    type="button"

                    className={
                        filter === 'all'
                            ? 'selected'
                            : ''
                    }

                    aria-pressed={filter === 'all'}

                    onClick={() =>
                        setFilter('all')
                    }
                >
                    <LayoutGrid size={17} />

                    Semua Menu
                </button>

                <button
                    type="button"

                    className={
                        filter === 'food'
                            ? 'selected'
                            : ''
                    }

                    aria-pressed={filter === 'food'}

                    onClick={() =>
                        setFilter('food')
                    }
                >
                    <Utensils size={17} />

                    Makanan
                </button>

                <button
                    type="button"

                    className={
                        filter === 'beverage'
                            ? 'selected'
                            : ''
                    }

                    aria-pressed={
                        filter === 'beverage'
                    }

                    onClick={() =>
                        setFilter('beverage')
                    }
                >
                    <CupSoda size={17} />

                    Minuman
                </button>

            </div>

            {/* Menu Count */}

            <div className="session-summary-count">

                <Layers size={17} />

                <span>
                    {filteredItems.length}
                    {' dari '}
                    {summary.menu_count}
                    {' baris ringkasan menu'}
                </span>

            </div>

            {/* Empty State */}

            {filteredItems.length === 0 ? (
                <div className="order-empty">

                    <ReceiptText size={34} />

                    <strong>
                        {summary.menu_count === 0
                            ? 'Belum ada pesanan'
                            : 'Tidak ada menu pada filter ini'}
                    </strong>

                    <p>
                        {summary.menu_count === 0
                            ? 'Ringkasan akan muncul setelah Captain Order berhasil dibuat.'
                            : 'Pilih filter lain untuk melihat pesanan.'}
                    </p>

                </div>
            ) : (

                /* Menu Summary Table */

                <div className="session-summary-table-wrapper">

                    <table className="session-summary-table">

                        <thead>
                            <tr>
                                <th>No.</th>

                                <th>Nama Menu</th>

                                <th>Station</th>

                                <th className="summary-number">
                                    Jumlah CO
                                </th>

                                <th className="summary-number">
                                    Total Qty
                                </th>
                            </tr>
                        </thead>

                        <tbody>

                            {filteredItems.map(
                                (item, index) => {
                                    const Icon =
                                        item.item_type === 'food'
                                            ? Utensils
                                            : CupSoda;

                                    return (
                                        <tr
                                            key={JSON.stringify([
                                                item.menu_item_id,
                                                item.menu_code,
                                                item.menu_name,
                                                item.item_type,
                                                item.station_code,
                                                item.station_name,
                                            ])}
                                        >
                                            <td className="summary-row-number">
                                                {index + 1}
                                            </td>

                                            <td>
                                                <div className="summary-menu-identity">

                                                    <div
                                                        className={`summary-menu-icon ${item.item_type === 'beverage'
                                                                ? 'beverage'
                                                                : ''
                                                            }`}
                                                    >
                                                        <Icon size={19} />
                                                    </div>

                                                    <div>
                                                        <strong>
                                                            {item.menu_name}
                                                        </strong>

                                                        <small>
                                                            {item.menu_code}
                                                        </small>
                                                    </div>

                                                </div>
                                            </td>

                                            <td>
                                                <span
                                                    className={`summary-station ${item.station_code === 'KITCHEN'
                                                            ? 'kitchen'
                                                            : 'resto'
                                                        }`}
                                                >
                                                    {item.station_name}
                                                </span>
                                            </td>

                                            <td className="summary-number">
                                                {item.orders_count}
                                            </td>

                                            <td className="summary-number">
                                                <strong className="summary-quantity">
                                                    {item.total_quantity}
                                                </strong>
                                            </td>

                                        </tr>
                                    );
                                },
                            )}

                        </tbody>

                        <tfoot>
                            <tr>
                                <td colSpan={4}>
                                    {filter === 'all'
                                        ? 'Total Seluruh Pesanan'
                                        : 'Total Sesuai Filter'}
                                </td>

                                <td className="summary-number">
                                    {filteredQuantity}
                                    {' qty'}
                                </td>
                            </tr>
                        </tfoot>

                    </table>

                </div>
            )}

            {/* Summary Information */}

            <div className="session-summary-note">

                <Info size={19} />

                <div>
                    <strong>
                        Informasi Ringkasan
                    </strong>

                    <p>
                        Ringkasan hanya menghitung
                        pesanan yang tersimpan dan
                        tidak dibatalkan.
                        Catatan khusus tetap tersedia
                        pada detail masing-masing CO.
                    </p>
                </div>

            </div>

        </section>
    );
}