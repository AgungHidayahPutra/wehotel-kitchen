import {
    ClipboardList,
    ChevronLeft,
    ChevronRight,
    Eye,
} from 'lucide-react';

import type {
    KitchenFoodRelease,
    KitchenFoodReleaseListResponse,
} from '@/types/kitchen-food-releases';

import {
    formatOperationalDate,
    formatReleaseDateTime,
    rosterLabels,
} from './releasePresentation';

interface Props {
    result: KitchenFoodReleaseListResponse;

    onPageChange: (page: number) => void;

    onOpenDetail: (release: KitchenFoodRelease) => void;
}

export default function FoodReleaseTable({
    result,
    onPageChange,
    onOpenDetail,
}: Props) {

    const {

        releases,

        summary,

        pagination,

    } = result;

    const firstRow = pagination.total > 0
        && releases.length > 0
        ? (
            pagination.current_page - 1
        ) * pagination.per_page + 1
        : 0;

    const lastRow = firstRow > 0
        ? firstRow + releases.length - 1
        : 0;

    return (
        <section className="panel kfr-table-panel">

            <div className="kfr-table-heading">
                <div>
                    <h2>Riwayat Pengeluaran</h2>

                    <p>
                        {pagination.total}
                        {' catatan pengeluaran ditemukan'}
                    </p>
                </div>
            </div>

            {releases.length === 0 ? (

                <div className="kfr-empty">
                    <ClipboardList size={42} />

                    <strong>
                        Belum ada data pengeluaran
                    </strong>

                    <p>
                        Tidak ditemukan pengeluaran makanan
                        pada filter yang dipilih.
                    </p>
                </div>

            ) : (

                <div className="kfr-table-scroll">

                    <table className="kfr-table">

                        <thead>
                            <tr>
                                <th>No.</th>

                                <th>Tanggal Operasional</th>

                                <th>Waktu Keluar</th>

                                <th>Nomor CO</th>

                                <th>Menu Makanan</th>

                                <th className="kfr-quantity">
                                    Qty
                                </th>

                                <th>Shift</th>

                                <th>Petugas Pencatat</th>

                                <th>Roster</th>

                                <th className="kfr-action-heading">
                                    Aksi
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {releases.map((release, index) => (
                                <tr key={release.id}>

                                    <td>
                                        {firstRow + index}
                                    </td>

                                    <td>
                                        {formatOperationalDate(
                                            release.operational_date,
                                        )}
                                    </td>

                                    <td>
                                        {formatReleaseDateTime(
                                            release.released_at,
                                        )}
                                    </td>

                                    <td>
                                        <strong className="kfr-co-number">
                                            {release.co_number}
                                        </strong>
                                    </td>

                                    <td>
                                        <div className="kfr-cell-stack">
                                            <strong>
                                                {release.menu_name}
                                            </strong>

                                            <small>
                                                {release.menu_code}
                                            </small>
                                        </div>
                                    </td>

                                    <td className="kfr-quantity">
                                        <strong className="kfr-quantity-value">
                                            {release.quantity}
                                        </strong>
                                    </td>

                                    <td>
                                        <span className="kfr-shift-badge">
                                            {release.shift_name}
                                        </span>
                                    </td>

                                    <td>
                                        <div className="kfr-cell-stack">
                                            <strong>
                                                {
                                                    release.recorder.employee_name
                                                    ?? 'Tidak diketahui'
                                                }
                                            </strong>

                                            <small>
                                                {
                                                    release.recorder.employee_code
                                                    ?? '—'
                                                }
                                            </small>

                                            {
                                                release.recorder.is_scheduled
                                                === false
                                                && (
                                                    <small className="kfr-recorder-warning">
                                                        Pencatat di luar roster
                                                    </small>
                                                )
                                            }
                                        </div>
                                    </td>

                                    <td>
                                        <span
                                            className={
                                                'kfr-roster-badge '
                                                + `kfr-roster-${release.roster_status}`
                                            }
                                        >
                                            {
                                                rosterLabels[
                                                release.roster_status
                                                ]
                                                ?? 'Tidak diketahui'
                                            }
                                        </span>
                                    </td>

                                    <td className="kfr-action-cell">

                                        <button
                                            type="button"
                                            className="kfr-button kfr-detail-button"
                                            aria-label={
                                                `Lihat detail pengeluaran ${release.menu_name} ${release.co_number}`
                                            }
                                            onClick={() =>
                                                onOpenDetail(release)
                                            }
                                        >
                                            <Eye size={16} />

                                            Detail
                                        </button>

                                    </td>

                                </tr>
                            ))}
                        </tbody>

                        <tfoot>
                            <tr>
                                <td colSpan={5}>
                                    Total quantity seluruh hasil filter
                                </td>

                                <td className="kfr-quantity">
                                    {summary.total_quantity}
                                </td>

                                <td colSpan={4} />
                            </tr>
                        </tfoot>

                    </table>

                </div>
            )}

            <div className="kfr-pagination">

                <span>
                    Menampilkan {firstRow}
                    {' – '}
                    {lastRow}
                    {' dari '}
                    {pagination.total}
                    {' catatan'}
                </span>

                <div className="kfr-pagination-actions">

                    <button
                        type="button"
                        className="kfr-button"
                        disabled={
                            pagination.current_page <= 1
                        }
                        onClick={() =>
                            onPageChange(
                                pagination.current_page - 1,
                            )
                        }
                    >
                        <ChevronLeft size={17} />

                        Sebelumnya
                    </button>

                    <span>
                        {pagination.current_page}
                        {' / '}
                        {pagination.last_page}
                    </span>

                    <button
                        type="button"
                        className="kfr-button"
                        disabled={
                            pagination.current_page
                            >= pagination.last_page
                        }
                        onClick={() =>
                            onPageChange(
                                pagination.current_page + 1,
                            )
                        }
                    >
                        Berikutnya

                        <ChevronRight size={17} />
                    </button>

                </div>
            </div>

        </section>
    );
}