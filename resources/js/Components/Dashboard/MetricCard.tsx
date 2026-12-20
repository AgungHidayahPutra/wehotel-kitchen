import type { LucideIcon } from 'lucide-react';

export interface Metric {
    label: string;
    description: string;
    icon: LucideIcon;
}

interface Props {
    metric: Metric;
}

export default function MetricCard({
    metric,
}: Props) {
    const Icon = metric.icon;

    return (
        <article className="panel stat metric-card">
            <div className="stat-icon">
                <Icon
                    size={21}
                    strokeWidth={1.8}
                />
            </div>

            <span>
                {metric.label}
            </span>

            <strong>—</strong>

            <small>
                {metric.description}
            </small>
        </article>
    );
}