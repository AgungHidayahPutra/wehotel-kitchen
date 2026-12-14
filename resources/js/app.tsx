import '../css/app.css';
import '../css/workspace.css';
import '../css/resto-responsive.css';
import '../css/master-data.css';
import '../css/resto-locations.css';
import '../css/master-menu.css';
import '../css/people-master.css';
import '../css/user-management.css';
import '../css/account-security.css';
import '../css/shift-management.css';
import '../css/kitchen-roster.css';
import '../css/resto-orders.css';
import '../css/resto-menu.css';
import '../css/resto-cart.css';
import '../css/resto-checkout.css';
import '../css/resto-session-detail.css';

import { createRoot } from 'react-dom/client';

import {
    createInertiaApp,
    type ResolvedComponent,
} from '@inertiajs/react';

const pages = import.meta.glob<ResolvedComponent>(
    './Pages/**/*.tsx',
    {
        import: 'default',
    },
);

createInertiaApp({
    title: (title) => {
        return title
            ? `${title} | WE KITCHEN`
            : 'WE KITCHEN';
    },

    resolve: (name) => {
        const path = `./Pages/${name}.tsx`;

        const page = pages[path];

        if (!page) {
            throw new Error(
                `Halaman Inertia tidak ditemukan: ${path}`
            );
        }

        return page();
    },

    setup({ el, App, props }) {
        createRoot(el).render(
            <App {...props} />
        );
    },

    progress: {
        color: '#B38C4D',
        showSpinner: false,
    },
});