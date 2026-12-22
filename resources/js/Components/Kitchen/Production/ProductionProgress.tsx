import type {
    KitchenProductionQuantities,
    KitchenProductionStatus,
} from '@/types/kitchen-production';

export const PRODUCTION_STATUS_LABELS:
    Record<KitchenProductionStatus, string> = {

    pending: 'Belum Keluar',

    partial: 'Keluar Sebagian',

    completed: 'Selesai',

    completed_with_cancellation:
        'Selesai dengan Pembatalan',

    cancelled: 'Dibatalkan',
};

export function ProductionStatusBadge({
    status,
}: {
    status: KitchenProductionStatus;
}) {
    return (
        <span
            className={`kph-status kph-status--${status}`}
        >
            {PRODUCTION_STATUS_LABELS[status]}
        </span>
    );
}

export function ProductionProgress({
    progress,
}: {
    progress: KitchenProductionQuantities;
}) {

    const total = progress.total_quantity;

    const releasedPercent = total > 0
        ? Math.min(
            100,
            progress.released_quantity / total * 100,
        )
        : 0;

    const cancelledPercent = total > 0
        ? Math.min(
            100 - releasedPercent,
            progress.cancelled_quantity / total * 100,
        )
        : 0;

    return (
        <div className="kph-progress">

            <div className="kph-quantity-grid">

                <div>
                    <small>Pesanan</small>
                    <strong>
                        {progress.total_quantity}
                    </strong>
                </div>

                <div className="kph-quantity-released">
                    <small>Keluar</small>
                    <strong>
                        {progress.released_quantity}
                    </strong>
                </div>

                <div className="kph-quantity-cancelled">
                    <small>Batal</small>
                    <strong>
                        {progress.cancelled_quantity}
                    </strong>
                </div>

                <div>
                    <small>Sisa</small>
                    <strong>
                        {progress.remaining_quantity}
                    </strong>
                </div>

            </div>

            <div
                className="kph-progress-track"
                aria-hidden="true"
            >
                <div
                    className="kph-progress-released"
                    style={{
                        width: `${releasedPercent}%`,
                    }}
                />

                <div
                    className="kph-progress-cancelled"
                    style={{
                        width: `${cancelledPercent}%`,
                    }}
                />
            </div>

        </div>
    );
}