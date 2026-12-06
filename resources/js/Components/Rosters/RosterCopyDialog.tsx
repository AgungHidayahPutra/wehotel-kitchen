import {
    useEffect,
    useState,
} from 'react';

import {
    CalendarDays,
    ArrowDown,
    AlertCircle,
    CircleCheck,
    LoaderCircle,
    Users,
} from 'lucide-react';

import ShiftDialog
    from '@/Components/Shifts/ShiftDialog';

import {
    getRoster,
} from '@/Services/rosterApi';

import {
    moveDate,
    formatRosterDate,
    orderedWindows,
    rosterValidationError,
} from '@/utils/roster';

import {
    buildRosterCopy,
} from '@/utils/rosterCopy';

import {
    windowStart,
    windowEnd,
    crossesMidnight,
} from '@/utils/shiftTime';

import type {
    RosterData,
    RosterSelection,
} from '@/types/roster';

interface Props {
    target: RosterData;

    existingRows: RosterSelection[];

    onClose: () => void;

    onApply: (
        rows: RosterSelection[]
    ) => void;
}

export default function RosterCopyDialog({
    target,
    existingRows,
    onClose,
    onApply,
}: Props) {
    const [sourceDate, setSourceDate] =
        useState(
            moveDate(
                target.operational_date,
                -1,
            ),
        );

    const [source, setSource] =
        useState<RosterData | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState('');

    const [acknowledged, setAcknowledged] =
        useState(false);

    useEffect(() => {
        const controller =
            new AbortController();

        setSource(null);
        setError('');
        setAcknowledged(false);

        if (!sourceDate) {
            setLoading(false);

            return;
        }

        if (
            sourceDate === target.operational_date
        ) {
            setError(
                'Tanggal sumber dan tujuan tidak boleh sama.',
            );

            setLoading(false);

            return;
        }

        setLoading(true);

        getRoster(
            sourceDate,
            controller.signal,
        )
            .then(result => {
                if (!controller.signal.aborted) {
                    setSource(result);
                }
            })
            .catch((exception: unknown) => {
                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Gagal memuat jadwal sumber.',
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();

    }, [
        sourceDate,
        target.operational_date,
    ]);

    const schedule = target.schedule;

    const matchingSource =
        source?.operational_date === sourceDate
            ? source
            : null;

    const preview = matchingSource?.roster
        ? buildRosterCopy(
            matchingSource,
            target,
        )
        : null;

    const conflict = preview
        ? rosterValidationError(
            target,
            preview.rows,
        )
        : null;

    const uniqueEmployees = new Set(
        preview?.rows.map(
            row => row.employee_id,
        ) ?? [],
    ).size;

    const requiresAcknowledgement =
        existingRows.length > 0
        || (preview?.skipped.length ?? 0) > 0;

    const canApply = Boolean(
        target.can_edit
        && schedule
        && matchingSource
        && !loading
        && !error
        && preview
        && preview.rows.length > 0
        && (
            !requiresAcknowledgement
            || acknowledged
        ),
    );

    return (
        <ShiftDialog
            title="Salin Jadwal Petugas"
            description="Salin penempatan petugas dari tanggal lain."
            submitLabel="Terapkan Salinan"
            wide
            onClose={onClose}
            onSubmit={
                canApply
                    ? event => {
                        event.preventDefault();

                        if (preview) {
                            onApply(
                                preview.rows,
                            );
                        }
                    }
                    : undefined
            }
        >
            <div className="roster-copy-dates">
                <div className="master-field">
                    <label htmlFor="roster-copy-source">
                        Tanggal sumber
                    </label>

                    <input
                        id="roster-copy-source"
                        type="date"
                        value={sourceDate}
                        onChange={event => {
                            setSourceDate(
                                event.target.value,
                            );

                            setAcknowledged(false);
                            setSource(null);
                            setError('');
                        }}
                    />

                    <small className="master-hint">
                        Pilih tanggal yang sudah memiliki
                        jadwal petugas tersimpan.
                    </small>
                </div>

                <div className="roster-copy-arrow">
                    <ArrowDown size={21} />
                </div>

                <div className="roster-copy-target">
                    <CalendarDays size={23} />

                    <div>
                        <small>Tanggal tujuan</small>

                        <strong>
                            {formatRosterDate(
                                target.operational_date,
                            )}
                        </strong>
                    </div>
                </div>
            </div>

            {loading && (
                <div className="roster-loading">
                    <LoaderCircle
                        size={24}
                        className="master-spinner"
                    />

                    Memuat jadwal sumber...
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

            {!loading
                && matchingSource
                && !matchingSource.roster
                && (
                    <div className="modern-empty">
                        <div className="empty-icon">
                            <CalendarDays size={28} />
                        </div>

                        <strong>
                            Belum ada jadwal tersimpan
                        </strong>

                        <p>
                            Pilih tanggal sumber lain
                            yang sudah memiliki
                            penempatan petugas.
                        </p>
                    </div>
                )}

            {!loading
                && preview
                && schedule
                && (
                    <>
                        <div className="roster-copy-heading">
                            <h3>Preview Jadwal Tujuan</h3>

                            <p>
                                Jam kerja mengikuti
                                konfigurasi tanggal tujuan.
                            </p>
                        </div>

                        {matchingSource?.requires_review && (
                            <div className="roster-warning">
                                <AlertCircle size={18} />

                                Jadwal sumber pernah mengalami
                                perubahan konfigurasi. Salinan
                                menggunakan penempatan yang
                                terakhir tersimpan.
                            </div>
                        )}

                        <div className="roster-copy-summary">
                            <Users size={21} />

                            <div>
                                <strong>
                                    {uniqueEmployees} petugas
                                </strong>

                                <small>
                                    {preview.rows.length}
                                    {' penempatan dapat disalin'}
                                </small>
                            </div>
                        </div>

                        <div className="roster-copy-list">
                            {orderedWindows(
                                schedule,
                            ).map(window => {
                                const employees =
                                    preview.rows.filter(
                                        row =>
                                            row.window_id
                                            === window.id,
                                    );

                                return (
                                    <div
                                        key={window.id}
                                        className="roster-copy-row"
                                    >
                                        <div className="roster-copy-row-main">
                                            <strong>
                                                {window.shift_name}
                                            </strong>

                                            <small>
                                                {windowStart(
                                                    schedule,
                                                    window,
                                                )}

                                                {' – '}

                                                {windowEnd(
                                                    schedule,
                                                    window,
                                                )}

                                                {crossesMidnight(
                                                    schedule,
                                                    window,
                                                )
                                                    ? ' (+1)'
                                                    : ''}
                                            </small>

                                            <p>
                                                {employees.length
                                                    ? employees
                                                        .map(
                                                            employee =>
                                                                employee.employee_name,
                                                        )
                                                        .join(', ')
                                                    : 'Belum ada petugas'}
                                            </p>
                                        </div>

                                        <span>
                                            {employees.length}
                                            {' petugas'}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        {!preview.rows.length && (
                            <div className="roster-warning">
                                <AlertCircle size={18} />

                                Tidak ada penempatan yang
                                dapat disalin dari jadwal
                                sumber ini.
                            </div>
                        )}

                        {preview.skipped.length > 0 && (
                            <div className="roster-copy-skipped">
                                <strong>
                                    Penempatan yang tidak
                                    dapat disalin
                                </strong>

                                {preview.skipped.map(
                                    item => (
                                        <div
                                            key={
                                                item.assignmentId
                                            }
                                            className="roster-copy-skipped-item"
                                        >
                                            <strong>
                                                {item.employeeName}
                                                {' · '}
                                                {item.shiftName}
                                            </strong>

                                            <small>
                                                {item.reason}
                                            </small>
                                        </div>
                                    ),
                                )}
                            </div>
                        )}

                        {conflict && (
                            <div className="roster-warning">
                                <AlertCircle size={18} />

                                <div>
                                    <strong>
                                        Salinan perlu diperiksa
                                    </strong>

                                    <p>{conflict}</p>

                                    <p>
                                        Anda dapat menerapkan
                                        salinan sementara,
                                        tetapi penempatan
                                        harus diperbaiki
                                        sebelum disimpan.
                                    </p>
                                </div>
                            </div>
                        )}

                        {existingRows.length > 0 && (
                            <div className="roster-warning">
                                <AlertCircle size={18} />

                                Daftar penempatan petugas
                                yang sedang diedit pada
                                tanggal tujuan akan diganti
                                dengan hasil salinan.
                            </div>
                        )}

                        {requiresAcknowledgement && (
                            <label className="roster-review-check">
                                <input
                                    type="checkbox"
                                    checked={acknowledged}
                                    onChange={event =>
                                        setAcknowledged(
                                            event.target.checked,
                                        )
                                    }
                                />

                                Saya sudah memeriksa hasil
                                salinan dan memahami
                                perubahan penempatan
                                petugas.
                            </label>
                        )}

                        <div className="roster-copy-note">
                            <CircleCheck size={18} />

                            <span>
                                Salinan belum disimpan
                                ke database. Anda masih
                                dapat mengubahnya setelah
                                menekan Terapkan Salinan.
                            </span>
                        </div>
                    </>
                )}
        </ShiftDialog>
    );
}