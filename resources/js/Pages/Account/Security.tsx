import { Head } from '@inertiajs/react';

import {
    ShieldCheck,
    UserRound,
    LockKeyhole,
    MonitorSmartphone,
    KeyRound,
} from 'lucide-react';

import KitchenLayout from '@/Layouts/KitchenLayout';

import RestoLayout from '@/Layouts/RestoLayout';

import ChangePasswordForm from '@/Components/Security/ChangePasswordForm';

import { useAuthenticatedUser } from '@/Hooks/useAuth';

import { ACCOUNT_ROLES } from '@/types/users';

function SecurityContent() {
    const user = useAuthenticatedUser();

    return (
        <div className="security-page">
            <section className="master-overview">
                <div className="master-overview-icon">
                    <ShieldCheck size={29} />
                </div>

                <div className="master-overview-copy">
                    <span>ACCOUNT SECURITY</span>

                    <h2>Keamanan Akun</h2>

                    <p>
                        Lindungi akun dan akses
                        operasional Anda.
                    </p>
                </div>
            </section>

            <div className="security-layout">
                <ChangePasswordForm />

                <aside className="panel security-info-panel">
                    <div className="security-profile">
                        <div className="people-avatar">
                            {user.name
                                .charAt(0)
                                .toUpperCase()}
                        </div>

                        <div>
                            <strong>
                                {user.name}
                            </strong>

                            <small>
                                @{user.username}
                            </small>

                            <small>
                                {ACCOUNT_ROLES[user.role]}
                            </small>
                        </div>
                    </div>

                    <div className="security-info-list">
                        <div>
                            <UserRound size={20} />

                            <span>
                                Gunakan akun pribadi
                                untuk setiap pencatatan.
                            </span>
                        </div>

                        <div>
                            <LockKeyhole size={20} />

                            <span>
                                Password disimpan
                                menggunakan hashing.
                            </span>
                        </div>

                        <div>
                            <MonitorSmartphone size={20} />

                            <span>
                                Sesi login dicabut setelah
                                penggantian password.
                            </span>
                        </div>

                        <div>
                            <KeyRound size={20} />

                            <span>
                                Jangan membagikan
                                password kepada orang lain.
                            </span>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}

export default function Security() {
    const user = useAuthenticatedUser();

    if (user.role === 'resto_staff') {
        return (
            <RestoLayout active="profile">
                <Head title="Keamanan Akun" />

                <SecurityContent />
            </RestoLayout>
        );
    }

    return (
        <KitchenLayout
            title="Keamanan Akun"
            subtitle="Kelola password dan keamanan akses Anda."
        >
            <Head title="Keamanan Akun" />

            <SecurityContent />
        </KitchenLayout>
    );
}