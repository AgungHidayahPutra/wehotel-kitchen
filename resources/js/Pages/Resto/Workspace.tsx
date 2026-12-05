import { Head, Link } from '@inertiajs/react';

import {
    Plus,
    MapPin,
    ReceiptText,
    History,
    LogOut,
    ArrowRight,
    Utensils,
    ShieldCheck,
} from 'lucide-react';

import RestoLayout from '@/Layouts/RestoLayout';

import type {
    RestoSection,
} from '@/Layouts/RestoLayout';

import LocationGrid from '@/Components/Resto/LocationGrid';

import { useAuthenticatedUser } from '@/Hooks/useAuth';

import type { RestoLocation } from '@/types/location';

interface WorkspaceProps {
    section: RestoSection;
    locations?: RestoLocation[];
}

const pageTitles: Record<RestoSection, string> = {
    home: 'Beranda Resto',
    orders: 'Pesanan Aktif',
    history: 'Riwayat CO',
    profile: 'Profil Saya',
};

export default function Workspace({
    section,
    locations = [],
}: WorkspaceProps) {
    const user = useAuthenticatedUser();

    return (
        <RestoLayout active={section}>
            <Head title={pageTitles[section]} />

            {/* BERANDA RESTO */}

            {section === 'home' && (
                <>
                    <section className="workspace-hero resto-hero">
                        <div className="hero-copy">
                            <span className="hero-eyebrow">
                                RESTAURANT WORKSPACE
                            </span>

                            <h2>Halo, {user.name}.</h2>

                            <p>
                                Siap melayani pesanan
                                tamu hari ini?
                            </p>
                        </div>

                        <Utensils
                            className="hero-mark"
                            size={115}
                            strokeWidth={0.9}
                            aria-hidden="true"
                        />
                    </section>

                    <Link
                        href="/resto/orders"
                        className="resto-main-action"
                    >
                        <div className="action-icon">
                            <Plus size={25} />
                        </div>

                        <div>
                            <strong>
                                Workspace Pesanan
                            </strong>

                            <small>
                                Kelola Captain Order tamu
                            </small>
                        </div>

                        <ArrowRight size={20} />
                    </Link>

                    <div className="resto-summary">
                        <article className="panel">
                            <ReceiptText size={21} />

                            <span>CO hari ini</span>

                            <strong>—</strong>
                        </article>

                        <article className="panel">
                            <MapPin size={21} />

                            <span>
                                Lokasi terdaftar
                            </span>

                            <strong>
                                {locations.length}
                            </strong>
                        </article>
                    </div>

                    <LocationGrid
                        locations={locations}
                    />
                </>
            )}

            {/* PESANAN AKTIF */}

            {section === 'orders' && (
                <>
                    <div className="mobile-page-heading">
                        <div className="eyebrow">
                            RESTAURANT OPERATIONS
                        </div>

                        <h1>Pesanan Aktif</h1>

                        <p>
                            Kelola CO dan pesanan tambahan.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="resto-main-action"
                        disabled
                    >
                        <div className="action-icon">
                            <Plus size={24} />
                        </div>

                        <div>
                            <strong>Buat CO Baru</strong>

                            <small>
                                Modul pemesanan belum aktif
                            </small>
                        </div>
                    </button>

                    <LocationGrid
                        locations={locations}
                    />
                </>
            )}

            {/* RIWAYAT CAPTAIN ORDER */}

            {section === 'history' && (
                <>
                    <div className="mobile-page-heading">
                        <div className="eyebrow">
                            ORDER MANAGEMENT
                        </div>

                        <h1>Riwayat CO</h1>

                        <p>
                            Lihat kembali pesanan
                            yang telah dicatat.
                        </p>
                    </div>

                    <article className="panel">
                        <div className="modern-empty">
                            <div className="empty-icon">
                                <History size={30} />
                            </div>

                            <strong>
                                Belum tersedia riwayat
                            </strong>

                            <p>
                                Riwayat akan muncul setelah
                                modul transaksi diaktifkan.
                            </p>
                        </div>
                    </article>
                </>
            )}

            {/* PROFIL PENGGUNA */}

            {section === 'profile' && (
                <>
                    <div className="mobile-page-heading">
                        <div className="eyebrow">
                            ACCOUNT SETTINGS
                        </div>

                        <h1>Profil Saya</h1>
                    </div>

                    <article className="panel resto-profile">
                        <div className="large-avatar">
                            {user.name
                                .charAt(0)
                                .toUpperCase()}
                        </div>

                        <h2>{user.name}</h2>

                        <span>Resto Staff</span>

                        <div className="profile-details">
                            <div>
                                <span>Username</span>

                                <strong>
                                    {user.username}
                                </strong>
                            </div>

                            <div>
                                <span>Akses</span>

                                <strong>
                                    Restaurant Operations
                                </strong>
                            </div>

                            <div>
                                <span>Shift Resto</span>

                                <strong>
                                    Tidak diperlukan
                                </strong>
                            </div>
                        </div>

                        <div className="security-note">
                            <ShieldCheck size={18} />

                            Identitas ini digunakan
                            sebagai pembuat CO.
                        </div>
                    </article>

                    {/* KEAMANAN AKUN */}

                    <Link
                        href="/account/security"
                        className="master-button secondary security-link resto-security-link"
                    >
                        <ShieldCheck size={18} />

                        Keamanan Akun
                    </Link>

                    {/* LOGOUT */}

                    <Link
                        href="/logout"
                        method="post"
                        as="button"
                        className="resto-logout"
                    >
                        <LogOut size={19} />

                        Keluar dari akun
                    </Link>
                </>
            )}
        </RestoLayout>
    );
}