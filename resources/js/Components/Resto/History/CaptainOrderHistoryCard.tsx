import {
    ReceiptText,
    MapPin,
    UserRound,
    Clock3,
    ChefHat,
    Coffee,
    CircleCheck,
    CircleX,
    Package,
    Eye,
    ArrowRight,
} from 'lucide-react';

import type {
    CaptainOrderHistoryItem,
} from '@/types/resto-history';

interface Props {
    order: CaptainOrderHistoryItem;

    onViewDetail: () => void;
}

/*
|--------------------------------------------------------------------------
| Formatting Helpers
|--------------------------------------------------------------------------
*/

function formatDateTime(
    value: string,
): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Waktu tidak tersedia';
    }

    return new Intl.DateTimeFormat(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',

            day: '2-digit',
            month: 'short',
            year: 'numeric',

            hour: '2-digit',
            minute: '2-digit',

            hour12: false,
        },
    ).format(date) + ' WIB';
}

function formatNumber(value: number): string {
    return new Intl.NumberFormat(
        'id-ID',
    ).format(value);
}

/*
|--------------------------------------------------------------------------
| Captain Order History Card
|--------------------------------------------------------------------------
*/

export default function CaptainOrderHistoryCard({
    order,
    onViewDetail,
}: Props) {
    const cancelled =
        order.status === 'cancelled';

    const StatusIcon =
        cancelled ? CircleX : CircleCheck;

    return (
        <article
            className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5"
        >
            {/* Order Identity */}

            <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#96723A]">
                    <ReceiptText size={24} />
                </div>

                <div className="min-w-0 flex-1">
                    <h3 className="break-words text-base font-bold text-[#14263D]">
                        {order.co_number}
                    </h3>

                    <p className="mt-1 break-words text-sm font-medium text-slate-700">
                        {order.guest_name
                            || 'Tamu tanpa nama'}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        {order.session_number}
                    </p>
                </div>
            </div>

            {/* Status */}

            <div>
                <span
                    className={`
                        inline-flex items-center gap-1.5
                        rounded-full border px-2.5 py-1.5
                        text-xs font-semibold
                        ${cancelled
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }
                    `}
                >
                    <StatusIcon size={13} />

                    {cancelled
                        ? 'Dibatalkan'
                        : 'Diterbitkan'}
                </span>
            </div>

            {/* Historical Location */}

            <div className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-700">
                <MapPin
                    size={18}
                    className="shrink-0 text-[#96723A]"
                />

                <span className="break-words">
                    {order.location_code}
                    {' — '}
                    {order.location_name}
                </span>
            </div>

            {/* Quantity Summary */}

            <div className="grid grid-cols-3 gap-2">

                {/* Total Quantity */}

                <div className="min-w-0 rounded-xl bg-[#14263D] p-3 text-white">
                    <div className="flex flex-wrap items-center gap-1 text-xs text-slate-300">
                        <Package size={14} />

                        Total Qty
                    </div>

                    <strong className="mt-2 block break-words text-xl font-bold">
                        {formatNumber(
                            order.total_quantity,
                        )}
                    </strong>
                </div>

                {/* Kitchen Quantity */}

                <div className="min-w-0 rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                        <ChefHat
                            size={14}
                            className="text-[#96723A]"
                        />

                        Kitchen
                    </div>

                    <strong className="mt-2 block break-words text-xl font-bold text-[#14263D]">
                        {formatNumber(
                            order.kitchen_quantity,
                        )}
                    </strong>
                </div>

                {/* Resto Quantity */}

                <div className="min-w-0 rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                        <Coffee
                            size={14}
                            className="text-[#96723A]"
                        />

                        Resto
                    </div>

                    <strong className="mt-2 block break-words text-xl font-bold text-[#14263D]">
                        {formatNumber(
                            order.resto_quantity,
                        )}
                    </strong>
                </div>
            </div>

            <p className="text-xs text-slate-500">
                {formatNumber(order.items_count)}
                {' baris menu tercatat'}
            </p>

            {/* Writer & Order Time */}

            <div className="mt-auto space-y-3 border-t border-slate-100 pt-4">

                <div className="flex items-start gap-2">
                    <UserRound
                        size={17}
                        className="mt-0.5 shrink-0 text-slate-400"
                    />

                    <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                            Penulis CO
                        </p>

                        <p className="mt-0.5 break-words text-sm font-semibold text-slate-700">
                            {order.writer_name}
                        </p>
                    </div>
                </div>

                <div className="flex items-start gap-2">
                    <Clock3
                        size={17}
                        className="mt-0.5 shrink-0 text-slate-400"
                    />

                    <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                            Diterbitkan pada
                        </p>

                        <p className="mt-0.5 text-sm font-medium text-slate-700">
                            {formatDateTime(
                                order.ordered_at,
                            )}
                        </p>
                    </div>
                </div>
            </div>

            {/* View Captain Order Detail */}

            <div className="mt-auto border-t border-slate-100 pt-3">

                <button
                    type="button"
                    aria-label={`Lihat detail ${order.co_number}`}
                    onClick={onViewDetail}
                    className="
            history-detail-trigger
            flex
            min-h-10
            w-full
            items-center
            justify-center
            gap-2
            rounded-xl
            border
            border-[#B38C4D]/30
            bg-[#F3EBDD]/40
            px-3
            py-2.5
            text-sm
            font-semibold
            text-[#96723A]
            outline-none
            transition-colors
            hover:border-[#B38C4D]
            hover:bg-[#F3EBDD]
            focus-visible:ring-2
            focus-visible:ring-[#B38C4D]/30
        "
                >
                    <Eye
                        size={17}
                        className="shrink-0"
                    />

                    <span>
                        Lihat Detail
                    </span>

                    <ArrowRight
                        size={16}
                        className="shrink-0"
                    />
                </button>

            </div>
        </article>
    );
}