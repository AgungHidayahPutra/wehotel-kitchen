import { Head } from '@inertiajs/react';

import {
    Utensils,
    ReceiptText,
    CalendarClock,
    ChartNoAxesCombined,
    CheckCircle2,
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import { useAuthenticatedUser } from '@/Hooks/useAuth';

interface DashboardCard {
    name: string;
    description: string;
    icon: LucideIcon;
}

const cards: DashboardCard[] = [
    {
        name: 'Total Qty',
        description: 'Porsi makanan',
        icon: Utensils,
    },
    {
        name: 'Total CO',
        description: 'Nomor pesanan',
        icon: ReceiptText,
    },
    {
        name: 'Menu terpopuler',
        description: 'Belum ada transaksi',
        icon: ChartNoAxesCombined,
    },
    {
        name: 'Sesi aktif',
        description: 'Sesi pelaporan',
        icon: CalendarClock,
    },
];

export default function Dashboard() {
    const user = useAuthenticatedUser();

    return (
        <KitchenLayout
            title="Kitchen Overview"
            subtitle={
                `Selamat datang, ${user.name}. ` +
                'Pantau operasional kitchen WE HOTEL.'
            }
        >
            <Head title="Dashboard" />

            <div className="notice">
                <CheckCircle2 size={21} />

                <div>
                    <strong>
                        Fondasi aplikasi siap digunakan
                    </strong>

                    <p>
                        Login dan pembagian akses tersedia.
                        Data operasional akan diaktifkan
                        pada tahap berikutnya.
                    </p>
                </div>
            </div>

            <div className="stats">
                {cards.map((card) => {
                    const Icon = card.icon;

                    return (
                        <article
                            className="panel stat"
                            key={card.name}
                        >
                            <div className="stat-icon">
                                <Icon size={22} />
                            </div>

                            <span>
                                {card.name}
                            </span>

                            <strong>—</strong>

                            <small>
                                {card.description}
                            </small>
                        </article>
                    );
                })}
            </div>

            <div className="dashboard-grid">
                <article className="panel empty">
                    <h2>
                        Tren pengeluaran makanan
                    </h2>

                    <p>
                        Total porsi berdasarkan
                        tanggal operasional
                    </p>

                    <div className="empty-center">
                        <ChartNoAxesCombined
                            size={38}
                            strokeWidth={1.2}
                        />

                        <strong>
                            Belum tersedia
                        </strong>

                        <small>
                            Grafik aktif setelah
                            modul transaksi selesai.
                        </small>
                    </div>
                </article>

                <article className="panel empty">
                    <h2>
                        Sesi shift
                    </h2>

                    <p>
                        Morning, Middle, Evening, Night
                    </p>

                    <div className="empty-center">
                        <CalendarClock
                            size={38}
                            strokeWidth={1.2}
                        />

                        <strong>
                            Belum tersedia
                        </strong>

                        <small>
                            Pengaturan shift tersedia
                            di tahap master data.
                        </small>
                    </div>
                </article>
            </div>
        </KitchenLayout>
    );
}