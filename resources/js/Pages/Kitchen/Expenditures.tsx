import {
    useState,
} from 'react';

import {
    Head,
} from '@inertiajs/react';

import {
    LoaderCircle,
    AlertCircle,
    RefreshCw,
} from 'lucide-react';

import KitchenLayout
    from '@/Layouts/KitchenLayout';

import FoodReleaseSummary
    from '@/Components/Kitchen/Expenditures/FoodReleaseSummary';

import FoodReleaseFilterPanel
    from '@/Components/Kitchen/Expenditures/FoodReleaseFilterPanel';

import FoodReleaseTable
    from '@/Components/Kitchen/Expenditures/FoodReleaseTable';

import FoodReleaseDetailDialog
    from '@/Components/Kitchen/Expenditures/FoodReleaseDetailDialog';

import {
    useKitchenFoodReleases,
} from '@/Hooks/useKitchenFoodReleases';

import type {
    KitchenFoodRelease,
} from '@/types/kitchen-food-releases';

import '../../../css/kitchen-food-releases.css';

export default function Expenditures() {

    const [selectedRelease, setSelectedRelease] =
        useState<KitchenFoodRelease | null>(null);

    const {

        initializing,

        contextWarning,

        draft,

        result,

        options,

        loading,

        optionsLoading,

        error,

        optionsError,

        filterError,

        dateRangeError,

        hasUnappliedFilters,

        updateFilter,

        applyFilters,

        resetFilters,

        changePage,

        refresh,

    } = useKitchenFoodReleases();

    return (
        <KitchenLayout
            title="Data Pengeluaran"
            subtitle="Pencatatan otomatis makanan yang telah keluar dari Kitchen."
        >
            <Head title="Data Pengeluaran Kitchen" />

            <div className="kfr-workspace">

                {contextWarning && (
                    <div
                        className="kfr-notice kfr-notice-warning"
                        role="alert"
                    >
                        <AlertCircle size={20} />

                        <span>{contextWarning}</span>
                    </div>
                )}

                {initializing ? (

                    <section
                        className="panel kfr-empty"
                        role="status"
                    >
                        <LoaderCircle
                            size={34}
                            className="kfr-spinner"
                        />

                        <strong>
                            Memuat tanggal operasional
                        </strong>
                    </section>

                ) : (

                    <>
                        <FoodReleaseFilterPanel
                            filters={draft}
                            options={options}
                            loading={loading}
                            optionsLoading={optionsLoading}
                            optionsError={optionsError}
                            filterError={
                                dateRangeError || filterError
                            }
                            hasUnappliedFilters={
                                hasUnappliedFilters
                            }
                            onChange={updateFilter}
                            onApply={applyFilters}
                            onReset={resetFilters}
                            onRefresh={refresh}
                        />

                        {loading && (
                            <section
                                className="panel kfr-empty"
                                role="status"
                            >
                                <LoaderCircle
                                    size={34}
                                    className="kfr-spinner"
                                />

                                <strong>
                                    Memuat data pengeluaran
                                </strong>
                            </section>
                        )}

                        {error && !loading && (
                            <section
                                className="panel kfr-error"
                                role="alert"
                            >
                                <AlertCircle size={30} />

                                <strong>
                                    Data pengeluaran gagal dimuat
                                </strong>

                                <p>{error}</p>

                                <button
                                    type="button"
                                    className="kfr-button"
                                    onClick={refresh}
                                >
                                    <RefreshCw size={17} />

                                    Coba Lagi
                                </button>
                            </section>
                        )}

                        {result && !loading && !error && (
                            <>
                                <FoodReleaseSummary
                                    summary={result.summary}
                                />

                                <FoodReleaseTable
                                    result={result}
                                    onPageChange={changePage}
                                    onOpenDetail={setSelectedRelease}
                                />
                            </>
                        )}

                    </>

                )}

            </div>

            {selectedRelease && (

                <FoodReleaseDetailDialog
                    key={selectedRelease.id}
                    release={selectedRelease}
                    onClose={() =>
                        setSelectedRelease(null)
                    }
                />

            )}

        </KitchenLayout>
    );
}