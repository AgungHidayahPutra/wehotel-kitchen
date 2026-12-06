import { useState } from 'react';

import {
    Link,
    router,
} from '@inertiajs/react';

import {
    Eye,
    Trash2,
    ChevronLeft,
    ChevronRight,
    History,
} from 'lucide-react';

import ShiftConfirmDialog from './ShiftConfirmDialog';

import ShiftScheduleDetail from './ShiftScheduleDetail';

import type {
    ShiftSchedule,
    ReportingShift,
} from '@/types/shifts';

import type {
    PaginatedData,
} from '@/types/location';

import { formatDate } from '@/utils/shiftTime';

interface Props {
    schedules: PaginatedData<ShiftSchedule>;
    current: ReportingShift | null;
}

function getStatus(
    schedule: ShiftSchedule,
    current: ReportingShift | null,
) {
    if (!schedule.published_at) {
        return {
            label: 'Draft lama',
            style: 'shift-draft',
        };
    }

    if (
        current?.schedule_version_id === schedule.id
    ) {
        return {
            label: 'Berlaku',
            style: 'active',
        };
    }

    if (
        !current
        || schedule.effective_from
        > current.operational_date
    ) {
        return {
            label: 'Akan berlaku',
            style: 'shift-future',
        };
    }

    return {
        label: 'Riwayat',
        style: 'inactive',
    };
}

export default function ShiftScheduleHistory({
    schedules,
    current,
}: Props) {
    const [selectedId, setSelectedId] =
        useState<number | null>(null);

    const [deleting, setDeleting] =
        useState<number | null>(null);

    const [pendingDelete, setPendingDelete] =
        useState<ShiftSchedule | null>(null);

    const [error, setError] =
        useState('');

    const selected = schedules.data.find(
        schedule => schedule.id === selectedId,
    );

    function removeDraft(
        schedule: ShiftSchedule,
    ) {
        if (
            schedule.published_at
            || deleting !== null
        ) {
            return;
        }

        setError('');

        setPendingDelete(schedule);
    }

    function executeDeleteDraft() {
        if (
            !pendingDelete
            || pendingDelete.published_at
            || deleting !== null
        ) {
            return;
        }

        const schedule = pendingDelete;

        setPendingDelete(null);

        setDeleting(schedule.id);

        setError('');

        router.delete(
            `/admin/shifts/schedules/${schedule.id}`,
            {
                preserveScroll: true,
                preserveState: true,

                onSuccess: () => {
                    if (
                        selectedId === schedule.id
                    ) {
                        setSelectedId(null);
                    }
                },

                onError: errors => {
                    setError(
                        Object.values(errors)[0]
                        ?? 'Draft tidak dapat dihapus.',
                    );
                },

                onFinish: () => {
                    setDeleting(null);
                },
            },
        );
    }

    return (
        <div className="shift-schedule-content">
            <article className="panel master-panel">
                <div className="shift-section-heading">
                    <div>
                        <h2>Riwayat Jadwal Shift</h2>

                        <p>
                            Konfigurasi yang pernah dibuat
                            dan perubahan jadwal operasional.
                        </p>
                    </div>

                    <History size={24} />
                </div>

                <div className="shift-settings-note">
                    Jadwal yang sudah dipublikasikan
                    dipertahankan sebagai riwayat.
                    Draft lama yang belum digunakan
                    dapat dihapus.
                </div>

                {error && (
                    <div
                        className="account-error"
                        role="alert"
                    >
                        {error}
                    </div>
                )}

                {schedules.data.length > 0 ? (
                    <div className="master-table-scroll">
                        <table className="master-table shift-history-table">
                            <thead>
                                <tr>
                                    <th>Nama Jadwal</th>
                                    <th>Berlaku Mulai</th>
                                    <th>Jumlah Shift</th>
                                    <th>Status</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>

                            <tbody>
                                {schedules.data.map(
                                    schedule => {
                                        const status =
                                            getStatus(
                                                schedule,
                                                current,
                                            );

                                        return (
                                            <tr key={schedule.id}>
                                                <td>
                                                    <strong>
                                                        {schedule.name}
                                                    </strong>

                                                    <small className="menu-cell-subtitle">
                                                        Konfigurasi #{schedule.id}
                                                    </small>
                                                </td>

                                                <td>
                                                    {formatDate(
                                                        schedule.effective_from,
                                                    )}
                                                </td>

                                                <td>
                                                    {schedule.windows.length}
                                                    {' shift'}
                                                </td>

                                                <td>
                                                    <span
                                                        className={`master-status ${status.style}`}
                                                    >
                                                        <i />

                                                        {status.label}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="shift-table-actions">
                                                        <button
                                                            type="button"
                                                            className="master-edit"
                                                            disabled={
                                                                deleting !== null
                                                            }
                                                            onClick={() =>
                                                                setSelectedId(
                                                                    schedule.id,
                                                                )
                                                            }
                                                        >
                                                            <Eye size={15} />

                                                            Lihat
                                                        </button>

                                                        {!schedule.published_at && (
                                                            <button
                                                                type="button"
                                                                className="master-edit shift-delete-action"
                                                                disabled={
                                                                    deleting !== null
                                                                }
                                                                onClick={() =>
                                                                    removeDraft(
                                                                        schedule,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 size={15} />

                                                                {deleting === schedule.id
                                                                    ? 'Menghapus...'
                                                                    : 'Hapus'}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    },
                                )}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="modern-empty">
                        <div className="empty-icon">
                            <History size={30} />
                        </div>

                        <strong>
                            Belum ada riwayat jadwal
                        </strong>

                        <p>
                            Riwayat dibuat otomatis setelah
                            pengaturan shift disimpan.
                        </p>
                    </div>
                )}

                <div className="master-pagination">
                    <span>
                        {schedules.from ?? 0}
                        {'–'}
                        {schedules.to ?? 0}
                        {' dari '}
                        {schedules.total} jadwal
                    </span>

                    <div className="master-pagination-buttons">
                        {schedules.prev_page_url ? (
                            <Link
                                href={schedules.prev_page_url}
                                preserveState
                                preserveScroll
                                className="master-page-button"
                                aria-label="Halaman sebelumnya"
                                onClick={() =>
                                    setSelectedId(null)
                                }
                            >
                                <ChevronLeft size={18} />
                            </Link>
                        ) : (
                            <button
                                type="button"
                                className="master-page-button"
                                disabled
                                aria-label="Halaman sebelumnya"
                            >
                                <ChevronLeft size={18} />
                            </button>
                        )}

                        <span>
                            {schedules.current_page}
                            {' / '}
                            {schedules.last_page}
                        </span>

                        {schedules.next_page_url ? (
                            <Link
                                href={schedules.next_page_url}
                                preserveState
                                preserveScroll
                                className="master-page-button"
                                aria-label="Halaman berikutnya"
                                onClick={() =>
                                    setSelectedId(null)
                                }
                            >
                                <ChevronRight size={18} />
                            </Link>
                        ) : (
                            <button
                                type="button"
                                className="master-page-button"
                                disabled
                                aria-label="Halaman berikutnya"
                            >
                                <ChevronRight size={18} />
                            </button>
                        )}
                    </div>
                </div>
            </article>

            {selected && !pendingDelete && (
                <ShiftScheduleDetail
                    key={selected.id}
                    schedule={selected}
                    status={getStatus(
                        selected,
                        current,
                    )}
                    onClose={() =>
                        setSelectedId(null)
                    }
                />
            )}

            {pendingDelete && (
                <ShiftConfirmDialog
                    title="Hapus Draft Jadwal?"
                    description="Konfirmasi penghapusan konfigurasi."
                    message={
                        `Draft "${pendingDelete.name}" akan dihapus secara permanen. Jadwal yang sudah dipublikasikan tidak akan terpengaruh.`
                    }
                    confirmLabel="Hapus Draft"
                    variant="danger"
                    onClose={() =>
                        setPendingDelete(null)
                    }
                    onConfirm={executeDeleteDraft}
                />
            )}
        </div>
    );
}