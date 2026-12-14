import {
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';

import {
    ListFilter,
    ChevronDown,
    Check,
} from 'lucide-react';

import type {
    LucideIcon,
} from 'lucide-react';

/*
|--------------------------------------------------------------------------
| Component Types
|--------------------------------------------------------------------------
*/

interface StatusOption<T extends string> {
    value: T;
    label: string;
}

interface Props<T extends string> {
    label: string;

    value: T;

    options: readonly StatusOption<T>[];

    onChange: (value: T) => void;

    icon?: LucideIcon;
}

/*
|--------------------------------------------------------------------------
| History Status Filter
|--------------------------------------------------------------------------
*/

export default function HistoryStatusFilter<
    T extends string
>({
    label,
    value,
    options,
    onChange,
    icon: FieldIcon = ListFilter,
}: Props<T>) {

    const [open, setOpen] =
        useState(false);

    const containerRef =
        useRef<HTMLDivElement>(null);

    const triggerRef =
        useRef<HTMLButtonElement>(null);

    const panelId = useId();

    const selectedOption =
        options.find(
            option => option.value === value,
        );

    const selectedLabel =
        selectedOption?.label ?? 'Pilih Status';

    /*
    |--------------------------------------------------------------------------
    | Dropdown Behavior
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        if (!open) {
            return;
        }

        function handleOutsideClick(
            event: PointerEvent,
        ) {
            if (
                event.target instanceof Node
                && !containerRef.current?.contains(
                    event.target,
                )
            ) {
                setOpen(false);
            }
        }

        function handleEscape(
            event: KeyboardEvent,
        ) {
            if (event.key === 'Escape') {
                setOpen(false);

                triggerRef.current?.focus();
            }
        }

        document.addEventListener(
            'pointerdown',
            handleOutsideClick,
        );

        document.addEventListener(
            'keydown',
            handleEscape,
        );

        return () => {
            document.removeEventListener(
                'pointerdown',
                handleOutsideClick,
            );

            document.removeEventListener(
                'keydown',
                handleEscape,
            );
        };

    }, [open]);

    /*
    |--------------------------------------------------------------------------
    | Select Status
    |--------------------------------------------------------------------------
    */

    function selectStatus(
        status: T,
    ) {
        if (status !== value) {
            onChange(status);
        }

        setOpen(false);

        triggerRef.current?.focus();
    }

    return (
        <div
            ref={containerRef}
            onBlur={event => {
                if (
                    event.relatedTarget instanceof Node
                    && !event.currentTarget.contains(
                        event.relatedTarget,
                    )
                ) {
                    setOpen(false);
                }
            }}
            className="relative min-w-0 space-y-1.5"
        >
            {/* Field Label */}

            <span className="block text-xs font-semibold text-slate-600">
                {label}
            </span>

            {/* Dropdown Trigger */}

            <button
                ref={triggerRef}
                type="button"
                aria-label={`${label}: ${selectedLabel}`}
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                onClick={() =>
                    setOpen(previous => !previous)
                }
                className={`
                    flex h-11 w-full min-w-0
                    items-center gap-2.5
                    rounded-xl border bg-white
                    px-3 text-left text-sm
                    text-slate-700 outline-none
                    transition
                    focus-visible:ring-2
                    focus-visible:ring-[#B38C4D]/20
                    ${open
                        ? 'border-[#B38C4D] ring-2 ring-[#B38C4D]/10'
                        : 'border-slate-200 hover:border-[#B38C4D]'
                    }
                `}
            >
                <FieldIcon
                    size={17}
                    className="shrink-0 text-[#96723A]"
                />

                <span className="min-w-0 flex-1 truncate">
                    {selectedLabel}
                </span>

                <ChevronDown
                    size={17}
                    className={`
                        shrink-0
                        text-slate-400
                        transition-transform
                        duration-200
                        motion-reduce:transition-none
                        ${open
                            ? 'rotate-180'
                            : ''
                        }
                    `}
                />
            </button>

            {/* Dropdown Options */}

            {open && (
                <div
                    id={panelId}
                    role="group"
                    aria-label={label}
                    className="
                        absolute left-0 right-0
                        top-full z-40 mt-2
                        overflow-hidden rounded-xl
                        border border-slate-200
                        bg-white shadow-xl
                    "
                >
                    <div className="max-h-56 overflow-y-auto overscroll-contain p-2">

                        {options.map(option => {
                            const selected =
                                option.value === value;

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                        selectStatus(
                                            option.value,
                                        )
                                    }
                                    className={`
                                        flex min-h-11 w-full
                                        items-center
                                        justify-between
                                        gap-3 rounded-lg
                                        px-3 py-2
                                        text-left text-sm
                                        transition-colors
                                        focus-visible:outline-2
                                        focus-visible:outline-[#B38C4D]
                                        ${selected
                                            ? 'bg-[#F3EBDD] font-semibold text-[#96723A]'
                                            : 'text-slate-700 hover:bg-slate-100'
                                        }
                                    `}
                                >
                                    <span className="min-w-0 break-words">
                                        {option.label}
                                    </span>

                                    {selected && (
                                        <Check
                                            size={17}
                                            className="shrink-0"
                                        />
                                    )}
                                </button>
                            );
                        })}

                    </div>
                </div>
            )}
        </div>
    );
}