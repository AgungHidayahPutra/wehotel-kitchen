import {
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';

import {
    MapPin,
    Search,
    ChevronDown,
    Check,
} from 'lucide-react';

import type {
    OrderLocationOption,
} from '@/types/orders';

interface Props {
    locations: OrderLocationOption[];

    value: number | null;

    onChange: (value: number | null) => void;

    label?: string;
}

/*
|--------------------------------------------------------------------------
| Searchable History Location Filter
|--------------------------------------------------------------------------
*/

export default function HistoryLocationFilter({
    locations,
    value,
    onChange,
    label = 'Lokasi Sesi',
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
    | Selected Location
    |--------------------------------------------------------------------------
    */

    const selectedLocation =
        locations.find(
            location => location.id === value,
        );

    const selectedLabel =
        value === null
            ? 'Semua Lokasi'
            : selectedLocation
                ? `${selectedLocation.code} — ${selectedLocation.name}`
                : 'Lokasi terpilih';

    /*
    |--------------------------------------------------------------------------
    | Search Locations
    |--------------------------------------------------------------------------
    */

    const normalizedKeyword =
        keyword.trim().toLowerCase();

    const filteredLocations =
        locations.filter(location => {
            const searchable =
                `${location.code} ${location.name}`
                    .toLowerCase();

            return searchable.includes(
                normalizedKeyword,
            );
        });

    const showAllOption =
        'semua lokasi'.includes(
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
    | Select Location
    |--------------------------------------------------------------------------
    */

    function selectLocation(
        locationId: number | null,
    ) {
        onChange(locationId);

        setOpen(false);

        setKeyword('');

        triggerRef.current?.focus();
    }

    function toggleDropdown() {
        if (!open) {
            setKeyword('');
        }

        setOpen(!open);
    }

    /*
    |--------------------------------------------------------------------------
    | Option Styling
    |--------------------------------------------------------------------------
    */

    function optionClassName(
        selected: boolean,
    ) {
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
            ${selected
                ? 'bg-[#F3EBDD] font-semibold text-[#96723A]'
                : 'text-slate-700 hover:bg-slate-100'
            }
        `;
    }

    return (
        <div
            ref={containerRef}
            className="
                relative
                min-w-0
                space-y-1.5
            "
        >
            {/* Field Label */}

            <span
                className="
                    block
                    text-xs
                    font-semibold
                    text-slate-600
                "
            >
                {label}
            </span>

            {/* Dropdown Trigger */}

            <button
                ref={triggerRef}
                type="button"
                aria-label={`${label}: ${selectedLabel}`}
                aria-expanded={open}
                aria-controls={panelId}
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
                <MapPin
                    size={17}
                    className="
                        shrink-0
                        text-[#96723A]
                    "
                />

                <span
                    className="
                        min-w-0
                        flex-1
                        truncate
                    "
                >
                    {selectedLabel}
                </span>

                <ChevronDown
                    size={17}
                    className={`
                        shrink-0
                        text-slate-400
                        transition-transform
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
                    {/* Location Search */}

                    <div
                        className="
                            border-b
                            border-slate-100
                            p-3
                        "
                    >
                        <div
                            className="
                                relative
                            "
                        >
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
                                maxLength={100}
                                aria-label="Cari lokasi"
                                placeholder="Cari lokasi..."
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

                    {/* Scrollable Options */}

                    <div
                        className="
                            max-h-56
                            overflow-y-auto
                            overscroll-contain
                            p-2
                        "
                    >
                        {showAllOption && (
                            <button
                                type="button"
                                aria-pressed={
                                    value === null
                                }
                                onClick={() =>
                                    selectLocation(null)
                                }
                                className={
                                    optionClassName(
                                        value === null,
                                    )
                                }
                            >
                                <span>
                                    Semua Lokasi
                                </span>

                                {value === null && (
                                    <Check
                                        size={17}
                                        className="shrink-0"
                                    />
                                )}
                            </button>
                        )}

                        {filteredLocations.map(
                            location => {

                                const selected =
                                    value === location.id;

                                return (
                                    <button
                                        key={location.id}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() =>
                                            selectLocation(
                                                location.id,
                                            )
                                        }
                                        className={
                                            optionClassName(
                                                selected,
                                            )
                                        }
                                    >
                                        <span className="min-w-0 break-words">
                                            <strong>
                                                {location.code}
                                            </strong>

                                            {' — '}

                                            {location.name}
                                        </span>

                                        {selected && (
                                            <Check
                                                size={17}
                                                className="shrink-0"
                                            />
                                        )}
                                    </button>
                                );
                            },
                        )}

                        {!showAllOption
                            && filteredLocations.length === 0
                            && (
                                <div
                                    className="
                                        px-3
                                        py-6
                                        text-center
                                    "
                                >
                                    <Search
                                        size={24}
                                        className="
                                            mx-auto
                                            mb-2
                                            text-slate-300
                                        "
                                    />

                                    <p
                                        className="
                                            text-sm
                                            font-medium
                                            text-slate-600
                                        "
                                    >
                                        Lokasi tidak ditemukan
                                    </p>
                                </div>
                            )}
                    </div>

                    {/* Dropdown Footer */}

                    <div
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
                        {filteredLocations.length}
                        {' lokasi tersedia'}
                    </div>
                </div>
            )}
        </div>
    );
}