import type {
    FormEvent,
} from 'react';

import {
    Search,
    CalendarDays,
    Filter,
    RotateCcw,
    RefreshCw,
    AlertCircle,
} from 'lucide-react';

import type {
    KitchenFoodReleaseFilters,
    KitchenFoodReleaseOptions,
    KitchenFoodReleaseOption,
} from '@/types/kitchen-food-releases';

import type {
    KitchenReleaseFilterField,
} from '@/Hooks/useKitchenFoodReleases';

interface Props {
    filters: KitchenFoodReleaseFilters;

    options: KitchenFoodReleaseOptions;

    loading: boolean;

    optionsLoading: boolean;

    optionsError: string;

    filterError: string;

    hasUnappliedFilters: boolean;

    onChange: (
        field: KitchenReleaseFilterField,
        value: string,
    ) => void;

    onApply: () => void;

    onReset: () => void;

    onRefresh: () => void;
}

function optionLabel(
    option: KitchenFoodReleaseOption,
): string {

    const name =
        option.name ?? `ID ${option.id}`;

    return option.code
        ? `${option.code} — ${name}`
        : name;
}

export default function FoodReleaseFilterPanel({
    filters,
    options,
    loading,
    optionsLoading,
    optionsError,
    filterError,
    hasUnappliedFilters,
    onChange,
    onApply,
    onReset,
    onRefresh,
}: Props) {

    function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ): void {

        event.preventDefault();

        onApply();
    }

    const dropdownDisabled =
        loading
        || optionsLoading
        || Boolean(optionsError)
        || Boolean(filterError);

    return (
        <section className="panel kfr-filter-panel">

            <div className="kfr-panel-heading">
                <div className="kfr-heading-icon">
                    <Filter size={24} />
                </div>

                <div>
                    <h2>Filter Pengeluaran</h2>

                    <p>
                        Pencarian berdasarkan tanggal
                        operasional dan informasi pengeluaran.
                    </p>
                </div>

                <button
                    type="button"
                    className="kfr-button kfr-refresh-button"
                    disabled={loading}
                    onClick={onRefresh}
                >
                    <RefreshCw
                        size={17}
                        className={
                            loading
                                ? 'kfr-spinner'
                                : undefined
                        }
                    />

                    Refresh
                </button>
            </div>

            <form onSubmit={handleSubmit}>

                <div className="kfr-filter-grid">

                    <label className="kfr-field">
                        <span>Dari tanggal operasional</span>

                        <input
                            type="date"
                            value={filters.date_from}
                            onChange={event =>
                                onChange(
                                    'date_from',
                                    event.target.value,
                                )
                            }
                        />
                    </label>

                    <label className="kfr-field">
                        <span>Sampai tanggal operasional</span>

                        <input
                            type="date"
                            value={filters.date_to}
                            onChange={event =>
                                onChange(
                                    'date_to',
                                    event.target.value,
                                )
                            }
                        />
                    </label>

                    <label className="kfr-field">
                        <span>Shift pelaporan</span>

                        <select
                            value={filters.shift_id}
                            disabled={dropdownDisabled}
                            onChange={event =>
                                onChange(
                                    'shift_id',
                                    event.target.value,
                                )
                            }
                        >
                            <option value="">
                                Semua shift
                            </option>

                            {options.shifts.map(option => (
                                <option
                                    key={option.id}
                                    value={option.id}
                                >
                                    {optionLabel(option)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="kfr-field">
                        <span>Menu makanan</span>

                        <select
                            value={filters.menu_item_id}
                            disabled={dropdownDisabled}
                            onChange={event =>
                                onChange(
                                    'menu_item_id',
                                    event.target.value,
                                )
                            }
                        >
                            <option value="">
                                Semua menu
                            </option>

                            {options.menus.map(option => (
                                <option
                                    key={option.id}
                                    value={option.id}
                                >
                                    {optionLabel(option)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="kfr-field">
                        <span>Petugas pencatat</span>

                        <select
                            value={
                                filters.recorded_by_employee_id
                            }
                            disabled={dropdownDisabled}
                            onChange={event =>
                                onChange(
                                    'recorded_by_employee_id',
                                    event.target.value,
                                )
                            }
                        >
                            <option value="">
                                Semua petugas
                            </option>

                            {options.recorders.map(option => (
                                <option
                                    key={option.id}
                                    value={option.id}
                                >
                                    {optionLabel(option)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="kfr-field">
                        <span>Pencarian</span>

                        <div className="kfr-search-input">
                            <Search size={18} />

                            <input
                                type="search"
                                value={filters.q}
                                maxLength={150}
                                placeholder="No CO atau nama menu"
                                onChange={event =>
                                    onChange(
                                        'q',
                                        event.target.value,
                                    )
                                }
                            />
                        </div>
                    </label>

                </div>

                <div className="kfr-filter-footer">

                    <div className="kfr-filter-hint">
                        <CalendarDays size={16} />

                        <span>
                            Kosongkan kedua tanggal
                            untuk melihat seluruh riwayat.
                        </span>
                    </div>

                    <div className="kfr-filter-actions">
                        <button
                            type="button"
                            className="kfr-button"
                            disabled={loading}
                            onClick={onReset}
                        >
                            <RotateCcw size={16} />

                            Reset
                        </button>

                        <button
                            type="submit"
                            className="kfr-button kfr-button-primary"
                            disabled={
                                loading
                                || Boolean(filterError)
                            }
                        >
                            <Search size={17} />

                            Terapkan Filter
                        </button>
                    </div>
                </div>

                {optionsLoading && (
                    <p
                        className="kfr-option-loading"
                        role="status"
                    >
                        Memuat pilihan filter…
                    </p>
                )}

                {hasUnappliedFilters && !filterError && (
                    <p className="kfr-option-loading">
                        Klik Terapkan Filter untuk
                        memperbarui hasil pencarian.
                    </p>
                )}

                {(filterError || optionsError) && (
                    <div
                        className="kfr-notice kfr-notice-warning"
                        role="alert"
                    >
                        <AlertCircle size={19} />

                        <span>
                            {filterError || optionsError}
                        </span>
                    </div>
                )}

            </form>

        </section>
    );
}