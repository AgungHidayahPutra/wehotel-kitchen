import {
    Utensils,
    ReceiptText,
    ClipboardList,
} from 'lucide-react';

import type {
    KitchenFoodReleaseSummary,
} from '@/types/kitchen-food-releases';

interface Props {
    summary: KitchenFoodReleaseSummary;
}

function formatNumber(value: number): string {

    return new Intl.NumberFormat(
        'id-ID',
    ).format(value);
}

export default function FoodReleaseSummary({
    summary,
}: Props) {

    return (
        <div className="kfr-summary-grid">

            <article className="panel kfr-summary-card">
                <div className="kfr-summary-icon kfr-summary-icon-gold">
                    <Utensils size={24} />
                </div>

                <div>
                    <span>Total Makanan Keluar</span>

                    <strong>
                        {formatNumber(
                            summary.total_quantity,
                        )}
                    </strong>

                    <small>Porsi makanan</small>
                </div>
            </article>

            <article className="panel kfr-summary-card">
                <div className="kfr-summary-icon kfr-summary-icon-navy">
                    <ReceiptText size={24} />
                </div>

                <div>
                    <span>Captain Order</span>

                    <strong>
                        {formatNumber(
                            summary.order_count,
                        )}
                    </strong>

                    <small>CO tercatat</small>
                </div>
            </article>

            <article className="panel kfr-summary-card">
                <div className="kfr-summary-icon kfr-summary-icon-green">
                    <ClipboardList size={24} />
                </div>

                <div>
                    <span>Pengeluaran</span>

                    <strong>
                        {formatNumber(
                            summary.release_count,
                        )}
                    </strong>

                    <small>Catatan pengeluaran</small>
                </div>
            </article>

        </div>
    );
}