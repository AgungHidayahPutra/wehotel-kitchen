import { Head } from '@inertiajs/react';

import {
    ChefHat,
    ClipboardList,
    Flame,
    CircleCheck,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

const stages = [
    {
        label: 'Pesanan baru',
        icon: ClipboardList,
    },
    {
        label: 'Sedang dimasak',
        icon: Flame,
    },
    {
        label: 'Siap disajikan',
        icon: CircleCheck,
    },
];

export default function Display() {
    return (
        <KitchenLayout
            title="Kitchen Display"
            subtitle="Workspace penerimaan pesanan makanan dari resto."
        >
            <Head title="Kitchen Display" />

            <div className="kds-summary">
                {stages.map(({ label, icon: Icon }) => (
                    <article
                        className="panel stat metric-card"
                        key={label}
                    >
                        <div className="stat-icon">
                            <Icon size={23} />
                        </div>

                        <span>{label}</span>

                        <strong>—</strong>
                    </article>
                ))}
            </div>

            <article className="panel kds-empty-panel">
                <div className="modern-empty">
                    <div className="empty-icon">
                        <ChefHat
                            size={36}
                            strokeWidth={1.5}
                        />
                    </div>

                    <strong>
                        Kitchen Display belum diaktifkan
                    </strong>

                    <p>
                        Pesanan makanan akan muncul
                        secara otomatis setelah modul
                        Restaurant Ordering dan Kitchen
                        Display selesai dikembangkan.
                    </p>
                </div>
            </article>
        </KitchenLayout>
    );
}