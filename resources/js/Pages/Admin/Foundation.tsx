import { Head } from '@inertiajs/react';

import KitchenLayout from '@/Layouts/KitchenLayout';

export default function Foundation() {
    return (
        <KitchenLayout
            title="Fondasi Sistem"
            subtitle={
                'Halaman khusus administrator ' +
                'untuk verifikasi hak akses.'
            }
        >
            <Head title="Fondasi Sistem" />

            <article className="panel info-panel">
                <h2>
                    Akses administrator
                </h2>

                <p>
                    Route ini dilindungi middleware
                    role:admin. Kitchen Staff dan
                    Resto Staff tidak memiliki akses.
                </p>

                <hr />

                <p>
                    Master data, pengelolaan akun,
                    audit log dan konfigurasi lanjutan
                    akan ditambahkan pada tahap berikutnya.
                </p>

                <hr />

                <h2>
                    Frontend Architecture
                </h2>

                <p>
                    React, TypeScript, Inertia.js,
                    Tailwind CSS dan Vite.
                </p>
            </article>
        </KitchenLayout>
    );
}