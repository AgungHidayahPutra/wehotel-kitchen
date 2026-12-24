import {
    ClipboardList,
} from 'lucide-react';

import {
    formatOperationalDate,
} from '@/Components/Kitchen/Expenditures/releasePresentation';

import type {
    KitchenReportGroup,
    KitchenReportResponse,
} from '@/types/kitchen-reports';

interface Props {
    report: KitchenReportResponse;
}

const rosterMessages = {

    ready: 'Belum ada petugas terjadwal',

    missing: 'Roster belum tersedia',

    requires_review: 'Roster perlu ditinjau',

    unknown: 'Informasi roster tidak tersedia',
};

const numberFormatter =
    new Intl.NumberFormat('id-ID');

/*
|--------------------------------------------------------------------------
| Shift and Scheduled Employee Information
|--------------------------------------------------------------------------
*/

function ReportShift({
    group,
}: {
    group: KitchenReportGroup;
}) {

    return (
        <div className="krep-shift-copy">

            <span className="krep-shift-badge">
                {group.shift_name}
            </span>

            {group.scheduled_employees.length > 0 ? (

                <div className="krep-shift-employees">

                    {group.scheduled_employees
                        .map(
                            (employee) =>
                                employee.employee_name,
                        )
                        .join(', ')}

                </div>

            ) : (

                <span className="krep-roster-note">

                    {
                        rosterMessages[
                        group.roster_status
                        ]
                        ?? rosterMessages.unknown
                    }

                </span>

            )}

        </div>
    );
}

/*
|--------------------------------------------------------------------------
| Kitchen Report Table
|--------------------------------------------------------------------------
*/

export default function KitchenReportTable({
    report,
}: Props) {

    /*
     * Group report entries by operational date.
     *
     * Date cells span all report rows on the same day.
     * Shift cells span matching historical employee groups.
     */

    const dates = new Map<
        string,
        KitchenReportGroup[]
    >();

    for (const group of report.groups) {

        if (group.rows.length === 0) {
            continue;
        }

        const existing =
            dates.get(group.operational_date)
            ?? [];

        existing.push(group);

        dates.set(
            group.operational_date,
            existing,
        );
    }

    const dateGroups =
        Array.from(dates.entries());

    const periodLabel =
        report.period.date_from
            === report.period.date_to

            ? formatOperationalDate(
                report.period.date_from,
            )

            : `${formatOperationalDate(
                report.period.date_from,
            )
            } — ${formatOperationalDate(
                report.period.date_to,
            )
            }`;

    return (
        <section className="krep-panel">

            <div className="krep-report-heading">

                <span>WE HOTEL</span>

                <h2>
                    LAPORAN PENGELUARAN KITCHEN
                </h2>

                <p>
                    {periodLabel}
                </p>

            </div>

            <div className="krep-table-meta">

                <strong>
                    Rincian Laporan
                </strong>

                <span>
                    {
                        numberFormatter.format(
                            report.summary.row_count,
                        )
                    } baris laporan
                </span>

            </div>

            <div className="krep-table-scroll">

                <table
                    className="krep-table"
                    aria-label="Laporan pengeluaran Kitchen"
                >

                    <colgroup>

                        <col style={{ width: '15%' }} />

                        <col style={{ width: '22%' }} />

                        <col style={{ width: '29%' }} />

                        <col style={{ width: '9%' }} />

                        <col style={{ width: '25%' }} />

                    </colgroup>

                    <thead>
                        <tr>

                            <th scope="col">
                                Tanggal
                            </th>

                            <th scope="col">
                                No CO
                            </th>

                            <th scope="col">
                                Food
                            </th>

                            <th
                                scope="col"
                                className="krep-numeric"
                            >
                                Qty
                            </th>

                            <th scope="col">
                                SHIFT
                            </th>

                        </tr>
                    </thead>

                    {dateGroups.length === 0 && (

                        <tbody>

                            <tr>

                                <td colSpan={5}>

                                    <div className="krep-empty">

                                        <ClipboardList
                                            size={34}
                                            strokeWidth={1.5}
                                        />

                                        <strong>
                                            Belum ada data laporan
                                        </strong>

                                        <p>
                                            Tidak ditemukan pengeluaran
                                            makanan pada periode dan
                                            filter yang dipilih.
                                        </p>

                                    </div>

                                </td>

                            </tr>

                        </tbody>

                    )}

                    {dateGroups.map(
                        ([date, groups]) => {

                            const dateRowCount =
                                groups.reduce(
                                    (total, group) =>
                                        total
                                        + group.rows.length,
                                    0,
                                );

                            return (

                                <tbody key={date}>

                                    {groups.flatMap(
                                        (group, groupIndex) =>

                                            group.rows.map(
                                                (item, rowIndex) => (

                                                    <tr
                                                        key={
                                                            `${groupIndex}-${rowIndex}`
                                                        }
                                                        className={
                                                            rowIndex === 0

                                                                ? 'krep-group-start'

                                                                : undefined
                                                        }
                                                    >

                                                        {groupIndex === 0 &&
                                                            rowIndex === 0 && (

                                                                <td
                                                                    className="krep-date-cell"

                                                                    rowSpan={
                                                                        dateRowCount
                                                                    }
                                                                >

                                                                    {
                                                                        formatOperationalDate(date)
                                                                    }

                                                                </td>

                                                            )}

                                                        <td className="krep-co-cell">

                                                            {item.co_number}

                                                        </td>

                                                        <td>

                                                            <strong className="krep-menu-name">

                                                                {item.menu_name}

                                                            </strong>

                                                            <small className="krep-menu-code">

                                                                {item.menu_code}

                                                            </small>

                                                        </td>

                                                        <td className="krep-quantity krep-numeric">

                                                            {
                                                                numberFormatter.format(
                                                                    item.quantity,
                                                                )
                                                            }

                                                        </td>

                                                        {rowIndex === 0 && (

                                                            <td
                                                                className="krep-shift-cell"

                                                                rowSpan={
                                                                    group.rows.length
                                                                }
                                                            >

                                                                <ReportShift
                                                                    group={group}
                                                                />

                                                            </td>

                                                        )}

                                                    </tr>
                                                ),
                                            ),
                                    )}

                                </tbody>
                            );
                        },
                    )}

                    <tfoot>

                        <tr>

                            <td colSpan={3}>

                                TOTAL QUANTITY

                            </td>

                            <td className="krep-numeric">

                                {
                                    numberFormatter.format(
                                        report.summary.total_quantity,
                                    )
                                }

                            </td>

                            <td />

                        </tr>

                    </tfoot>

                </table>

            </div>

            <p className="krep-table-note">

                Tanggal dan informasi petugas mengikuti
                kondisi yang tersimpan saat pengeluaran
                makanan dicatat.

            </p>

        </section>
    );
}