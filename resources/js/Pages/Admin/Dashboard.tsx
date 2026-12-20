import {
    Head,
    Link,
} from '@inertiajs/react';

import {
    ReceiptText,
    Utensils,
    CupSoda,
    MapPin,
    ChefHat,
    ChartNoAxesCombined,
    Printer,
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
        label: 'Total CO',
        description: 'Pesanan tercatat',
        icon: ReceiptText,
    },
    {
        label: 'Makanan',
        description: 'Qty makanan keluar',
        icon: Utensils,
    },
    {
        label: 'Minuman',
        description: 'Qty minuman',
        icon: CupSoda,
    },
    {
        label: 'Lokasi aktif',
        description: 'Sesi pesanan',
        icon: MapPin,
    },
];

export default function Dashboard() {
    const user = useAuthenticatedUser();

    return (
        <KitchenLayout
            title="Operational Overview"
            subtitle="Pantau seluruh operasional Food & Beverage."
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
                        Satu workspace untuk mengelola
                        resto, kitchen, pencetakan,
                        dan laporan.
                    </p>

                    <Link
                        href="/admin/foundation"
                        className="gold-action"
                    >
                        Fondasi Sistem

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
                        Aktivitas operasional
                    </h2>

                    <p>
                        Ringkasan pemesanan dan
                        pengeluaran.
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
                            Ringkasan transaksi akan
                            ditampilkan setelah integrasi
                            dashboard selesai.
                        </p>
                    </div>
                </article>

                <article className="panel">
                    <h2>
                        Perangkat pencetakan
                    </h2>

                    <p>
                        Monitoring koneksi perangkat.
                    </p>

                    <div className="device-list">
                        {[
                            'Printer Resto',
                            'Printer Kitchen',
                        ].map(name => (
                            <div
                                className="device-row"
                                key={name}
                            >
                                <div className="device-icon">
                                    <Printer size={20} />
                                </div>

                                <div>
                                    <strong>
                                        {name}
                                    </strong>

                                    <small>
                                        Lihat Manajemen Printer
                                    </small>
                                </div>

                                <span
                                    className="device-dot"
                                    aria-hidden="true"
                                />
                            </div>
                        ))}
                    </div>
                </article>
            </div>
        </KitchenLayout>
    );
}