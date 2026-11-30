import { Head, Link } from '@inertiajs/react';

import {
    ReceiptText,
    Utensils,
    CupSoda,
    MapPin,
    ChefHat,
    CalendarClock,
    ClipboardList,
    ChartNoAxesCombined,
    Printer,
    ArrowUpRight,
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import { useAuthenticatedUser } from '@/Hooks/useAuth';

interface Metric {
    label: string;
    description: string;
    icon: LucideIcon;
}

const adminMetrics: Metric[] = [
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

const kitchenMetrics: Metric[] = [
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

function MetricCard({ metric }: { metric: Metric }) {
    const Icon = metric.icon;

    return (
        <article className="panel stat metric-card">
            <div className="stat-icon">
                <Icon size={21} strokeWidth={1.8} />
            </div>

            <span>{metric.label}</span>

            <strong>—</strong>

            <small>{metric.description}</small>
        </article>
    );
}

export default function Dashboard() {
    const user = useAuthenticatedUser();

    const isAdmin = user.role === 'admin';

    const metrics = isAdmin
        ? adminMetrics
        : kitchenMetrics;

    return (
        <KitchenLayout
            title={
                isAdmin
                    ? 'Operational Overview'
                    : 'Kitchen Overview'
            }
            subtitle={
                isAdmin
                    ? 'Pantau seluruh operasional Food & Beverage.'
                    : 'Kelola pesanan dan produksi kitchen.'
            }
        >
            <Head title="Dashboard" />

            <section className="workspace-hero">
                <div className="hero-copy">
                    <span className="hero-eyebrow">
                        WE HOTEL · INTERNAL SYSTEM
                    </span>

                    <h2>Selamat datang, {user.name}.</h2>

                    <p>
                        {isAdmin
                            ? 'Satu workspace untuk mengelola resto, kitchen, pencetakan, dan laporan.'
                            : 'Pantau pesanan masuk dan aktivitas kitchen dalam satu workspace.'}
                    </p>

                    <Link
                        href={
                            isAdmin
                                ? '/admin/foundation'
                                : '/kitchen/display'
                        }
                        className="gold-action"
                    >
                        {isAdmin
                            ? 'Fondasi Sistem'
                            : 'Kitchen Display'}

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
                <h2>Ringkasan operasional</h2>

                <span>Belum ada data operasional</span>
            </div>

            <div className="stats">
                {metrics.map((metric) => (
                    <MetricCard
                        key={metric.label}
                        metric={metric}
                    />
                ))}
            </div>

            <div className="dashboard-grid modern-dashboard-grid">
                <article className="panel">
                    <h2>
                        {isAdmin
                            ? 'Aktivitas operasional'
                            : 'Antrean pesanan kitchen'}
                    </h2>

                    <p>
                        {isAdmin
                            ? 'Ringkasan pemesanan dan pengeluaran.'
                            : 'Pesanan makanan yang dikirim dari resto.'}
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
                            modul transaksi diaktifkan.
                        </p>
                    </div>
                </article>

                <article className="panel">
                    <h2>
                        {isAdmin
                            ? 'Perangkat pencetakan'
                            : 'Sesi kerja kitchen'}
                    </h2>

                    <p>
                        {isAdmin
                            ? 'Monitoring koneksi perangkat.'
                            : 'Informasi petugas dan shift aktif.'}
                    </p>

                    {isAdmin ? (
                        <div className="device-list">
                            {[
                                'Printer Resto',
                                'Printer Kitchen',
                            ].map((name) => (
                                <div
                                    className="device-row"
                                    key={name}
                                >
                                    <div className="device-icon">
                                        <Printer size={20} />
                                    </div>

                                    <div>
                                        <strong>{name}</strong>

                                        <small>
                                            Belum dikonfigurasi
                                        </small>
                                    </div>

                                    <span
                                        className="device-dot"
                                        aria-hidden="true"
                                    />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="modern-empty">
                            <div className="empty-icon">
                                <CalendarClock
                                    size={30}
                                    strokeWidth={1.5}
                                />
                            </div>

                            <strong>
                                Modul shift belum tersedia
                            </strong>

                            <p>
                                Sesi dan petugas akan
                                terhubung setelah modul shift
                                selesai dibangun.
                            </p>
                        </div>
                    )}
                </article>
            </div>
        </KitchenLayout>
    );
}