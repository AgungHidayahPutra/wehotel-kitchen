import {
    Head,
} from '@inertiajs/react';

import {
    useState,
} from 'react';

import {
    AlertCircle,
    ClipboardList,
    FileSpreadsheet,
    Filter,
    ReceiptText,
    RefreshCw,
    RotateCcw,
    Search,
    Table2,
    Utensils,
} from 'lucide-react';

import KitchenLayout
    from '@/Layouts/KitchenLayout';

import KitchenReportTable
    from '@/Components/Kitchen/Reports/KitchenReportTable';

import {
    downloadKitchenReportExcel,
} from '@/Services/kitchenReportApi';

import {
    useKitchenReport,
} from '@/Hooks/useKitchenReport';

import type {
    KitchenReportFilterOption,
    KitchenReportPeriodMode,
} from '@/types/kitchen-reports';

import '../../../css/kitchen-reports.css';

interface Props {
    initialDate: string;

    initialDateSource:
    | 'operational'
    | 'calendar';
}

const periodModes: {
    value: KitchenReportPeriodMode;
    label: string;
}[] = [

        {
            value: 'monthly',
            label: 'Bulanan',
        },

        {
            value: 'daily',
            label: 'Harian',
        },

        {
            value: 'range',
            label: 'Rentang Tanggal',
        },
    ];

const numberFormatter =
    new Intl.NumberFormat('id-ID');

/*
|--------------------------------------------------------------------------
| Report Filter Select
|--------------------------------------------------------------------------
*/

function FilterSelect({
    label,
    placeholder,
    value,
    options,
    loading,
    onChange,
}: {
    label: string;
    placeholder: string;
    value: string;
    options: KitchenReportFilterOption[];
    loading: boolean;
    onChange: (value: string) => void;
}) {

    const selectedExists =
        options.some(
            (option) =>
                String(option.id) === value,
        );

    return (
        <label className="krep-field">

            <span>{label}</span>

            <select
                value={value}
                disabled={loading}

                onChange={(event) =>
                    onChange(event.target.value)
                }
            >

                <option value="">

                    {loading
                        ? 'Memuat pilihan...'
                        : placeholder}

                </option>

                {value !== '' &&
                    !selectedExists && (

                        <option value={value}>

                            Pilihan #{value}

                        </option>

                    )}

                {options.map((option) => (

                    <option
                        key={option.id}
                        value={String(option.id)}
                    >

                        {option.code &&
                            option.name &&
                            option.code !== option.name

                            ? `${option.code} — ${option.name}`

                            : option.name
                            ?? option.code
                            ?? `#${option.id}`}

                    </option>

                ))}

            </select>

        </label>
    );
}

/*
|--------------------------------------------------------------------------
| Kitchen Report Page
|--------------------------------------------------------------------------
*/

export default function Reports({
    initialDate,
    initialDateSource,
}: Props) {

    const {
        draft,
        applied,
        options,
        report,
        loading,
        optionsLoading,
        error,
        optionsError,
        validationError,
        hasUnappliedChanges,
        updateDraft,
        apply,
        reset,
        refresh,
    } = useKitchenReport(initialDate);

    const [exporting, setExporting] =
        useState(false);

    const [exportError, setExportError] =
        useState<string | null>(null);

    const canExport =
        report !== null &&
        !loading &&
        !error &&
        !hasUnappliedChanges &&
        !exporting;

    async function handleExport() {

        if (!canExport) {
            return;
        }

        setExporting(true);

        setExportError(null);

        try {

            await downloadKitchenReportExcel(
                applied,
            );

        } catch (exception) {

            setExportError(
                exception instanceof Error
                    ? exception.message
                    : 'Export Excel gagal.',
            );

        } finally {

            setExporting(false);
        }
    }

    const metrics = report ? [

        {
            label: 'Total Captain Order',
            value: report.summary.order_count,
            description: 'CO dengan pengeluaran',
            icon: ReceiptText,
            tone: 'navy',
        },

        {
            label: 'Transaksi Pengeluaran',
            value: report.summary.release_count,
            description: 'Catatan pengeluaran',
            icon: ClipboardList,
            tone: 'gold',
        },

        {
            label: 'Baris Laporan',
            value: report.summary.row_count,
            description: 'Data setelah pengelompokan',
            icon: Table2,
            tone: 'navy',
        },

        {
            label: 'Total Makanan Keluar',
            value: report.summary.total_quantity,
            description: 'Porsi makanan',
            icon: Utensils,
            tone: 'green',
        },

    ] : [];

    return (
        <KitchenLayout
            title="Laporan Kitchen"
            subtitle="Rekap pengeluaran makanan berdasarkan periode operasional."
        >

            <Head title="Laporan Kitchen" />

            <div className="krep-workspace">

                {initialDateSource === 'calendar' && (

                    <div className="krep-warning">

                        <AlertCircle size={19} />

                        <span>
                            Konfigurasi shift belum tersedia.
                            Periode awal menggunakan tanggal
                            kalender WIB.
                        </span>

                    </div>

                )}

                <section className="krep-panel">

                    <div className="krep-filter-heading">

                        <div className="krep-heading-copy">

                            <div className="krep-heading-icon">

                                <Filter size={25} />

                            </div>

                            <div>

                                <h2>
                                    Filter Laporan
                                </h2>

                                <p>
                                    Pilih periode dan informasi
                                    pengeluaran makanan.
                                </p>

                            </div>

                        </div>

                        <div className="krep-heading-actions">

                            <button
                                type="button"
                                className="krep-button secondary"
                                onClick={refresh}
                                disabled={loading}
                            >

                                <RefreshCw
                                    size={17}

                                    className={
                                        loading
                                            ? 'krep-spinning'
                                            : undefined
                                    }
                                />

                                Refresh

                            </button>

                            <button
                                type="button"
                                className="krep-button excel"
                                onClick={handleExport}
                                disabled={!canExport}

                                aria-busy={exporting}

                                title={
                                    hasUnappliedChanges
                                        ? 'Terapkan filter terlebih dahulu'
                                        : 'Unduh laporan dalam format Excel'
                                }
                            >

                                {exporting ? (

                                    <RefreshCw
                                        size={17}
                                        className="krep-spinning"
                                    />

                                ) : (

                                    <FileSpreadsheet size={19} />

                                )}

                                {exporting
                                    ? 'Menyiapkan Excel...'
                                    : 'Export Excel'}

                            </button>

                        </div>

                    </div>

                    <form
                        className="krep-filter-form"

                        onSubmit={(event) => {

                            event.preventDefault();

                            apply();
                        }}
                    >

                        <div
                            className="krep-period-modes"
                            role="group"
                            aria-label="Periode laporan"
                        >

                            {periodModes.map((mode) => (

                                <button
                                    key={mode.value}
                                    type="button"

                                    aria-pressed={
                                        draft.mode === mode.value
                                    }

                                    className={
                                        `krep-period-button ${draft.mode === mode.value
                                            ? 'active'
                                            : ''
                                        }`
                                    }

                                    onClick={() =>
                                        updateDraft({
                                            mode: mode.value,
                                        })
                                    }
                                >

                                    {mode.label}

                                </button>

                            ))}

                        </div>

                        <div className="krep-filter-grid">

                            {draft.mode === 'monthly' && (

                                <label className="krep-field">

                                    <span>
                                        Bulan laporan
                                    </span>

                                    <input
                                        type="month"
                                        required
                                        value={draft.month}

                                        onChange={(event) =>
                                            updateDraft({
                                                month: event.target.value,
                                            })
                                        }
                                    />

                                </label>

                            )}

                            {draft.mode === 'daily' && (

                                <label className="krep-field">

                                    <span>
                                        Tanggal operasional
                                    </span>

                                    <input
                                        type="date"
                                        required
                                        value={draft.daily_date}

                                        onChange={(event) =>
                                            updateDraft({
                                                daily_date:
                                                    event.target.value,
                                            })
                                        }
                                    />

                                </label>

                            )}

                            {draft.mode === 'range' && (

                                <>

                                    <label className="krep-field">

                                        <span>
                                            Dari tanggal operasional
                                        </span>

                                        <input
                                            type="date"
                                            required

                                            value={
                                                draft.date_from
                                            }

                                            onChange={(event) =>
                                                updateDraft({
                                                    date_from:
                                                        event.target.value,
                                                })
                                            }
                                        />

                                    </label>

                                    <label className="krep-field">

                                        <span>
                                            Sampai tanggal operasional
                                        </span>

                                        <input
                                            type="date"
                                            required

                                            min={
                                                draft.date_from
                                                || undefined
                                            }

                                            value={
                                                draft.date_to
                                            }

                                            onChange={(event) =>
                                                updateDraft({
                                                    date_to:
                                                        event.target.value,
                                                })
                                            }
                                        />

                                    </label>

                                </>

                            )}

                            <FilterSelect

                                label="Shift pelaporan"

                                placeholder="Semua shift"

                                value={draft.shift_id}

                                options={options.shifts ?? []}

                                loading={optionsLoading}

                                onChange={(value) =>
                                    updateDraft({
                                        shift_id: value,
                                    })
                                }
                            />

                            <FilterSelect

                                label="Menu makanan"

                                placeholder="Semua menu"

                                value={draft.menu_item_id}

                                options={options.menus ?? []}

                                loading={optionsLoading}

                                onChange={(value) =>
                                    updateDraft({
                                        menu_item_id: value,
                                    })
                                }
                            />

                            <FilterSelect

                                label="Petugas pencatat"

                                placeholder="Semua petugas"

                                value={
                                    draft.recorded_by_employee_id
                                }

                                options={options.recorders ?? []}

                                loading={optionsLoading}

                                onChange={(value) =>
                                    updateDraft({
                                        recorded_by_employee_id: value,
                                    })
                                }
                            />

                            <label className="krep-field">

                                <span>
                                    Pencarian
                                </span>

                                <div className="krep-search">

                                    <Search size={18} />

                                    <input
                                        type="search"
                                        maxLength={150}

                                        placeholder="Nomor CO atau nama menu"

                                        value={draft.q}

                                        onChange={(event) =>
                                            updateDraft({
                                                q: event.target.value,
                                            })
                                        }
                                    />

                                </div>

                            </label>

                        </div>

                        {optionsError && (

                            <div
                                className="krep-warning"
                                role="alert"
                            >

                                <AlertCircle size={18} />

                                <span>
                                    {optionsError}
                                </span>

                            </div>

                        )}

                        {validationError && (

                            <div
                                className="krep-warning"
                                role="alert"
                            >

                                <AlertCircle size={18} />

                                <span>
                                    {validationError}
                                </span>

                            </div>

                        )}

                        <div className="krep-filter-footer">

                            <span className="krep-filter-note">

                                {hasUnappliedChanges

                                    ? 'Filter belum diterapkan.'

                                    : 'Periode berdasarkan tanggal operasional.'}

                            </span>

                            <div className="krep-filter-actions">

                                <button
                                    type="button"
                                    className="krep-button secondary"
                                    onClick={reset}
                                >

                                    <RotateCcw size={17} />

                                    Reset

                                </button>

                                <button
                                    type="submit"
                                    className="krep-button primary"
                                    disabled={loading}
                                >

                                    <Search size={17} />

                                    Terapkan Filter

                                </button>

                            </div>

                        </div>

                    </form>

                </section>

                {exportError && (

                    <div
                        className="krep-error"
                        role="alert"
                    >

                        <AlertCircle size={23} />

                        <div>

                            <strong>
                                Export Excel gagal
                            </strong>

                            <p>{exportError}</p>

                        </div>

                    </div>

                )}

                {error && (

                    <div
                        className="krep-error"
                        role="alert"
                    >

                        <AlertCircle size={23} />

                        <div>

                            <strong>
                                Laporan tidak dapat diperbarui
                            </strong>

                            <p>{error}</p>

                            {report && (

                                <p>
                                    Menampilkan hasil terakhir
                                    yang berhasil dimuat.
                                </p>

                            )}

                        </div>

                    </div>

                )}

                {!report && loading && (

                    <div className="krep-loading">

                        <RefreshCw
                            size={29}
                            className="krep-spinning"
                        />

                        Memuat laporan Kitchen...

                    </div>

                )}

                {report && (

                    <>

                        <div className="krep-metrics">

                            {metrics.map((metric) => {

                                const Icon = metric.icon;

                                return (

                                    <article
                                        className="krep-metric"
                                        key={metric.label}
                                    >

                                        <div
                                            className={
                                                `krep-metric-icon ${metric.tone}`
                                            }
                                        >

                                            <Icon size={25} />

                                        </div>

                                        <div>

                                            <span>
                                                {metric.label}
                                            </span>

                                            <strong>
                                                {
                                                    numberFormatter.format(
                                                        metric.value,
                                                    )
                                                }
                                            </strong>

                                            <small>
                                                {metric.description}
                                            </small>

                                        </div>

                                    </article>

                                );
                            })}

                        </div>

                        <KitchenReportTable
                            report={report}
                        />

                    </>

                )}

            </div>

        </KitchenLayout>
    );
}