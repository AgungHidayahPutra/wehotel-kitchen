import {
    Users,
    CircleCheck,
    UserRoundMinus,
    Building2,
} from 'lucide-react';

import type {
    PeopleMasterKind,
    PeopleSummary,
} from '@/types/people';

interface PeopleSummaryCardsProps {
    kind: PeopleMasterKind;
    summary: PeopleSummary;
}

export default function PeopleSummaryCards({
    kind,
    summary,
}: PeopleSummaryCardsProps) {
    const subject = kind === 'employees'
        ? 'Petugas'
        : 'Departemen';

    const cards = [
        {
            label: `Total ${subject}`,
            value: summary.total,
            icon:
                kind === 'employees'
                    ? Users
                    : Building2,
            variant: 'total',
        },

        {
            label: `${subject} Aktif`,
            value: summary.active,
            icon: CircleCheck,
            variant: 'active',
        },

        {
            label: `${subject} Nonaktif`,
            value: summary.inactive,
            icon: UserRoundMinus,
            variant: 'inactive',
        },
    ];

    return (
        <div className="people-summary-grid">
            {cards.map((card) => {
                const Icon = card.icon;

                return (
                    <article
                        key={card.label}
                        className="panel people-summary-card"
                    >
                        <div
                            className={
                                `people-summary-icon ${card.variant}`
                            }
                        >
                            <Icon size={23} />
                        </div>

                        <div>
                            <span>{card.label}</span>

                            <strong>{card.value}</strong>
                        </div>
                    </article>
                );
            })}
        </div>
    );
}