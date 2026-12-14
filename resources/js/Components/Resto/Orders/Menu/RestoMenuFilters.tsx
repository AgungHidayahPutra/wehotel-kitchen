import {
    Search,
    LayoutGrid,
    Utensils,
    CupSoda,
    Star,
    RotateCcw,
} from 'lucide-react';

import type {
    OrderMenuFilters,
    OrderMenuFilterOptions,
} from '@/types/order-menu';

interface Props {
    filters: OrderMenuFilters;

    options: OrderMenuFilterOptions;

    loading: boolean;

    onChange: (
        changes: Partial<OrderMenuFilters>
    ) => void;

    onReset: () => void;
}

const menuTypes = [
    {
        value: 'all',
        label: 'Semua Menu',
        icon: LayoutGrid,
    },
    {
        value: 'food',
        label: 'Makanan',
        icon: Utensils,
    },
    {
        value: 'beverage',
        label: 'Minuman',
        icon: CupSoda,
    },
] as const;

export default function RestoMenuFilters({
    filters,
    options,
    loading,
    onChange,
    onReset,
}: Props) {
    const availableGroups = options.groups.filter(
        group =>
            filters.category_id === null
            || group.category_id === filters.category_id,
    );

    const hasFilters =
        filters.q !== ''
        || filters.item_type !== 'all'
        || filters.category_id !== null
        || filters.group_id !== null
        || filters.favorites_only;

    return (
        <div className="resto-menu-filters">

            {/* Search Menu */}

            <div className="order-search">
                <Search size={20} />

                <input
                    type="search"
                    aria-label="Cari menu"
                    placeholder="Cari nama menu, kode, atau alias..."
                    maxLength={100}
                    value={filters.q}
                    onChange={event =>
                        onChange({
                            q: event.target.value,
                        })
                    }
                />

                {filters.q && (
                    <button
                        type="button"
                        className="order-text-button"
                        onClick={() =>
                            onChange({ q: '' })
                        }
                    >
                        Hapus
                    </button>
                )}
            </div>

            {/* Food / Beverage */}

            <div className="resto-menu-type-tabs">
                {menuTypes.map(type => {
                    const Icon = type.icon;

                    const active =
                        filters.item_type === type.value;

                    return (
                        <button
                            key={type.value}
                            type="button"
                            className={`resto-menu-type-tab ${active ? 'active' : ''
                                }`}
                            aria-pressed={active}
                            onClick={() =>
                                onChange({
                                    item_type: type.value,

                                    category_id: null,

                                    group_id: null,
                                })
                            }
                        >
                            <Icon size={19} />

                            {type.label}
                        </button>
                    );
                })}
            </div>

            {/* Category and Group */}

            <div className="resto-menu-secondary-filters">
                <div className="resto-menu-select">
                    <label htmlFor="order-menu-category">
                        Kategori menu
                    </label>

                    <select
                        id="order-menu-category"
                        value={filters.category_id ?? ''}
                        disabled={loading}
                        onChange={event =>
                            onChange({
                                category_id: event.target.value
                                    ? Number(event.target.value)
                                    : null,

                                group_id: null,
                            })
                        }
                    >
                        <option value="">
                            Semua kategori
                        </option>

                        {options.categories.map(category => (
                            <option
                                key={category.id}
                                value={category.id}
                            >
                                {category.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="resto-menu-select">
                    <label htmlFor="order-menu-group">
                        Kelompok menu
                    </label>

                    <select
                        id="order-menu-group"
                        value={filters.group_id ?? ''}
                        disabled={loading}
                        onChange={event =>
                            onChange({
                                group_id: event.target.value
                                    ? Number(event.target.value)
                                    : null,
                            })
                        }
                    >
                        <option value="">
                            Semua kelompok
                        </option>

                        {availableGroups.map(group => (
                            <option
                                key={group.id}
                                value={group.id}
                            >
                                {group.name}
                            </option>
                        ))}
                    </select>
                </div>

                <button
                    type="button"
                    className={`resto-menu-favorite-button ${filters.favorites_only
                            ? 'active'
                            : ''
                        }`}
                    aria-pressed={filters.favorites_only}
                    onClick={() =>
                        onChange({
                            favorites_only:
                                !filters.favorites_only,
                        })
                    }
                >
                    <Star
                        size={18}
                        fill={
                            filters.favorites_only
                                ? 'currentColor'
                                : 'none'
                        }
                    />

                    Favorit
                </button>

                {hasFilters && (
                    <button
                        type="button"
                        className="order-button secondary"
                        onClick={onReset}
                    >
                        <RotateCcw size={16} />

                        Reset Filter
                    </button>
                )}
            </div>
        </div>
    );
}