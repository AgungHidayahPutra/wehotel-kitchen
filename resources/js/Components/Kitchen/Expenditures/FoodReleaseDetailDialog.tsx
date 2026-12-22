import {
    useEffect,
    useId,
    useRef,
} from 'react';

import {
    X,
    Utensils,
    Users,
    Clock3,
    AlertCircle,
    UserRound,
} from 'lucide-react';

import type {
    KitchenFoodRelease,
} from '@/types/kitchen-food-releases';

import {
    formatOperationalDate,
    formatReleaseDateTime,
    rosterLabels,
} from './releasePresentation';

interface Props {
    release: KitchenFoodRelease;

    onClose: () => void;
}

export default function FoodReleaseDetailDialog({
    release,
    onClose,
}: Props) {

    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const titleId = useId();

    /*
    |--------------------------------------------------------------------------
    | Native Dialog
    |--------------------------------------------------------------------------
    */

    useEffect(() => {

        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

        return () => {

            if (dialog?.open) {
                dialog.close();
            }
        };

    }, []);

    const recorderStatus =
        release.recorder.is_scheduled === true
            ? 'Tercantum dalam roster'
            : release.recorder.is_scheduled === false
                ? 'Tidak tercantum dalam roster'
                : 'Belum dapat ditentukan';

    return (
        <dialog
            ref={dialogRef}
            className="kfr-detail-dialog"
            aria-labelledby={titleId}
            onCancel={event => {

                event.preventDefault();

                onClose();
            }}
        >
            <header className="kfr-dialog-header">

                <div>
                    <h2 id={titleId}>
                        Detail Pengeluaran
                    </h2>

                    <p>
                        {release.co_number}
                    </p>
                </div>

                <button
                    type="button"
                    className="kfr-icon-button"
                    aria-label="Tutup detail pengeluaran"
                    onClick={onClose}
                >
                    <X size={23} />
                </button>

            </header>

            <div className="kfr-dialog-body">

                <div className="kfr-release-highlight">

                    <div className="kfr-highlight-icon">
                        <Utensils size={28} />
                    </div>

                    <div>
                        <span>Makanan keluar</span>

                        <strong>
                            {release.menu_name}
                        </strong>

                        <small>
                            {release.menu_code}
                        </small>
                    </div>

                    <div className="kfr-highlight-quantity">
                        <strong>
                            {release.quantity}
                        </strong>

                        <span>porsi</span>
                    </div>

                </div>

                <section className="kfr-detail-section">

                    <div className="kfr-detail-heading">
                        <Clock3 size={20} />

                        <h3>Waktu dan Shift Pelaporan</h3>
                    </div>

                    <div className="kfr-detail-grid">

                        <div>
                            <span>Tanggal operasional</span>

                            <strong>
                                {formatOperationalDate(
                                    release.operational_date,
                                )}
                            </strong>
                        </div>

                        <div>
                            <span>Waktu makanan keluar</span>

                            <strong>
                                {formatReleaseDateTime(
                                    release.released_at,
                                )}
                            </strong>
                        </div>

                        <div>
                            <span>Shift pelaporan</span>

                            <strong>
                                {release.shift_name}
                            </strong>
                        </div>

                        <div>
                            <span>Status roster</span>

                            <span
                                className={
                                    'kfr-roster-badge '
                                    + `kfr-roster-${release.roster_status}`
                                }
                            >
                                {
                                    rosterLabels[
                                    release.roster_status
                                    ]
                                    ?? 'Tidak diketahui'
                                }
                            </span>
                        </div>

                    </div>

                </section>

                <section className="kfr-detail-section">

                    <div className="kfr-detail-heading">
                        <UserRound size={20} />

                        <h3>Petugas Pencatat</h3>
                    </div>

                    <div className="kfr-detail-grid">

                        <div>
                            <span>Nama petugas</span>

                            <strong>
                                {
                                    release.recorder.employee_name
                                    ?? 'Tidak diketahui'
                                }
                            </strong>
                        </div>

                        <div>
                            <span>Kode petugas</span>

                            <strong>
                                {
                                    release.recorder.employee_code
                                    ?? '—'
                                }
                            </strong>
                        </div>

                        <div className="kfr-detail-grid-full">
                            <span>Status penjadwalan pencatat</span>

                            <strong>
                                {recorderStatus}
                            </strong>
                        </div>

                    </div>

                </section>

                <section className="kfr-detail-section">

                    <div className="kfr-detail-heading">
                        <Users size={20} />

                        <h3>Petugas Terjadwal</h3>
                    </div>

                    {release.scheduled_employees.length === 0 ? (

                        <div className="kfr-detail-empty">

                            {
                                release.roster_status === 'ready'
                                    ? 'Tidak ada petugas yang dijadwalkan pada waktu pengeluaran.'
                                    : 'Informasi petugas terjadwal belum tersedia pada waktu pengeluaran.'
                            }

                        </div>

                    ) : (

                        <div className="kfr-employee-list">

                            {release.scheduled_employees.map(
                                employee => (

                                    <article
                                        key={employee.employee_id}
                                        className="kfr-employee-card"
                                    >
                                        <div className="kfr-employee-avatar">
                                            <UserRound size={21} />
                                        </div>

                                        <div>
                                            <strong>
                                                {employee.employee_name}
                                            </strong>

                                            <small>
                                                {employee.employee_code}
                                            </small>
                                        </div>

                                        <div className="kfr-employee-shifts">

                                            {employee.working_shifts.map(
                                                shift => (

                                                    <span
                                                        key={shift.window_id}
                                                        className="kfr-shift-badge"
                                                    >
                                                        {shift.shift_name}
                                                    </span>

                                                ),
                                            )}

                                        </div>

                                    </article>

                                ),
                            )}

                        </div>

                    )}

                    <p className="kfr-section-caption">
                        Informasi jadwal tersimpan pada waktu
                        pengeluaran dan bukan bukti kehadiran petugas.
                    </p>

                </section>

                {release.warnings.length > 0 && (

                    <div
                        className="kfr-notice kfr-notice-warning"
                        role="status"
                    >
                        <AlertCircle size={22} />

                        <div>
                            <strong>
                                Catatan Saat Pencatatan
                            </strong>

                            <ul>
                                {release.warnings.map(
                                    (warning, index) => (

                                        <li key={index}>
                                            {warning}
                                        </li>

                                    ),
                                )}
                            </ul>
                        </div>

                    </div>

                )}

            </div>

            <footer className="kfr-dialog-footer">

                <button
                    type="button"
                    className="kfr-button kfr-button-primary"
                    onClick={onClose}
                >
                    <X size={17} />

                    Tutup
                </button>

            </footer>

        </dialog>
    );
}