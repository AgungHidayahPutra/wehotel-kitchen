import {
    Head,
    Link,
} from '@inertiajs/react';

import {
    Utensils,
    ChefHat,
    CalendarClock,
    ClipboardList,
    ChartNoAxesCombined,
    ArrowUpRight,
} from 'lucide-react';

import KitchenLayout
    from '@/Layouts/KitchenLayout';

import MetricCard
    from '@/Components/Dashboard/MetricCard';

import type {
    Metric,
} from '@/Components/Dashboard/MetricCard';

import {
    useAuthenticatedUser,
} from '@/Hooks/useAuth';

const metrics: Metric[] = [
    {
        label: 'Pesanan baru',
        description: 'Menunggu diproses',
        icon: ClipboardList,
    },
    {
        label: 'Sedang dimasak',
        description: 'Pesanan dalam proses',
        icon: ChefHat,
    },
    {
        label: 'Makanan keluar',
        description: 'Total porsi',
        icon: Utensils,
    },
    {
        label: 'Sesi shift',
        description: 'Sesi operasional aktif',
        icon: CalendarClock,
    },
];

export default function Dashboard() {
    const user = useAuthenticatedUser();

    return (
        <KitchenLayout
            title="Kitchen Overview"
            subtitle="Kelola pesanan dan produksi kitchen."
        >
            <Head title="Dashboard" />

            <section className="workspace-hero">
                <div className="hero-copy">
                    <span className="hero-eyebrow">
                        WE HOTEL · INTERNAL SYSTEM
                    </span>

                    <h2>
                        Selamat datang, {user.name}.
                    </h2>

                    <p>
                        Pantau pesanan masuk dan aktivitas
                        kitchen dalam satu workspace.
                    </p>

                    <Link
                        href="/kitchen/display"
                        className="gold-action"
                    >
                        Kitchen Display

                        <ArrowUpRight size={17} />
                    </Link>
                </div>

                <ChefHat
                    className="hero-mark"
                    size={150}
                    strokeWidth={0.8}
                    aria-hidden="true"
                />
            </section>

            <div className="section-heading">
                <h2>
                    Ringkasan operasional
                </h2>

                <span>
                    Belum ada data operasional
                </span>
            </div>

            <div className="stats">
                {metrics.map(metric => (
                    <MetricCard
                        key={metric.label}
                        metric={metric}
                    />
                ))}
            </div>

            <div className="dashboard-grid modern-dashboard-grid">
                <article className="panel">
                    <h2>
                        Antrean pesanan kitchen
                    </h2>

                    <p>
                        Pesanan makanan yang dikirim
                        dari resto.
                    </p>

                    <div className="modern-empty">
                        <div className="empty-icon">
                            <ChartNoAxesCombined
                                size={30}
                                strokeWidth={1.5}
                            />
                        </div>

                        <strong>
                            Belum tersedia data
                        </strong>

                        <p>
                            Informasi akan muncul setelah
                            integrasi Kitchen Display
                            selesai.
                        </p>
                    </div>
                </article>

                <article className="panel">
                    <h2>
                        Sesi kerja kitchen
                    </h2>

                    <p>
                        Informasi petugas dan shift aktif.
                    </p>

                    <div className="modern-empty">
                        <div className="empty-icon">
                            <CalendarClock
                                size={30}
                                strokeWidth={1.5}
                            />
                        </div>

                        <strong>
                            Sesi kerja belum terintegrasi
                        </strong>

                        <p>
                            Informasi sesi dan petugas
                            akan ditampilkan setelah
                            integrasi sesi kerja selesai.
                        </p>
                    </div>
                </article>
            </div>
        </KitchenLayout>
    );
}