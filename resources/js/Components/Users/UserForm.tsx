import { useEffect, useRef } from 'react';

import type { FormEvent } from 'react';

import { useForm } from '@inertiajs/react';

import {
    X,
    Save,
    LoaderCircle,
    ShieldCheck,
} from 'lucide-react';

import StatusSwitch from '@/Components/MasterData/StatusSwitch';
import PasswordField from './PasswordField';

import { ACCOUNT_ROLES } from '@/types/users';

import type { UserRole } from '@/types';

import type {
    UserEmployee,
    UserFormData,
    UserRecord,
} from '@/types/users';

interface UserFormProps {
    record: UserRecord | null;
    employees: UserEmployee[];
    currentUserId: number;
    onClose: () => void;
}

export default function UserForm({
    record,
    employees,
    currentUserId,
    onClose,
}: UserFormProps) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const isSelf =
        record?.id === currentUserId;

    const form = useForm<UserFormData>({
        name: record?.name ?? '',
        username: record?.username ?? '',
        email: record?.email ?? '',
        role: record?.role ?? 'kitchen_staff',

        employee_id: String(
            record?.employee_id ?? ''
        ),

        is_active: record?.is_active ?? true,
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, []);

    function changeEmployee(value: string) {
        const employee = employees.find(
            (item) => String(item.id) === value
        );

        form.setData({
            ...form.data,
            employee_id: value,

            name: !record && employee
                ? employee.name
                : form.data.name,
        });
    }

    function submit(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        const options = {
            preserveScroll: true,

            onSuccess: () => {
                form.reset(
                    'password',
                    'password_confirmation'
                );

                onClose();
            },
        };

        if (record) {
            form.put(
                `/admin/users/${record.id}`,
                options
            );

            return;
        }

        form.post('/admin/users', options);
    }

    return (
        <dialog
            ref={dialogRef}
            className="location-dialog account-dialog"
            aria-labelledby="account-dialog-title"
            onCancel={(event) => {
                event.preventDefault();

                if (!form.processing) {
                    onClose();
                }
            }}
        >
            <div className="location-dialog-header">
                <div>
                    <span className="eyebrow">
                        ACCESS MANAGEMENT
                    </span>

                    <h2 id="account-dialog-title">
                        {record
                            ? 'Edit Akun'
                            : 'Tambah Akun'}
                    </h2>

                    <p>
                        Kelola identitas dan hak akses pengguna.
                    </p>
                </div>

                <button
                    type="button"
                    className="icon-btn"
                    disabled={form.processing}
                    onClick={onClose}
                    aria-label="Tutup form"
                >
                    <X size={21} />
                </button>
            </div>

            <form onSubmit={submit}>
                <fieldset
                    className="location-form-body"
                    disabled={form.processing}
                >
                    <div className="menu-form-grid">
                        <div className="master-field menu-field-full">
                            <label htmlFor="account-employee">
                                Petugas terkait
                            </label>

                            <select
                                id="account-employee"
                                value={form.data.employee_id}
                                required={
                                    form.data.role !== 'admin'
                                }
                                disabled={isSelf}
                                onChange={(event) =>
                                    changeEmployee(
                                        event.target.value
                                    )
                                }
                            >
                                <option value="">
                                    Pilih petugas
                                </option>

                                {employees.map((employee) => (
                                    <option
                                        key={employee.id}
                                        value={employee.id}
                                    >
                                        {employee.employee_code}
                                        {' — '}
                                        {employee.name}

                                        {employee.department_assignment?.department && (
                                            ` (${employee.department_assignment.department.name})`
                                        )}

                                        {!employee.is_active
                                            ? ' [Nonaktif]'
                                            : ''}
                                    </option>
                                ))}
                            </select>

                            <small className="master-hint">
                                Wajib untuk Kitchen Staff
                                dan Resto Staff.
                                Opsional untuk Admin.
                            </small>

                            {form.errors.employee_id && (
                                <small className="master-error">
                                    {form.errors.employee_id}
                                </small>
                            )}
                        </div>

                        <div className="master-field">
                            <label htmlFor="account-name">
                                Nama tampilan
                            </label>

                            <input
                                id="account-name"
                                value={form.data.name}
                                maxLength={150}
                                required
                                onChange={(event) =>
                                    form.setData(
                                        'name',
                                        event.target.value
                                    )
                                }
                            />

                            {form.errors.name && (
                                <small className="master-error">
                                    {form.errors.name}
                                </small>
                            )}
                        </div>

                        <div className="master-field">
                            <label htmlFor="account-username">
                                Username
                            </label>

                            <input
                                id="account-username"
                                value={form.data.username}
                                maxLength={100}
                                autoComplete="off"
                                required
                                placeholder="kitchen_andi"
                                onChange={(event) =>
                                    form.setData(
                                        'username',
                                        event.target.value.toLowerCase()
                                    )
                                }
                            />

                            {form.errors.username && (
                                <small className="master-error">
                                    {form.errors.username}
                                </small>
                            )}
                        </div>

                        <div className="master-field menu-field-full">
                            <label htmlFor="account-email">
                                Email
                            </label>

                            <input
                                id="account-email"
                                type="email"
                                value={form.data.email}
                                maxLength={255}
                                required
                                onChange={(event) =>
                                    form.setData(
                                        'email',
                                        event.target.value
                                    )
                                }
                            />

                            {form.errors.email && (
                                <small className="master-error">
                                    {form.errors.email}
                                </small>
                            )}
                        </div>

                        <div className="master-field menu-field-full">
                            <label htmlFor="account-role">
                                Role pengguna
                            </label>

                            <select
                                id="account-role"
                                value={form.data.role}
                                disabled={isSelf}
                                onChange={(event) =>
                                    form.setData(
                                        'role',
                                        event.target.value as UserRole
                                    )
                                }
                            >
                                {Object.entries(
                                    ACCOUNT_ROLES
                                ).map(([value, label]) => (
                                    <option
                                        key={value}
                                        value={value}
                                    >
                                        {label}
                                    </option>
                                ))}
                            </select>

                            {form.errors.role && (
                                <small className="master-error">
                                    {form.errors.role}
                                </small>
                            )}
                        </div>

                        {!record && (
                            <>
                                <PasswordField
                                    id="account-password"
                                    label="Password"
                                    value={form.data.password}
                                    error={form.errors.password}
                                    onChange={(value) =>
                                        form.setData(
                                            'password',
                                            value
                                        )
                                    }
                                />

                                <PasswordField
                                    id="account-confirm-password"
                                    label="Konfirmasi password"
                                    value={
                                        form.data.password_confirmation
                                    }
                                    error={
                                        form.errors.password_confirmation
                                    }
                                    onChange={(value) =>
                                        form.setData(
                                            'password_confirmation',
                                            value
                                        )
                                    }
                                />

                                <small className="master-hint menu-field-full">
                                    Password minimal 12 karakter
                                    dan maksimal 72 byte.
                                    Gunakan password unik.
                                </small>
                            </>
                        )}
                    </div>

                    <StatusSwitch
                        label="Status akun aktif"
                        description="Mengizinkan pengguna mengakses aplikasi."
                        checked={form.data.is_active}
                        disabled={isSelf || form.processing}
                        error={form.errors.is_active}
                        onChange={(value) =>
                            form.setData(
                                'is_active',
                                value
                            )
                        }
                    />

                    {isSelf && (
                        <div className="people-form-note">
                            <ShieldCheck size={19} />

                            <span>
                                Role dan status akun sendiri
                                dilindungi agar Anda tidak
                                kehilangan akses Admin.
                            </span>
                        </div>
                    )}

                    {form.errors.account && (
                        <div
                            className="account-error"
                            role="alert"
                        >
                            {form.errors.account}
                        </div>
                    )}
                </fieldset>

                <div className="location-dialog-footer">
                    <button
                        type="button"
                        className="master-button secondary"
                        disabled={form.processing}
                        onClick={onClose}
                    >
                        Batal
                    </button>

                    <button
                        type="submit"
                        className="master-button"
                        disabled={form.processing}
                    >
                        {form.processing ? (
                            <LoaderCircle
                                size={18}
                                className="master-spinner"
                            />
                        ) : (
                            <Save size={18} />
                        )}

                        {form.processing
                            ? 'Menyimpan...'
                            : 'Simpan Akun'}
                    </button>
                </div>
            </form>
        </dialog>
    );
}