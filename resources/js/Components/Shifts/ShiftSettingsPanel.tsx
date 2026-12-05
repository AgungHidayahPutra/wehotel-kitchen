import { useState } from 'react';

import type { FormEvent } from 'react';

import ShiftConfirmDialog from './ShiftConfirmDialog';

import {
    router,
    useForm,
} from '@inertiajs/react';

import {
    Plus,
    Pencil,
    Trash2,
    Clock3,
    Save,
    CircleCheck,
    AlertCircle,
    RotateCcw,
    LoaderCircle,
} from 'lucide-react';

import ShiftSettingForm from './ShiftSettingForm';

import type {
    ShiftSettingRow,
    ShiftSettingsData,
    ShiftSettingsPageProps,
} from '@/types/shift-settings';

import {
    minutesToTime,
    formatDate,
} from '@/utils/shiftTime';

import {
    createSettingRows,
    minimumEffectiveDate,
    coverageError,
    settingsFingerprint,
} from '@/utils/shiftSettings';

type Props = Pick<
    ShiftSettingsPageProps,
    | 'shifts'
    | 'master_signature'
    | 'latest_published_schedule'
    | 'current_schedule'
    | 'server_now'
>;

type Editor = {
    index: number | null;
    row: ShiftSettingRow;
} | null;

type Confirmation =
    | {
        type: 'delete';
        row: ShiftSettingRow;
        index: number;
    }
    | {
        type: 'save';
    }
    | null;

function emptyRow(): ShiftSettingRow {
    return {
        id: null,
        code: '',
        name: '',
        enabled: true,
        start_time: '',
        end_time: '',
        is_reporting: false,
    };
}

export default function ShiftSettingsPanel({
    shifts,
    master_signature,
    latest_published_schedule: latest,
    current_schedule: current,
    server_now,
}: Props) {
    const initialDayStart = latest
        ? minutesToTime(latest.day_start_minutes)
        : '';

    const form = useForm<ShiftSettingsData>({
        master_signature,

        base_version_id: latest?.id ?? null,

        day_start: initialDayStart,

        effective_from: minimumEffectiveDate(
            server_now,
            initialDayStart,
            latest,
        ),

        rows: createSettingRows(shifts, latest),
    });

    const [editor, setEditor] =
        useState<Editor>(null);

    const [confirmation, setConfirmation] =
        useState<Confirmation>(null);

    const [deleting, setDeleting] =
        useState<number | null>(null);

    const [deleteError, setDeleteError] =
        useState('');

    const busy =
        form.processing || deleting !== null;

    const minimumDate = minimumEffectiveDate(
        server_now,
        form.data.day_start,
        latest,
    );

    const validationError = coverageError(
        form.data.rows,
        form.data.day_start,
    );

    const initialFingerprint = settingsFingerprint(
        createSettingRows(shifts, latest),
        initialDayStart,
    );

    const currentFingerprint = settingsFingerprint(
        form.data.rows,
        form.data.day_start,
    );

    const hasSettingsChanges =
        initialFingerprint !== currentFingerprint;

    const showEffectiveDate =
        !latest || hasSettingsChanges;

    const latestIsCurrent =
        latest !== null
        && current?.id === latest.id;

    const canSave =
        !busy
        && !validationError
        && (!latest || hasSettingsChanges)
        && Boolean(form.data.effective_from)
        && form.data.effective_from >= minimumDate;

    const errors = form.errors as unknown as
        Record<string, string | undefined>;

    function saveRow(row: ShiftSettingRow) {
        if (!editor) {
            return;
        }

        const duplicate = form.data.rows.some(
            (item, index) =>
                index !== editor.index
                && item.code.toUpperCase() === row.code,
        );

        if (duplicate) {
            return 'Kode shift sudah digunakan.';
        }

        const rows = [...form.data.rows];

        if (editor.index === null) {
            rows.push(row);
        } else {
            rows[editor.index] = row;
        }

        form.setData({
            ...form.data,

            rows,

            effective_from:
                form.data.effective_from < minimumDate
                    ? minimumDate
                    : form.data.effective_from,
        });

        form.clearErrors();

        setEditor(null);
    }

    function removeRow(
        row: ShiftSettingRow,
        index: number,
    ) {
        if (busy) {
            return;
        }

        setDeleteError('');

        if (row.id !== null) {
            const master = shifts.find(
                shift => shift.id === row.id,
            );

            if (master?.schedule_windows_exists) {
                setDeleteError(
                    'Shift memiliki riwayat. Nonaktifkan melalui tombol Edit.',
                );

                return;
            }

            if (hasSettingsChanges) {
                setDeleteError(
                    'Simpan atau batalkan perubahan pengaturan sebelum menghapus master shift.',
                );

                return;
            }
        }

        setConfirmation({
            type: 'delete',
            row,
            index,
        });
    }

    function executeDelete(
        row: ShiftSettingRow,
        index: number,
    ) {
        setConfirmation(null);

        if (row.id === null) {
            form.setData(
                'rows',
                form.data.rows.filter(
                    (_, rowIndex) => rowIndex !== index,
                ),
            );

            return;
        }

        setDeleting(row.id);

        router.delete(
            `/admin/shifts/master/${row.id}`,
            {
                preserveScroll: true,
                preserveState: true,

                onError: errors => {
                    setDeleteError(
                        Object.values(errors)[0]
                        ?? 'Shift tidak dapat dihapus.',
                    );
                },

                onFinish: () => {
                    setDeleting(null);
                },
            },
        );
    }

    function updateDayStart(value: string) {
        const nextMinimum = minimumEffectiveDate(
            server_now,
            value,
            latest,
        );

        form.setData({
            ...form.data,

            day_start: value,

            effective_from:
                form.data.effective_from === minimumDate
                    || form.data.effective_from < nextMinimum
                    ? nextMinimum
                    : form.data.effective_from,
        });
    }

    function submit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (!canSave) {
            return;
        }

        setConfirmation({
            type: 'save',
        });
    }

    function executeSave() {
        if (!canSave) {
            return;
        }

        setConfirmation(null);

        form.post(
            '/admin/shifts/settings',
            {
                preserveScroll: true,
            },
        );
    }

    return (
        <div className="shift-schedule-content">
            <article className="panel master-panel">
                <div className="shift-section-heading">
                    <div>
                        <h2>Daftar Shift Kitchen</h2>

                        <p>
                            Atur nama, jenis shift,
                            jam masuk dan jam pulang.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="master-button"
                        disabled={
                            busy
                            || form.data.rows.length >= 100
                        }
                        onClick={() =>
                            setEditor({
                                index: null,
                                row: emptyRow(),
                            })
                        }
                    >
                        <Plus size={18} />
                        Tambah Shift
                    </button>
                </div>

                {latest && (
                    <div className="shift-settings-note">
                        Daftar ini menampilkan pengaturan
                        dari konfigurasi terakhir yang disimpan.
                        Ubah shift hanya apabila terdapat
                        perubahan kebutuhan operasional.
                    </div>
                )}

                <div className="master-table-scroll">
                    <table className="master-table shift-settings-table">
                        <thead>
                            <tr>
                                <th>Shift</th>
                                <th>Jam Kerja</th>
                                <th>Jenis</th>
                                <th>Pengaturan Baru</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>

                        <tbody>
                            {form.data.rows.map((row, index) => {
                                const configured = Boolean(
                                    row.start_time
                                    && row.end_time,
                                );

                                const master = shifts.find(
                                    item => item.id === row.id,
                                );

                                const canDelete =
                                    row.id === null
                                    || !master?.schedule_windows_exists;

                                return (
                                    <tr key={
                                        row.id !== null
                                            ? `shift-${row.id}`
                                            : `new-${index}`
                                    }>
                                        <td>
                                            <div className="people-identity">
                                                <div className="people-avatar">
                                                    <Clock3 size={20} />
                                                </div>

                                                <div>
                                                    <strong>
                                                        {row.name}
                                                    </strong>

                                                    <small>
                                                        {row.code}
                                                    </small>
                                                </div>
                                            </div>
                                        </td>

                                        <td>
                                            {row.enabled && configured
                                                ? (
                                                    <>
                                                        <strong>
                                                            {row.start_time}
                                                            {' – '}
                                                            {row.end_time}
                                                        </strong>

                                                        {row.end_time < row.start_time && (
                                                            <small className="menu-cell-subtitle">
                                                                Pulang keesokan hari
                                                            </small>
                                                        )}
                                                    </>
                                                )
                                                : (
                                                    <span className="master-hint">
                                                        {row.enabled
                                                            ? 'Belum diatur'
                                                            : 'Tidak digunakan'}
                                                    </span>
                                                )}
                                        </td>

                                        <td>
                                            {row.is_reporting
                                                ? 'Shift utama'
                                                : 'Shift tambahan'}
                                        </td>

                                        <td>
                                            <span className={`master-status ${row.enabled
                                                ? configured
                                                    ? 'active'
                                                    : 'shift-draft'
                                                : 'inactive'
                                                }`}>
                                                <i />

                                                {!row.enabled
                                                    ? 'Nonaktif'
                                                    : configured
                                                        ? 'Digunakan'
                                                        : 'Belum diatur'}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="shift-table-actions">
                                                <button
                                                    type="button"
                                                    className="master-edit"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        setEditor({
                                                            index,
                                                            row,
                                                        })
                                                    }
                                                >
                                                    <Pencil size={15} />
                                                    Edit
                                                </button>

                                                {canDelete && (
                                                    <button
                                                        type="button"
                                                        className="master-edit shift-delete-action"
                                                        disabled={busy}
                                                        onClick={() =>
                                                            removeRow(
                                                                row,
                                                                index,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={15} />
                                                        Hapus
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {!form.data.rows.length && (
                    <div className="modern-empty">
                        Belum ada shift terdaftar.
                    </div>
                )}

                {deleteError && (
                    <div className="account-error" role="alert">
                        {deleteError}
                    </div>
                )}
            </article>

            <article className="panel shift-operation-settings">
                <div className="shift-section-heading">
                    <div>
                        <h2>Pengaturan Operasional</h2>

                        <p>
                            Informasi jadwal dan waktu
                            operasional Kitchen.
                        </p>
                    </div>
                </div>

                <form
                    className="shift-operation-form"
                    onSubmit={submit}
                >
                    {latest ? (
                        <div className="shift-saved-config">
                            <div className="shift-saved-heading">
                                <div className="shift-saved-icon">
                                    <CircleCheck size={24} />
                                </div>

                                <div className="shift-saved-copy">
                                    <strong>
                                        Konfigurasi Tersimpan
                                    </strong>

                                    <small>
                                        {latest.windows.length}
                                        {' shift terkonfigurasi'}
                                    </small>
                                </div>

                                <span className={`master-status ${latestIsCurrent
                                    ? 'active'
                                    : 'shift-future'
                                    }`}>
                                    <i />

                                    {latestIsCurrent
                                        ? 'Berlaku'
                                        : 'Akan berlaku'}
                                </span>
                            </div>

                            <div className="shift-saved-grid">
                                <div>
                                    <span>Berlaku mulai</span>

                                    <strong>
                                        {formatDate(
                                            latest.effective_from,
                                        )}
                                    </strong>
                                </div>

                                <div>
                                    <span>
                                        Awal hari operasional
                                    </span>

                                    <strong>
                                        {minutesToTime(
                                            latest.day_start_minutes,
                                        )}
                                        {' WIB'}
                                    </strong>
                                </div>
                            </div>

                            {!latestIsCurrent && (
                                <small className="shift-saved-note">
                                    Konfigurasi ini mulai digunakan
                                    pada tanggal yang ditentukan,
                                    pukul{' '}
                                    {minutesToTime(
                                        latest.day_start_minutes,
                                    )}
                                    {' WIB.'}
                                </small>
                            )}

                            {current
                                && current.id !== latest.id
                                && (
                                    <div className="shift-active-version">
                                        <strong>
                                            Jadwal yang sedang berlaku
                                        </strong>

                                        <small>
                                            {current.name}
                                            {' · Sejak '}
                                            {formatDate(
                                                current.effective_from,
                                            )}
                                        </small>
                                    </div>
                                )}
                        </div>
                    ) : (
                        <div className="shift-settings-note">
                            Belum ada konfigurasi tersimpan.
                            Lengkapi pengaturan shift untuk
                            membuat jadwal operasional pertama.
                        </div>
                    )}

                    {!latest && (
                        <div className="master-field">
                            <label htmlFor="settings-day-start">
                                Awal hari operasional
                            </label>

                            <input
                                id="settings-day-start"
                                type="time"
                                required
                                disabled={busy}
                                value={form.data.day_start}
                                onChange={event =>
                                    updateDayStart(
                                        event.target.value,
                                    )
                                }
                            />

                            <small className="master-hint">
                                Batas pergantian tanggal
                                laporan operasional Kitchen.
                                Pastikan jam ini sudah benar
                                sebelum menyimpan jadwal pertama.
                            </small>
                        </div>
                    )}

                    {showEffectiveDate && (
                        <div className="shift-change-panel">
                            <div className="shift-change-heading">
                                <Clock3 size={21} />

                                <div>
                                    <strong>
                                        {latest
                                            ? 'Perubahan Jadwal'
                                            : 'Konfigurasi Jadwal Pertama'}
                                    </strong>

                                    <small>
                                        Tentukan kapan pengaturan
                                        mulai digunakan.
                                    </small>
                                </div>
                            </div>

                            <div className="master-field">
                                <label htmlFor="settings-effective-from">
                                    {latest
                                        ? 'Perubahan berlaku mulai'
                                        : 'Jadwal berlaku mulai'}
                                </label>

                                <input
                                    id="settings-effective-from"
                                    type="date"
                                    required
                                    disabled={busy}
                                    min={minimumDate}
                                    value={form.data.effective_from}
                                    onChange={event =>
                                        form.setData(
                                            'effective_from',
                                            event.target.value,
                                        )
                                    }
                                />

                                <small className="master-hint">
                                    Tanggal paling awal:{' '}
                                    {formatDate(minimumDate)}.
                                    Jadwal baru mulai digunakan
                                    pukul{' '}
                                    {form.data.day_start || '—'}
                                    {' WIB.'}
                                </small>

                                {form.data.effective_from
                                    && form.data.effective_from < minimumDate
                                    && (
                                        <small className="master-error">
                                            Pilih tanggal berlaku yang
                                            masih memenuhi batas minimum.
                                        </small>
                                    )}
                            </div>
                        </div>
                    )}

                    <div className={`shift-coverage ${validationError
                        ? 'incomplete'
                        : 'complete'
                        }`}>
                        {validationError
                            ? <AlertCircle size={21} />
                            : <CircleCheck size={21} />}

                        <span>
                            {validationError
                                ?? 'Seluruh shift utama mencakup 24 jam tanpa tumpang tindih.'}
                        </span>
                    </div>

                    {Object.entries(errors).map(
                        ([key, message]) => (
                            <div
                                key={key}
                                className="account-error"
                                role="alert"
                            >
                                {message}
                            </div>
                        ),
                    )}

                    {errors.effective_from && (
                        <small className="master-hint">
                            Jika tanggal sudah digunakan oleh
                            draft lama, hapus draft tersebut
                            melalui tab Riwayat Jadwal.
                        </small>
                    )}

                    {hasSettingsChanges ? (
                        <div className="shift-change-indicator changed">
                            <AlertCircle size={17} />

                            Ada perubahan yang belum disimpan.
                        </div>
                    ) : (
                        <div className="shift-change-indicator unchanged">
                            <CircleCheck size={17} />

                            {latest
                                ? 'Tidak ada perubahan yang belum disimpan.'
                                : 'Lengkapi pengaturan untuk membuat jadwal pertama.'}
                        </div>
                    )}

                    <div className="shift-settings-footer">
                        <button
                            type="button"
                            className="master-button secondary"
                            disabled={
                                busy || !hasSettingsChanges
                            }
                            onClick={() => {
                                form.reset();

                                form.clearErrors();

                                setDeleteError('');
                            }}
                        >
                            <RotateCcw size={17} />

                            Batalkan Perubahan
                        </button>

                        <button
                            type="submit"
                            className="master-button"
                            disabled={!canSave}
                        >
                            {form.processing
                                ? (
                                    <LoaderCircle
                                        size={18}
                                        className="master-spinner"
                                    />
                                )
                                : <Save size={18} />}

                            {form.processing
                                ? 'Menyimpan...'
                                : 'Simpan Pengaturan Shift'}
                        </button>
                    </div>
                </form>
            </article>

            {editor && (
                <ShiftSettingForm
                    key={
                        editor.index === null
                            ? 'create'
                            : `edit-${editor.index}`
                    }
                    row={editor.row}
                    editing={editor.index !== null}
                    codeLocked={Boolean(
                        shifts.find(
                            shift => shift.id === editor.row.id,
                        )?.schedule_windows_exists,
                    )}
                    onClose={() => setEditor(null)}
                    onSave={saveRow}
                />
            )}

            {confirmation?.type === 'delete' && (
                <ShiftConfirmDialog
                    title="Hapus Shift?"
                    description="Konfirmasi penghapusan shift."
                    message={
                        confirmation.row.id === null
                            ? `Shift ${confirmation.row.name} akan dikeluarkan dari daftar pengaturan.`
                            : `Shift ${confirmation.row.name} akan dihapus secara permanen dari database. Tindakan ini tidak dapat dibatalkan.`
                    }
                    confirmLabel="Hapus Shift"
                    variant="danger"
                    onClose={() => setConfirmation(null)}
                    onConfirm={() =>
                        executeDelete(
                            confirmation.row,
                            confirmation.index,
                        )
                    }
                />
            )}

            {confirmation?.type === 'save' && (
                <ShiftConfirmDialog
                    title="Simpan Pengaturan Shift?"
                    description="Konfirmasi perubahan operasional."
                    message={
                        `Jika isi jadwal berubah, versi baru akan berlaku mulai ${formatDate(
                            form.data.effective_from,
                        )} pukul ${form.data.day_start} WIB. Konfigurasi sebelumnya tetap tersimpan sebagai riwayat. Perubahan master yang tidak memengaruhi jadwal tidak akan membuat versi baru.`
                    }
                    confirmLabel="Simpan Pengaturan"
                    onClose={() => setConfirmation(null)}
                    onConfirm={executeSave}
                />
            )}
        </div>
    );
}