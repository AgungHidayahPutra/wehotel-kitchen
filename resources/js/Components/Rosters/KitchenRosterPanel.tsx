import {
    useEffect,
    useState,
} from 'react';

import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Users,
    Clock3,
    CircleCheck,
    AlertCircle,
    Save,
    RotateCcw,
    LoaderCircle,
    Copy,
} from 'lucide-react';

import ShiftConfirmDialog
    from '@/Components/Shifts/ShiftConfirmDialog';

import RosterCopyDialog from './RosterCopyDialog';

import RosterShiftCard from './RosterShiftCard';

import RosterEmployeePicker
    from './RosterEmployeePicker';

import {
    getRoster,
    saveRoster,
} from '@/Services/rosterApi';

import {
    moveDate,
    formatRosterDate,
    orderedWindows,
    getDisplaySchedule,
    createRosterDraft,
    rosterFingerprint,
    rosterValidationError,
} from '@/utils/roster';

import { formatDate } from '@/utils/shiftTime';

import type {
    RosterData,
    RosterSelection,
} from '@/types/roster';

type Confirmation =
    | { type: 'save' }
    | {
        type: 'navigate';
        date: string | null;
    }
    | null;

export default function KitchenRosterPanel() {
    const [request, setRequest] = useState<{
        date: string | null;
    }>({
        date: null,
    });

    const [data, setData] =
        useState<RosterData | null>(null);

    const [rows, setRows] =
        useState<RosterSelection[]>([]);

    const [loading, setLoading] =
        useState(true);

    const [saving, setSaving] =
        useState(false);

    const [error, setError] =
        useState('');

    const [success, setSuccess] =
        useState('');

    const [pickerId, setPickerId] =
        useState<number | null>(null);

    const [copyOpen, setCopyOpen] =
        useState(false);

    const [reviewAccepted, setReviewAccepted] =
        useState(false);

    const [confirmation, setConfirmation] =
        useState<Confirmation>(null);

    useEffect(() => {
        const controller =
            new AbortController();

        setLoading(true);
        setError('');
        setSuccess('');
        setData(null);
        setRows([]);
        setPickerId(null);
        setCopyOpen(false);
        setReviewAccepted(false);

        getRoster(
            request.date ?? undefined,
            controller.signal,
        )
            .then(result => {
                if (controller.signal.aborted) {
                    return;
                }

                setData(result);

                setRows(
                    createRosterDraft(result).rows,
                );
            })
            .catch((exception: unknown) => {
                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Gagal memuat jadwal petugas.',
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [request]);

    const busy = loading || saving;

    const schedule = data
        ? getDisplaySchedule(data)
        : null;

    const windows = schedule
        ? orderedWindows(schedule)
        : [];

    const initial = data
        ? createRosterDraft(data)
        : {
            rows: [],
            unmatched: [],
        };

    const hasChanges =
        rosterFingerprint(rows)
        !== rosterFingerprint(initial.rows);

    const dirty =
        hasChanges || reviewAccepted;

    const editable = Boolean(
        data?.can_edit && data.schedule,
    );

    const validationError = data
        ? rosterValidationError(data, rows)
        : null;

    const canSave = Boolean(
        data
        && editable
        && !busy
        && !validationError
        && (
            hasChanges
            || data.requires_review
        )
        && (
            !data.requires_review
            || reviewAccepted
        ),
    );

    const uniqueEmployees = new Set(
        rows.map(row => row.employee_id),
    ).size;

    const filledShifts = windows.filter(
        window =>
            rows.some(
                row => row.window_id === window.id,
            ),
    ).length;

    const selectedWindow = windows.find(
        window => window.id === pickerId,
    );

    function navigate(date: string | null) {
        if (busy) {
            return;
        }

        if (dirty) {
            setConfirmation({
                type: 'navigate',
                date,
            });

            return;
        }

        setRequest({ date });
    }

    function reset() {
        if (busy) {
            return;
        }

        setRows(initial.rows);
        setReviewAccepted(false);
        setError('');
        setSuccess('');
    }

    function applyEmployees(
        assignments: RosterSelection[],
    ) {
        if (
            pickerId === null
            || !editable
            || busy
        ) {
            return;
        }

        setRows(previous => [
            ...previous.filter(
                row => row.window_id !== pickerId,
            ),

            ...assignments,
        ]);

        setError('');
        setSuccess('');
        setPickerId(null);
    }

    function applyCopiedRoster(
        assignments: RosterSelection[],
    ) {
        if (
            !data
            || !editable
            || busy
            || !assignments.length
        ) {
            return;
        }

        setRows(assignments);

        setReviewAccepted(false);

        setError('');

        setSuccess(
            'Jadwal berhasil disalin ke pengaturan sementara. Periksa kembali sebelum menyimpan.',
        );

        setCopyOpen(false);
    }

    function removeEmployee(
        windowId: number,
        employeeId: number,
    ) {
        if (!editable || busy) {
            return;
        }

        setRows(previous =>
            previous.filter(row =>
                !(
                    row.window_id === windowId
                    && row.employee_id === employeeId
                ),
            ),
        );

        setError('');
        setSuccess('');
    }

    async function executeSave() {
        if (
            !data
            || !data.schedule
            || !canSave
        ) {
            return;
        }

        setConfirmation(null);
        setSaving(true);
        setError('');
        setSuccess('');

        try {
            const response = await saveRoster({
                operational_date:
                    data.operational_date,

                schedule_version_id:
                    data.schedule.id,

                revision:
                    data.revision,

                assignments: rows.map(row => ({
                    window_id: row.window_id,

                    employee_id: row.employee_id,
                })),
            });

            setData(response.data);

            setRows(
                createRosterDraft(
                    response.data,
                ).rows,
            );

            setReviewAccepted(false);

            setSuccess(response.message);
        } catch (exception: unknown) {
            setError(
                exception instanceof Error
                    ? exception.message
                    : 'Gagal menyimpan jadwal petugas.',
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="kitchen-roster-page">
            <article className="panel roster-panel">
                <div className="shift-section-heading">
                    <div>
                        <h2>Jadwal Petugas Kitchen</h2>

                        <p>
                            Tentukan petugas yang
                            bekerja pada setiap shift.
                        </p>
                    </div>

                    <div className="roster-header-actions">
                        <button
                            type="button"
                            className="master-button secondary"
                            disabled={busy}
                            onClick={() =>
                                navigate(
                                    data?.operational_date
                                    ?? request.date,
                                )
                            }
                        >
                            <RefreshCw size={17} />

                            Perbarui
                        </button>

                        <button
                            type="button"
                            className="master-button"
                            disabled={
                                busy
                                || !editable
                                || !data
                            }
                            onClick={() =>
                                setCopyOpen(true)
                            }
                        >
                            <Copy size={17} />

                            Salin Jadwal
                        </button>
                    </div>
                </div>

                {data && (
                    <div className="roster-date-toolbar">
                        <button
                            type="button"
                            className="roster-date-button"
                            aria-label="Tanggal sebelumnya"
                            disabled={busy}
                            onClick={() =>
                                navigate(
                                    moveDate(
                                        data.operational_date,
                                        -1,
                                    ),
                                )
                            }
                        >
                            <ChevronLeft size={23} />
                        </button>

                        <div className="roster-date-main">
                            <CalendarDays size={23} />

                            <div>
                                <strong>
                                    {formatRosterDate(
                                        data.operational_date,
                                    )}
                                </strong>

                                <small>
                                    Tanggal operasional
                                </small>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="roster-date-button"
                            aria-label="Tanggal berikutnya"
                            disabled={busy}
                            onClick={() =>
                                navigate(
                                    moveDate(
                                        data.operational_date,
                                        1,
                                    ),
                                )
                            }
                        >
                            <ChevronRight size={23} />
                        </button>

                        <div className="master-field roster-date-input">
                            <input
                                type="date"
                                aria-label="Pilih tanggal operasional"
                                disabled={busy}
                                value={data.operational_date}
                                onChange={event => {
                                    if (event.target.value) {
                                        navigate(
                                            event.target.value,
                                        );
                                    }
                                }}
                            />
                        </div>

                        <button
                            type="button"
                            className="master-button secondary"
                            disabled={busy}
                            onClick={() => navigate(null)}
                        >
                            Hari Operasional Ini
                        </button>
                    </div>
                )}

                {error && (
                    <div
                        className="account-error"
                        role="alert"
                    >
                        <AlertCircle size={18} />

                        {error}
                    </div>
                )}

                {success && (
                    <div
                        className="account-success"
                        role="status"
                    >
                        <CircleCheck size={19} />

                        {success}
                    </div>
                )}

                {loading && (
                    <div className="roster-loading">
                        <LoaderCircle
                            size={26}
                            className="master-spinner"
                        />

                        Memuat jadwal petugas...
                    </div>
                )}

                {!loading && !data && (
                    <div className="modern-empty">
                        <strong>
                            Jadwal belum dapat dimuat
                        </strong>

                        <button
                            type="button"
                            className="master-button"
                            onClick={() =>
                                setRequest({
                                    date: request.date,
                                })
                            }
                        >
                            Coba Lagi
                        </button>
                    </div>
                )}

                {!loading && data && (
                    <>
                        {schedule ? (
                            <>
                                <div className="shift-settings-note">
                                    Konfigurasi:{' '}
                                    <strong>
                                        {schedule.name}
                                    </strong>

                                    {' · Berlaku sejak '}

                                    {formatDate(
                                        schedule.effective_from,
                                    )}
                                </div>

                                {!editable && (
                                    <div className="roster-warning">
                                        <AlertCircle size={20} />

                                        Jadwal ini hanya dapat
                                        dilihat. Tanggal operasional
                                        lampau tidak dapat diubah.
                                    </div>
                                )}

                                {data.requires_review
                                    && editable
                                    && (
                                        <div className="roster-review">
                                            <div className="roster-warning">
                                                <AlertCircle size={20} />

                                                <div>
                                                    <strong>
                                                        Konfigurasi shift berubah
                                                    </strong>

                                                    <p>
                                                        Periksa kembali penempatan
                                                        petugas berdasarkan jam
                                                        kerja terbaru sebelum
                                                        menyimpan.
                                                    </p>
                                                </div>
                                            </div>

                                            {initial.unmatched.length > 0 && (
                                                <div className="roster-unmatched">
                                                    <strong>
                                                        Penempatan yang tidak
                                                        dapat dipindahkan:
                                                    </strong>

                                                    {initial.unmatched.map(
                                                        assignment => (
                                                            <div key={assignment.id}>
                                                                {assignment.employee_name}
                                                                {' · '}
                                                                {assignment.employee_code}
                                                            </div>
                                                        ),
                                                    )}

                                                    <p>
                                                        Penempatan tersebut
                                                        akan dilepas jika roster
                                                        pengganti disimpan.
                                                        Pilih shift lain jika
                                                        masih diperlukan.
                                                    </p>
                                                </div>
                                            )}

                                            <label className="roster-review-check">
                                                <input
                                                    type="checkbox"
                                                    checked={reviewAccepted}
                                                    disabled={busy}
                                                    onChange={event =>
                                                        setReviewAccepted(
                                                            event.target.checked,
                                                        )
                                                    }
                                                />

                                                Saya sudah memeriksa
                                                perubahan jam dan
                                                penempatan petugas.
                                            </label>
                                        </div>
                                    )}

                                <div className="roster-summary-grid">
                                    <div className="roster-stat">
                                        <Clock3 size={22} />

                                        <div>
                                            <small>Total shift</small>

                                            <strong>
                                                {windows.length}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="roster-stat">
                                        <Users size={22} />

                                        <div>
                                            <small>
                                                Petugas terjadwal
                                            </small>

                                            <strong>
                                                {uniqueEmployees}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="roster-stat">
                                        <CircleCheck size={22} />

                                        <div>
                                            <small>
                                                Shift terisi
                                            </small>

                                            <strong>
                                                {filledShifts}
                                                {'/'}
                                                {windows.length}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                {editable
                                    && !data.employees.length
                                    && (
                                        <div className="roster-warning">
                                            <AlertCircle size={19} />

                                            <div>
                                                Belum ada petugas
                                                Kitchen aktif.

                                                {' '}

                                                <a href="/admin/people/employees">
                                                    Buka Manajemen Petugas
                                                </a>
                                            </div>
                                        </div>
                                    )}

                                <div className="roster-shifts-grid">
                                    {windows.map(window => (
                                        <RosterShiftCard
                                            key={window.id}
                                            schedule={schedule}
                                            window={window}
                                            assignments={
                                                rows.filter(
                                                    row =>
                                                        row.window_id
                                                        === window.id,
                                                )
                                            }
                                            eligibleIds={
                                                data.employees.map(
                                                    employee => employee.id,
                                                )
                                            }
                                            editable={
                                                editable && !busy
                                            }
                                            onChoose={() =>
                                                setPickerId(
                                                    window.id,
                                                )
                                            }
                                            onRemove={employeeId =>
                                                removeEmployee(
                                                    window.id,
                                                    employeeId,
                                                )
                                            }
                                        />
                                    ))}
                                </div>

                                {validationError && (
                                    <div
                                        className="account-error"
                                        role="alert"
                                    >
                                        <AlertCircle size={18} />

                                        {validationError}
                                    </div>
                                )}

                                {editable && (
                                    <div className="roster-footer">
                                        <div className="roster-save-info">
                                            <strong>
                                                {dirty
                                                    ? 'Ada perubahan belum disimpan'
                                                    : data.roster
                                                        ? 'Jadwal tersimpan'
                                                        : 'Belum ada jadwal tersimpan'}
                                            </strong>

                                            <small>
                                                {data.roster
                                                    ? `Revisi jadwal #${data.revision}`
                                                    : 'Atur petugas sebelum menyimpan.'}
                                            </small>
                                        </div>

                                        <button
                                            type="button"
                                            className="master-button secondary"
                                            disabled={
                                                busy || !dirty
                                            }
                                            onClick={reset}
                                        >
                                            <RotateCcw size={17} />

                                            Batalkan
                                        </button>

                                        <button
                                            type="button"
                                            className="master-button"
                                            disabled={!canSave}
                                            onClick={() =>
                                                setConfirmation({
                                                    type: 'save',
                                                })
                                            }
                                        >
                                            {saving
                                                ? <LoaderCircle
                                                    size={18}
                                                    className="master-spinner"
                                                />
                                                : <Save size={18} />}

                                            {saving
                                                ? 'Menyimpan...'
                                                : 'Simpan Jadwal Petugas'}
                                        </button>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="modern-empty">
                                <div className="empty-icon">
                                    <CalendarDays size={30} />
                                </div>

                                <strong>
                                    Belum ada konfigurasi shift
                                </strong>

                                <p>
                                    Tidak ada jadwal shift
                                    yang berlaku pada tanggal
                                    operasional ini.
                                </p>
                            </div>
                        )}
                    </>
                )}
            </article>

            {data
                && schedule
                && selectedWindow
                && editable
                && (
                    <RosterEmployeePicker
                        key={selectedWindow.id}
                        schedule={schedule}
                        window={selectedWindow}
                        employees={data.employees}
                        rows={rows}
                        onClose={() => setPickerId(null)}
                        onApply={applyEmployees}
                    />
                )}

            {copyOpen && data && editable && (
                <RosterCopyDialog
                    target={data}

                    existingRows={rows}

                    onClose={() =>
                        setCopyOpen(false)
                    }

                    onApply={applyCopiedRoster}
                />
            )}

            {confirmation?.type === 'save' && data && (
                <ShiftConfirmDialog
                    title="Simpan Jadwal Petugas?"
                    description="Konfirmasi roster Kitchen."
                    message={
                        `Simpan jadwal ${uniqueEmployees} petugas pada ${formatRosterDate(data.operational_date)} dengan ${rows.length} penempatan shift?`
                        + (
                            data.requires_review
                                ? ' Penempatan dari konfigurasi lama akan diganti sesuai daftar yang telah diperiksa.'
                                : ''
                        )
                        + (
                            initial.unmatched.length > 0
                                ? ` Sebanyak ${initial.unmatched.length} penempatan lama yang tidak dapat dicocokkan akan dilepas.`
                                : ''
                        )
                    }
                    confirmLabel="Simpan Jadwal"
                    onClose={() =>
                        setConfirmation(null)
                    }
                    onConfirm={executeSave}
                />
            )}

            {confirmation?.type === 'navigate' && (
                <ShiftConfirmDialog
                    title="Batalkan Perubahan?"
                    description="Perubahan belum disimpan."
                    message="Jika melanjutkan, seluruh perubahan roster yang belum disimpan pada tanggal ini akan dibatalkan."
                    confirmLabel="Lanjutkan"
                    onClose={() =>
                        setConfirmation(null)
                    }
                    onConfirm={() => {
                        const date = confirmation.date;

                        setConfirmation(null);

                        setRequest({ date });
                    }}
                />
            )}
        </div>
    );
}