import {
    useId,
    useState,
} from 'react';

import {
    ChartNoAxesCombined,
    ChevronDown,
    LoaderCircle,
} from 'lucide-react';

import type {
    LucideIcon,
} from 'lucide-react';

/*
|--------------------------------------------------------------------------
| Component Types
|--------------------------------------------------------------------------
*/

interface SummaryItem {
    label: string;

    value: number | null;

    icon: LucideIcon;
}

interface Props {
    items: SummaryItem[];

    loading: boolean;

    error?: string;
}

/*
|--------------------------------------------------------------------------
| History Compact Summary
|--------------------------------------------------------------------------
*/

export default function HistorySummary({
    items,
    loading,
    error = '',
}: Props) {
    const [expanded, setExpanded] =
        useState(true);

    const panelId = useId();

    const description = loading
        ? 'Memuat ringkasan...'
        : error
            ? 'Ringkasan belum tersedia'
            : 'Statistik seluruh hasil filter';

    return (
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5">

            {/* Summary Header */}

            <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() =>
                    setExpanded(previous => !previous)
                }
                className="history-summary-trigger flex w-full min-w-0 items-center gap-3 rounded-lg text-left outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[#B38C4D]/30"
            >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EBDD] text-[#96723A]">

                    {loading ? (
                        <LoaderCircle
                            size={20}
                            className="animate-spin"
                        />
                    ) : (
                        <ChartNoAxesCombined
                            size={21}
                        />
                    )}

                </div>

                <div className="min-w-0 flex-1">

                    <h2 className="text-sm font-bold text-[#14263D]">
                        Ringkasan Hasil Filter
                    </h2>

                    <p
                        aria-live="polite"
                        className="mt-0.5 text-xs text-slate-500"
                    >
                        {description}
                    </p>

                </div>

                <ChevronDown
                    size={19}
                    className={`
                        shrink-0
                        text-slate-400
                        transition-transform
                        duration-200
                        motion-reduce:transition-none
                        ${expanded
                            ? 'rotate-180'
                            : ''
                        }
                    `}
                />

            </button>

            {/* Collapsible Summary Body */}

            <div
                id={panelId}
                aria-hidden={!expanded}
                className={`
                    grid
                    transition-[grid-template-rows]
                    duration-200
                    ease-in-out
                    motion-reduce:transition-none
                    ${expanded
                        ? 'grid-rows-[1fr]'
                        : 'grid-rows-[0fr]'
                    }
                `}
            >
                <div className="min-h-0 overflow-hidden">

                    <div className="mt-3 border-t border-slate-100 pt-3">

                        <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4 md:divide-x md:divide-slate-100">

                            {items.map(item => {
                                const Icon = item.icon;

                                const unavailable =
                                    loading
                                    || Boolean(error)
                                    || item.value === null;

                                return (
                                    <div
                                        key={item.label}
                                        className="min-w-0 px-2 md:px-4"
                                    >
                                        <div className="flex flex-wrap items-center gap-1.5">

                                            <Icon
                                                size={15}
                                                className="shrink-0 text-[#96723A]"
                                            />

                                            <span className="text-xs font-medium text-slate-500">
                                                {item.label}
                                            </span>

                                        </div>

                                        <div
                                            className="mt-1.5 break-words text-xl font-bold tabular-nums text-[#14263D] sm:text-2xl"
                                            aria-label={item.label}
                                        >
                                            {unavailable
                                                ? '—'
                                                : item.value?.toLocaleString(
                                                    'id-ID',
                                                )}
                                        </div>

                                    </div>
                                );
                            })}

                        </div>

                    </div>

                </div>

            </div>

        </section>
    );
}