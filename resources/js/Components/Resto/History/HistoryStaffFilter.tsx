import {
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';

import {
    UserRound,
    Search,
    ChevronDown,
    Check,
} from 'lucide-react';

import type {
    HistoryStaffOption,
} from '@/types/resto-history';

interface Props {
    staff: HistoryStaffOption[];

    value: number | null;

    onChange: (
        value: number | null,
    ) => void;

    label?: string;
}

/*
|--------------------------------------------------------------------------
| Searchable History Staff Filter
|--------------------------------------------------------------------------
*/

export default function HistoryStaffFilter({
    staff,
    value,
    onChange,
    label = 'Petugas',
}: Props) {

    const [open, setOpen] =
        useState(false);

    const [keyword, setKeyword] =
        useState('');

    const containerRef =
        useRef<HTMLDivElement>(null);

    const searchRef =
        useRef<HTMLInputElement>(null);

    const triggerRef =
        useRef<HTMLButtonElement>(null);

    const panelId = useId();

    /*
    |--------------------------------------------------------------------------
    | Selected Staff
    |--------------------------------------------------------------------------
    */

    const selectedStaff =
        staff.find(
            person => person.id === value,
        );

    const selectedLabel =
        value === null
            ? 'Semua Petugas'
            : selectedStaff
                ? `${selectedStaff.name} (${selectedStaff.username})${!selectedStaff.is_active ? ' — Nonaktif' : ''}`
                : 'Petugas terpilih';

    /*
    |--------------------------------------------------------------------------
    | Search Staff
    |--------------------------------------------------------------------------
    */

    const normalizedKeyword =
        keyword.trim().toLowerCase();

    const filteredStaff =
        staff.filter(person => {
            const searchable = [
                person.name,
                person.username,
                person.employee_code ?? '',
                person.is_active
                    ? 'aktif'
                    : 'nonaktif',
            ]
                .join(' ')
                .toLowerCase();

            return searchable.includes(
                normalizedKeyword,
            );
        });

    const showAllOption =
        'semua petugas'.includes(
            normalizedKeyword,
        );

    /*
    |--------------------------------------------------------------------------
    | Dropdown Behavior
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        if (!open) {
            return;
        }

        searchRef.current?.focus();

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
    | Select Staff
    |--------------------------------------------------------------------------
    */

    function selectStaff(
        userId: number | null,
    ) {
        if (userId !== value) {
            onChange(userId);
        }

        setOpen(false);

        setKeyword('');

        triggerRef.current?.focus();
    }

    function toggleDropdown() {
        if (!open) {
            setKeyword('');
        }

        setOpen(previous => !previous);
    }

    /*
    |--------------------------------------------------------------------------
    | Option Styling
    |--------------------------------------------------------------------------
    */

    function optionClassName(
        selected: boolean,
    ): string {
        return `
            flex
            min-h-11
            w-full
            items-center
            justify-between
            gap-3
            rounded-lg
            px-3
            py-2
            text-left
            text-sm
            transition-colors
            focus-visible:outline-2
            focus-visible:outline-[#B38C4D]
            ${selected
                ? 'bg-[#F3EBDD] font-semibold text-[#96723A]'
                : 'text-slate-700 hover:bg-slate-100'
            }
        `;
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
                aria-controls={
                    open ? panelId : undefined
                }
                onClick={toggleDropdown}
                className={`
                    flex
                    h-11
                    w-full
                    min-w-0
                    items-center
                    gap-2.5
                    rounded-xl
                    border
                    bg-white
                    px-3
                    text-left
                    text-sm
                    text-slate-700
                    outline-none
                    transition
                    focus-visible:ring-2
                    focus-visible:ring-[#B38C4D]/20
                    ${open
                        ? 'border-[#B38C4D] ring-2 ring-[#B38C4D]/10'
                        : 'border-slate-200 hover:border-[#B38C4D]'
                    }
                `}
            >
                <UserRound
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

            {/* Dropdown Panel */}

            {open && (
                <div
                    id={panelId}
                    role="group"
                    aria-label={`Pilihan ${label}`}
                    className="
                        absolute
                        left-0
                        right-0
                        top-full
                        z-40
                        mt-2
                        overflow-hidden
                        rounded-xl
                        border
                        border-slate-200
                        bg-white
                        shadow-xl
                    "
                >

                    {/* Staff Search */}

                    <div className="border-b border-slate-100 p-3">

                        <div className="relative">

                            <Search
                                size={16}
                                className="
                                    pointer-events-none
                                    absolute
                                    left-3
                                    top-1/2
                                    -translate-y-1/2
                                    text-slate-400
                                "
                            />

                            <input
                                ref={searchRef}
                                type="search"
                                value={keyword}
                                maxLength={150}
                                aria-label="Cari petugas"
                                placeholder="Cari petugas..."
                                onChange={event =>
                                    setKeyword(
                                        event.target.value,
                                    )
                                }
                                className="
                                    h-10
                                    w-full
                                    rounded-lg
                                    border
                                    border-slate-200
                                    bg-slate-50
                                    pl-9
                                    pr-3
                                    text-sm
                                    outline-none
                                    focus:border-[#B38C4D]
                                "
                            />

                        </div>

                    </div>

                    {/* Scrollable Staff Options */}

                    <div className="max-h-56 overflow-y-auto overscroll-contain p-2">

                        {/* All Staff */}

                        {showAllOption && (
                            <button
                                type="button"
                                aria-pressed={
                                    value === null
                                }
                                onClick={() =>
                                    selectStaff(null)
                                }
                                className={
                                    optionClassName(
                                        value === null,
                                    )
                                }
                            >
                                <span>
                                    Semua Petugas
                                </span>

                                {value === null && (
                                    <Check
                                        size={17}
                                        className="shrink-0"
                                    />
                                )}
                            </button>
                        )}

                        {/* Staff List */}

                        {filteredStaff.map(person => {

                            const selected =
                                value === person.id;

                            return (
                                <button
                                    key={person.id}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                        selectStaff(
                                            person.id,
                                        )
                                    }
                                    className={
                                        optionClassName(
                                            selected,
                                        )
                                    }
                                >
                                    <div className="min-w-0 flex-1">

                                        {/* Staff Name */}

                                        <div className="flex flex-wrap items-center gap-1.5">

                                            <strong className="break-words font-semibold">
                                                {person.name}
                                            </strong>

                                            {!person.is_active && (
                                                <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                                    Nonaktif
                                                </span>
                                            )}

                                        </div>

                                        {/* Staff Information */}

                                        <p className="mt-0.5 break-words text-xs font-normal text-slate-500">

                                            {person.username}

                                            {person.employee_code && (
                                                <>
                                                    {' · '}

                                                    {person.employee_code}
                                                </>
                                            )}

                                        </p>

                                    </div>

                                    {selected && (
                                        <Check
                                            size={17}
                                            className="shrink-0 text-[#96723A]"
                                        />
                                    )}

                                </button>
                            );
                        })}

                        {/* Empty Search Result */}

                        {!showAllOption
                            && filteredStaff.length === 0
                            && (
                                <div className="px-3 py-6 text-center">

                                    <Search
                                        size={24}
                                        className="mx-auto mb-2 text-slate-300"
                                    />

                                    <p className="text-sm font-medium text-slate-600">
                                        Petugas tidak ditemukan
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Coba nama, username,
                                        atau kode pegawai.
                                    </p>

                                </div>
                            )}

                    </div>

                    {/* Dropdown Footer */}

                    <div
                        aria-live="polite"
                        className="
                            border-t
                            border-slate-100
                            bg-slate-50
                            px-3
                            py-2.5
                            text-xs
                            text-slate-500
                        "
                    >
                        {normalizedKeyword
                            ? `${filteredStaff.length} dari ${staff.length} petugas ditemukan`
                            : `${staff.length} petugas tersedia`}
                    </div>

                </div>
            )}

        </div>
    );
}