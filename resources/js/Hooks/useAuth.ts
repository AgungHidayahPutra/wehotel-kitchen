import { usePage } from '@inertiajs/react';

import type {
    AuthData,
    AuthUser,
    SharedPageProps,
} from '@/types';

export function useAuth(): AuthData {
    const { auth } = usePage<SharedPageProps>().props;

    return auth;
}

export function useAuthenticatedUser(): AuthUser {
    const { user } = useAuth();

    if (!user) {
        throw new Error(
            'Halaman ini membutuhkan pengguna yang terautentikasi.'
        );
    }

    return user;
}