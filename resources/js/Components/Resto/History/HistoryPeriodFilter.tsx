import {
    useState,
} from 'react';

import {
    CalendarDays,
    CalendarRange,
} from 'lucide-react';

import type {
    HistoryDateFilters,
    HistoryPeriod,
} from '@/types/resto-history';

interface Props {
    value: HistoryDateFilters;

    onChange: (
        value: HistoryDateFilters,
    ) => void;
}

interface CustomDateProps {
    value: HistoryDateFilters;

    onChange: (
        value: HistoryDateFilters,
    ) => void;
}

/*
|--------------------------------------------------------------------------
| Period Options
|--------------------------------------------------------------------------
*/

const PERIOD_OPTIONS: {
    value: HistoryPeriod;
    label: string;
}[] = [
        {
            value: 'all',
            label: 'Semua Tanggal',
        },
        {
            value: 'today',
            label: 'Hari Ini',
        },
        {
            value: 'yesterday',
            label: 'Kemarin',
        },
        {
            value: 'last_7_days',
            label: '7 Hari Terakhir',
        },
        {
            value: 'this_month',
            label: 'Bulan Ini',
        },
        {
            value: 'custom',
            label: 'Rentang Tanggal',
        },
    ];

const DATE_INPUT_CLASS = `
    h-11 w-full min-w-0
    rounded-xl border border-slate-200
    bg-white px-3
    text-sm text-slate-700
    outline-none transition
    focus:border-[#B38C4D]
    focus:ring-2
    focus:ring-[#B38C4D]/20
`;

/*
|--------------------------------------------------------------------------
| Current Calendar Date in WIB
|--------------------------------------------------------------------------
*/

function todayInJakarta(): string {
    const parts = new Intl.DateTimeFormat(
        'en-CA',
        {
            timeZone: 'Asia/Jakarta',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        },
    ).formatToParts(new Date());

    const year =
        parts.find(
            part => part.type === 'year',
        )?.value;

    const month =
        parts.find(
            part => part.type === 'month',
        )?.value;

    const day =
        parts.find(
            part => part.type === 'day',
        )?.value;

    return `${year}-${month}-${day}`;
}

/*
|--------------------------------------------------------------------------
| Custom Date Range
|--------------------------------------------------------------------------
*/

function CustomDateRange({
    value,
    onChange,
}: CustomDateProps) {
    const [dateFrom, setDateFrom] =
        useState(value.date_from ?? '');

    const [dateTo, setDateTo] =
        useState(value.date_to ?? '');

    const valid =
        dateFrom !== ''
        && dateTo !== ''
        && dateFrom <= dateTo;

    function updateRange(
        from: string,
        to: string,
    ) {
        setDateFrom(from);

        setDateTo(to);

        /*
         * Keep the last valid filter
         * until both dates are valid.
         */

        if (
            from === ''
            || to === ''
            || from > to
        ) {
            return;
        }

        if (
            from === value.date_from
            && to === value.date_to
        ) {
            return;
        }

        onChange({
            period: 'custom',

            date_from: from,

            date_to: to,
        });
    }

    return (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                {/* Start Date */}

                <label className="min-w-0 space-y-1.5">

                    <span className="block text-xs font-semibold text-slate-600">
                        Tanggal Mulai
                    </span>

                    <input
                        type="date"
                        value={dateFrom}
                        onChange={event =>
                            updateRange(
                                event.target.value,
                                dateTo,
                            )
                        }
                        className={DATE_INPUT_CLASS}
                    />

                </label>

                {/* End Date */}

                <label className="min-w-0 space-y-1.5">

                    <span className="block text-xs font-semibold text-slate-600">
                        Tanggal Akhir
                    </span>

                    <input
                        type="date"
                        value={dateTo}
                        onChange={event =>
                            updateRange(
                                dateFrom,
                                event.target.value,
                            )
                        }
                        className={DATE_INPUT_CLASS}
                    />

                </label>

            </div>

            {!valid ? (
                <div
                    role="alert"
                    className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800"
                >
                    <p>
                        {dateFrom && dateTo
                            ? 'Tanggal akhir tidak boleh sebelum tanggal mulai.'
                            : 'Lengkapi tanggal mulai dan tanggal akhir.'}
                    </p>

                    <p className="mt-1">
                        Hasil masih menggunakan
                        rentang tanggal terakhir
                        yang valid:
                        {' '}
                        {value.date_from}
                        {' s.d. '}
                        {value.date_to}.
                    </p>
                </div>
            ) : (
                <p className="mt-3 text-xs text-slate-500">
                    Rentang tanggal diterapkan
                    secara otomatis.
                </p>
            )}

        </div>
    );
}

/*
|--------------------------------------------------------------------------
| History Period Filter
|--------------------------------------------------------------------------
*/

export default function HistoryPeriodFilter({
    value,
    onChange,
}: Props) {

    function selectPeriod(
        period: HistoryPeriod,
    ) {
        if (period === value.period) {
            return;
        }

        if (period === 'custom') {
            const today = todayInJakarta();

            onChange({
                period: 'custom',

                date_from: today,

                date_to: today,
            });

            return;
        }

        onChange({
            period,

            date_from: null,

            date_to: null,
        });
    }

    return (
        <div className="min-w-0 space-y-2">

            {/* Field Label */}

            <div className="flex items-center gap-2">

                <CalendarDays
                    size={17}
                    className="text-[#96723A]"
                />

                <span className="text-xs font-semibold text-slate-600">
                    Periode Tanggal
                </span>

            </div>

            {/* Quick Period Buttons */}

            <div
                role="group"
                aria-label="Periode tanggal"
                className="flex flex-wrap gap-2"
            >
                {PERIOD_OPTIONS.map(option => {
                    const selected =
                        value.period === option.value;

                    return (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() =>
                                selectPeriod(
                                    option.value,
                                )
                            }
                            className={`
                                inline-flex
                                min-h-10
                                items-center
                                justify-center
                                gap-1.5
                                rounded-lg
                                border
                                px-3
                                py-2
                                text-xs
                                font-semibold
                                transition-colors
                                focus-visible:ring-2
                                focus-visible:ring-[#B38C4D]/30
                                ${selected
                                    ? 'border-[#14263D] bg-[#14263D] text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#B38C4D] hover:bg-[#F3EBDD]'
                                }
                            `}
                        >
                            {option.value === 'custom' && (
                                <CalendarRange size={15} />
                            )}

                            {option.label}
                        </button>
                    );
                })}
            </div>

            {/* Custom Date Fields */}

            {value.period === 'custom' && (
                <CustomDateRange
                    value={value}
                    onChange={onChange}
                />
            )}

        </div>
    );
}