import {
    AlertCircle,
    CalendarClock,
    RefreshCw,
    Users,
} from 'lucide-react';

import { useEffect, useState } from 'react';

import '../../../../css/kitchen-recording-context.css';

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

interface WorkingShift {
    window_id: number;
    shift_id: number;
    shift_code: string;
    shift_name: string;
}

interface ScheduledEmployee {
    employee_id: number;
    employee_code: string;
    employee_name: string;
    working_shifts: WorkingShift[];
}

interface RecordingContext {
    recorded_at: string;
    timezone: string;

    operational_date: string;

    reporting_shift: {
        shift_id: number;
        shift_code: string;
        shift_name: string;
        starts_at: string;
        ends_at: string;
        schedule_version_id: number;
        schedule_window_id: number;
    };

    working_shifts: WorkingShift[];

    roster: {
        id: number | null;
        revision: number | null;

        status:
        | 'ready'
        | 'missing'
        | 'requires_review';
    };

    scheduled_employees: ScheduledEmployee[];

    recorder: {
        user_id: number;
        username: string;
        employee_id: number;
        employee_code: string;
        employee_name: string;
        is_scheduled: boolean | null;
    };

    warnings: string[];
}

interface RecordingContextResponse {
    context?: RecordingContext;
    message?: string;

    errors?: {
        shift?: string[];
    };
}

/*
|--------------------------------------------------------------------------
| Formatting
|--------------------------------------------------------------------------
*/

function formatOperationalDate(
    value: string
): string {
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
    }).format(
        new Date(`${value}T00:00:00+07:00`)
    );
}

function formatTime(value: string): string {
    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: 'Asia/Jakarta',
    }).format(new Date(value));
}

const rosterLabels = {
    ready: 'Roster tersedia',
    missing: 'Roster belum tersedia',
    requires_review: 'Roster perlu diperiksa',
};

/*
|--------------------------------------------------------------------------
| Recording Context Panel
|--------------------------------------------------------------------------
*/

export default function RecordingContextPanel() {
    const [context, setContext] =
        useState<RecordingContext | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [refreshKey, setRefreshKey] =
        useState(0);

    /*
    |--------------------------------------------------------------------------
    | Fetch Current Recording Context
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        let active = true;

        let controller: AbortController | null =
            null;

        async function loadContext() {
            controller?.abort();

            const requestController =
                new AbortController();

            controller = requestController;

            setLoading(true);

            try {
                const response = await fetch(
                    '/kitchen/recording-context',
                    {
                        method: 'GET',

                        credentials: 'same-origin',

                        cache: 'no-store',

                        signal: requestController.signal,

                        headers: {
                            Accept: 'application/json',
                        },
                    }
                );

                const payload: RecordingContextResponse | null =
                    await response.json().catch(() => null);

                if (!response.ok) {
                    throw new Error(
                        payload?.errors?.shift?.[0]
                        ?? payload?.message
                        ?? 'Informasi shift tidak dapat dimuat.'
                    );
                }

                if (!payload?.context) {
                    throw new Error(
                        'Data shift tidak tersedia.'
                    );
                }

                if (
                    active
                    && !requestController.signal.aborted
                ) {
                    setContext(payload.context);

                    setError(null);
                }
            } catch (exception) {
                if (
                    !active
                    || requestController.signal.aborted
                ) {
                    return;
                }

                setContext(null);

                setError(
                    exception instanceof Error
                        ? exception.message
                        : 'Gagal memuat informasi shift.'
                );
            } finally {
                if (
                    active
                    && !requestController.signal.aborted
                ) {
                    setLoading(false);
                }
            }
        }

        void loadContext();

        /*
         * Refresh shift information automatically.
         */

        const timer = window.setInterval(
            () => void loadContext(),
            30_000
        );

        const handleFocus = () => {
            void loadContext();
        };

        window.addEventListener(
            'focus',
            handleFocus
        );

        return () => {
            active = false;

            controller?.abort();

            window.clearInterval(timer);

            window.removeEventListener(
                'focus',
                handleFocus
            );
        };
    }, [refreshKey]);

    /*
    |--------------------------------------------------------------------------
    | Render Panel
    |--------------------------------------------------------------------------
    */

    return (
        <section
            className="panel kitchen-recording-context"
            aria-busy={loading}
        >
            <div className="krc-header">
                <div className="krc-heading">
                    <div className="krc-icon">
                        <CalendarClock size={23} />
                    </div>

                    <div>
                        <span className="krc-caption">
                            Shift pelaporan saat ini
                        </span>

                        <h2>
                            {
                                context
                                    ?.reporting_shift
                                    .shift_name
                                ?? 'Informasi Shift'
                            }
                        </h2>
                    </div>
                </div>

                <div className="krc-actions">
                    {context && (
                        <span
                            className={
                                'krc-roster-status '
                                + `krc-${context.roster.status}`
                            }
                        >
                            {
                                rosterLabels[
                                context.roster.status
                                ]
                            }
                        </span>
                    )}

                    <button
                        type="button"
                        className="krc-refresh"
                        title="Perbarui informasi shift"
                        aria-label="Perbarui informasi shift"
                        disabled={loading}
                        onClick={() =>
                            setRefreshKey(
                                (previous) => previous + 1
                            )
                        }
                    >
                        <RefreshCw
                            size={18}
                            className={
                                loading
                                    ? 'krc-spinning'
                                    : undefined
                            }
                        />
                    </button>
                </div>
            </div>

            {!context && !error && (
                <div className="krc-message">
                    Memuat informasi shift...
                </div>
            )}

            {error && (
                <div
                    className="krc-warning"
                    role="alert"
                >
                    <AlertCircle size={19} />

                    <span>{error}</span>
                </div>
            )}

            {context && (
                <>
                    <div className="krc-details">
                        <div>
                            <span>
                                Tanggal operasional
                            </span>

                            <strong>
                                {
                                    formatOperationalDate(
                                        context.operational_date
                                    )
                                }
                            </strong>
                        </div>

                        <div>
                            <span>Jadwal shift</span>

                            <strong>
                                {
                                    formatTime(
                                        context
                                            .reporting_shift
                                            .starts_at
                                    )
                                }

                                {' – '}

                                {
                                    formatTime(
                                        context
                                            .reporting_shift
                                            .ends_at
                                    )
                                }

                                {' WIB'}
                            </strong>
                        </div>

                        <div>
                            <span>Petugas pencatat</span>

                            <strong>
                                {
                                    context.recorder
                                        .employee_name
                                }
                            </strong>
                        </div>
                    </div>

                    <div className="krc-employees">
                        <div className="krc-section-heading">
                            <Users size={18} />

                            <h3>Petugas terjadwal</h3>
                        </div>

                        {context.scheduled_employees
                            .length > 0 ? (
                            <div className="krc-employee-list">
                                {
                                    context.scheduled_employees
                                        .map((employee) => (
                                            <div
                                                className="krc-employee"
                                                key={
                                                    employee.employee_id
                                                }
                                            >
                                                <strong>
                                                    {
                                                        employee.employee_name
                                                    }
                                                </strong>

                                                <small>
                                                    {
                                                        employee.working_shifts
                                                            .map(
                                                                (shift) =>
                                                                    shift.shift_name
                                                            )
                                                            .join(', ')
                                                    }
                                                </small>
                                            </div>
                                        ))
                                }
                            </div>
                        ) : (
                            <p className="krc-message">
                                Belum ada petugas terjadwal.
                            </p>
                        )}
                    </div>

                    {context.warnings.length > 0 && (
                        <div className="krc-warning">
                            <AlertCircle size={19} />

                            <ul>
                                {context.warnings.map(
                                    (warning) => (
                                        <li key={warning}>
                                            {warning}
                                        </li>
                                    )
                                )}
                            </ul>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}