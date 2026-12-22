import type {
    KitchenReleaseStatus,
} from '@/types/kitchen-orders';

const statusLabels: Record<KitchenReleaseStatus, string> = {
    pending: 'Belum Keluar',
    partial: 'Keluar Sebagian',
    released: 'Sudah Keluar',
};

export function FoodReleaseStatus({
    status,
}: {
    status: KitchenReleaseStatus;
}) {
    return (
        <span
            className={
                'kds-status kds-release-status '
                + `kds-release-status-${status}`
            }
        >
            {statusLabels[status] ?? 'Belum diketahui'}
        </span>
    );
}

interface ProgressProps {
    total: number;
    released: number;
    remaining: number;
    status: KitchenReleaseStatus;
}

export default function FoodReleaseProgress({
    total,
    released,
    remaining,
    status,
}: ProgressProps) {

    const percentage = total > 0
        ? Math.min(
            100,
            Math.max(0, (released / total) * 100),
        )
        : 0;

    return (
        <div className="kds-release-progress">
            <div className="kds-release-metrics">
                <div>
                    <span>Pesanan</span>
                    <strong>{total}</strong>
                </div>

                <div className="kds-release-done">
                    <span>Sudah keluar</span>
                    <strong>{released}</strong>
                </div>

                <div>
                    <span>Sisa</span>
                    <strong>{remaining}</strong>
                </div>
            </div>

            <div
                className="kds-release-track"
                role="progressbar"
                aria-label="Progres pengeluaran makanan"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(percentage)}
                aria-valuetext={`${released} dari ${total} porsi`}
            >
                <div
                    className={
                        'kds-release-fill '
                        + `kds-release-fill-${status}`
                    }
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    );
}
