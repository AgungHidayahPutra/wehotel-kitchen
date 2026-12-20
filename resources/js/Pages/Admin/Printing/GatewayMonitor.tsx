import {
    Activity,
    AlertCircle,
    Clock3,
    Monitor,
    Printer,
    Server,
    Wifi,
    WifiOff,
} from 'lucide-react';

/*
|--------------------------------------------------------------------------
| Types
|--------------------------------------------------------------------------
*/

export interface GatewayInfo {
    gateway_id: string;

    destination: 'resto' | 'kitchen';

    status:
    | 'online'
    | 'offline'
    | 'never_connected';

    driver_mode: string | null;

    printer_name: string | null;

    claim_enabled: boolean;

    last_seen_at: string | null;

    seconds_ago: number | null;

    printer_status:
    | 'not_required'
    | 'not_verified';
}

export interface GatewayMonitoringData {
    online_timeout_seconds: number;

    generated_at: string;

    gateways: GatewayInfo[];
}

interface Props {
    data: GatewayMonitoringData | null;

    stale?: boolean;
}

/*
|--------------------------------------------------------------------------
| Format Helpers
|--------------------------------------------------------------------------
*/

function formatLastSeen(value: number | null): string {

    if (value === null) {
        return 'Belum pernah terhubung';
    }

    if (value < 5) {
        return 'Baru saja';
    }

    if (value < 60) {
        return `${value} detik lalu`;
    }

    if (value < 3600) {

        return `${Math.floor(value / 60)} menit lalu`;
    }

    if (value < 86400) {

        return `${Math.floor(value / 3600)} jam lalu`;
    }

    return `${Math.floor(value / 86400)} hari lalu`;
}

function formatDateTime(value: string | null): string {

    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return new Intl.DateTimeFormat(
        'id-ID',
        {
            timeZone: 'Asia/Jakarta',

            day: '2-digit',
            month: '2-digit',
            year: 'numeric',

            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',

            hour12: false,
        }
    ).format(date) + ' WIB';
}

function formatDriver(value: string | null): string {

    switch (value) {

        case 'simulation':
            return 'Simulation';

        case 'windows':
            return 'Windows Printer';

        case 'escpos_usb':
            return 'ESC/POS USB';

        case 'escpos_lan':
            return 'ESC/POS LAN';

        default:
            return value || '—';
    }
}

/*
|--------------------------------------------------------------------------
| Gateway Status
|--------------------------------------------------------------------------
*/

function GatewayStatus({
    status,
}: {
    status: GatewayInfo['status'];
}) {

    if (status === 'online') {

        return (
            <span className="pm-status pm-status--green">

                <span className="pm-status-dot" />

                Online

            </span>
        );
    }

    if (status === 'offline') {

        return (
            <span className="pm-status pm-status--red">

                <span className="pm-status-dot" />

                Offline

            </span>
        );
    }

    return (
        <span className="pm-status pm-status--neutral">

            <span className="pm-status-dot" />

            Belum Terhubung

        </span>
    );
}

/*
|--------------------------------------------------------------------------
| Gateway Card
|--------------------------------------------------------------------------
*/

function GatewayCard({
    gateway,
}: {
    gateway: GatewayInfo;
}) {

    const isOnline =
        gateway.status === 'online';

    const isSimulation =
        gateway.driver_mode === 'simulation';

    const connectionLabel =
        gateway.status === 'never_connected'
            ? 'Belum pernah menerima heartbeat.'
            : isOnline
                ? 'Heartbeat diterima dari gateway.'
                : 'Tidak ada heartbeat terbaru.';

    return (
        <article className="pm-gateway-card">

            {/* Gateway Header */}

            <div className="pm-gateway-header">

                <div className="pm-gateway-identity">

                    <div
                        className={
                            `pm-gateway-icon ${isOnline
                                ? 'pm-gateway-icon--online'
                                : gateway.status === 'offline'
                                    ? 'pm-gateway-icon--offline'
                                    : 'pm-gateway-icon--neutral'
                            }`
                        }
                    >
                        <Monitor size={25} />
                    </div>

                    <div>

                        <h4>
                            {gateway.gateway_id}
                        </h4>

                        <p>
                            Gateway {gateway.destination.toUpperCase()}
                        </p>

                    </div>

                </div>

                <GatewayStatus
                    status={gateway.status}
                />

            </div>

            {/* Connection Information */}

            <div className="pm-gateway-connection">

                {isOnline
                    ? <Wifi size={18} />
                    : <WifiOff size={18} />
                }

                <div>

                    <strong>
                        {formatLastSeen(
                            gateway.seconds_ago
                        )}
                    </strong>

                    <p>{connectionLabel}</p>

                </div>

            </div>

            {/* Gateway Information */}

            <dl className="pm-gateway-fields">

                <div>

                    <dt>
                        <Server size={15} />

                        Driver Terkonfigurasi
                    </dt>

                    <dd>
                        {formatDriver(
                            gateway.driver_mode
                        )}
                    </dd>

                </div>

                <div>

                    <dt>
                        <Printer size={15} />

                        Printer Terkonfigurasi
                    </dt>

                    <dd>
                        {isSimulation
                            ? 'Tidak diperlukan'
                            : gateway.printer_name ||
                            'Belum dikonfigurasi'
                        }
                    </dd>

                </div>

                <div>

                    <dt>
                        <Activity size={15} />

                        Izin Claim
                    </dt>

                    <dd>

                        {gateway.claim_enabled ? (

                            <span className="pm-status pm-status--green">

                                Diaktifkan

                            </span>

                        ) : (

                            <span className="pm-status pm-status--amber">

                                Standby

                            </span>

                        )}

                    </dd>

                </div>

                <div>

                    <dt>
                        <Printer size={15} />

                        Kesehatan Printer
                    </dt>

                    <dd>

                        {gateway.printer_status === 'not_required'
                            ? 'Mode simulasi'
                            : 'Belum diverifikasi'
                        }

                    </dd>

                </div>

            </dl>

            {/* Last Heartbeat */}

            <div className="pm-gateway-footer">

                <Clock3 size={16} />

                <div>

                    <span>
                        Last Heartbeat
                    </span>

                    <strong>
                        {formatDateTime(
                            gateway.last_seen_at
                        )}
                    </strong>

                </div>

            </div>

        </article>
    );
}

/*
|--------------------------------------------------------------------------
| Gateway Monitor
|--------------------------------------------------------------------------
*/

export default function GatewayMonitor({
    data,
    stale = false,
}: Props) {

    const gateways = data?.gateways ?? [];

    const onlineCount = gateways.filter(
        (gateway) => gateway.status === 'online'
    ).length;

    return (
        <section className="pm-panel">

            <div className="pm-panel-header">

                <div className="pm-panel-title">

                    <div className="pm-panel-icon">

                        <Server size={20} />

                    </div>

                    <div>

                        <h3>Gateway Monitoring</h3>

                        <p>
                            Monitoring koneksi gateway Resto
                            dan Kitchen
                        </p>

                    </div>

                </div>

                <span className="pm-record-count">

                    {data
                        ? `${onlineCount} / ${gateways.length} Online`
                        : '—'
                    }

                </span>

            </div>

            {stale && (

                <div
                    className="pm-gateway-stale"
                    role="alert"
                >

                    <AlertCircle size={18} />

                    Data monitoring belum berhasil diperbarui.
                    Status yang ditampilkan mungkin sudah berubah.

                </div>

            )}

            {!data ? (

                <div className="pm-empty">

                    <Server size={40} />

                    <h4>
                        Data gateway belum tersedia
                    </h4>

                    <p>
                        Silakan perbarui data dashboard.
                    </p>

                </div>

            ) : gateways.length === 0 ? (

                <div className="pm-empty">

                    <Monitor size={40} />

                    <h4>Belum ada gateway</h4>

                    <p>
                        Gateway belum dikonfigurasi
                        pada server.
                    </p>

                </div>

            ) : (

                <div className="pm-gateway-grid">

                    {gateways.map((gateway) => (

                        <GatewayCard
                            key={gateway.gateway_id}
                            gateway={gateway}
                        />

                    ))}

                </div>

            )}

            <div className="pm-gateway-information">

                <AlertCircle size={17} />

                <div>

                    <p>

                        Status Online berdasarkan heartbeat
                        terakhir dalam{' '}

                        {data?.online_timeout_seconds ?? 120}

                        {' '}detik.

                        {' '}

                        Status koneksi tidak menjamin
                        printer fisik siap mencetak.

                    </p>

                    {data && (

                        <small>

                            Data monitoring diperbarui:{' '}

                            {formatDateTime(
                                data.generated_at
                            )}

                        </small>

                    )}

                </div>

            </div>

        </section>
    );
}