import { useEffect, useRef } from 'react';

import type { FormEvent } from 'react';

import { useForm } from '@inertiajs/react';

import {
    X,
    Save,
    LoaderCircle,
    Info,
} from 'lucide-react';

import StatusSwitch from '@/Components/MasterData/StatusSwitch';

import { PEOPLE_LABELS } from '@/types/people';

import type {
    DepartmentOption,
    PeopleFormData,
    PeopleMasterKind,
    PeopleRecord,
} from '@/types/people';

interface PeopleFormProps {
    kind: PeopleMasterKind;
    record: PeopleRecord | null;
    departments: DepartmentOption[];
    onClose: () => void;
    onSuccess: (message: string) => void;
}

export default function PeopleForm({
    kind,
    record,
    departments,
    onClose,
    onSuccess,
}: PeopleFormProps) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const isEmployee = kind === 'employees';

    const subject = PEOPLE_LABELS[kind];

    const baseUrl = `/admin/people/${kind}`;

    const form = useForm<PeopleFormData>({
        code:
            record?.employee_code ??
            record?.code ??
            '',

        name: record?.name ?? '',

        department_id: String(
            record?.department_assignment
                ?.department_id ?? ''
        ),

        is_active: record?.is_active ?? true,
    });

    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, []);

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
                onSuccess(
                    `${subject} berhasil ${record
                        ? 'diperbarui'
                        : 'ditambahkan'
                    }.`
                );
            },
        };

        if (record) {
            form.put(
                `${baseUrl}/${record.id}`,
                options
            );

            return;
        }

        form.post(baseUrl, options);
    }

    return (
        <dialog
            ref={dialogRef}
            className="location-dialog"
            aria-labelledby="people-dialog-title"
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
                        HUMAN RESOURCES
                    </span>

                    <h2 id="people-dialog-title">
                        {record ? 'Edit' : 'Tambah'}{' '}
                        {subject}
                    </h2>

                    <p>
                        Lengkapi informasi berikut.
                    </p>
                </div>

                <button
                    type="button"
                    className="icon-btn"
                    onClick={onClose}
                    disabled={form.processing}
                    aria-label="Tutup form"
                >
                    <X size={21} />
                </button>
            </div>

            <form onSubmit={submit}>
                <div className="location-form-body">
                    <div className="master-field">
                        <label htmlFor="people-code">
                            Kode {subject.toLowerCase()}
                        </label>

                        <input
                            id="people-code"
                            value={form.data.code}
                            maxLength={30}
                            required
                            placeholder={
                                isEmployee
                                    ? 'Contoh: EMP003'
                                    : 'Contoh: KITCHEN'
                            }
                            onChange={(event) =>
                                form.setData(
                                    'code',
                                    event.target.value.toUpperCase()
                                )
                            }
                        />

                        <small className="master-hint">
                            Kode harus unik.
                        </small>

                        {form.errors.code && (
                            <small className="master-error">
                                {form.errors.code}
                            </small>
                        )}
                    </div>

                    <div className="master-field">
                        <label htmlFor="people-name">
                            {isEmployee
                                ? 'Nama lengkap'
                                : 'Nama departemen'}
                        </label>

                        <input
                            id="people-name"
                            value={form.data.name}
                            maxLength={
                                isEmployee ? 150 : 100
                            }
                            required
                            placeholder="Masukkan nama..."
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

                    {isEmployee && (
                        <div className="master-field">
                            <label htmlFor="people-department">
                                Departemen
                            </label>

                            <select
                                id="people-department"
                                value={
                                    form.data.department_id
                                }
                                onChange={(event) =>
                                    form.setData(
                                        'department_id',
                                        event.target.value
                                    )
                                }
                            >
                                <option value="">
                                    Tanpa departemen
                                </option>

                                {departments.map((item) => (
                                    <option
                                        key={item.id}
                                        value={item.id}
                                    >
                                        {item.name}

                                        {!item.is_active
                                            ? ' (Nonaktif)'
                                            : ''}
                                    </option>
                                ))}
                            </select>

                            {form.errors.department_id && (
                                <small className="master-error">
                                    {form.errors.department_id}
                                </small>
                            )}
                        </div>
                    )}

                    <StatusSwitch
                        label="Status aktif"
                        description={
                            isEmployee
                                ? 'Petugas aktif dapat digunakan dalam operasional.'
                                : 'Departemen aktif dapat digunakan untuk penempatan petugas.'
                        }
                        checked={form.data.is_active}
                        onChange={(value) =>
                            form.setData(
                                'is_active',
                                value
                            )
                        }
                        error={form.errors.is_active}
                        disabled={form.processing}
                    />

                    {isEmployee && (
                        <div className="people-form-note">
                            <Info size={18} />

                            <span>
                                Akun login dibuat secara
                                terpisah melalui modul
                                Manajemen Pengguna.
                                Menonaktifkan petugas
                                membatasi akses akun
                                Kitchen atau Resto terkait.
                            </span>
                        </div>
                    )}
                </div>

                <div className="location-dialog-footer">
                    <button
                        type="button"
                        className="master-button secondary"
                        onClick={onClose}
                        disabled={form.processing}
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
                            : `Simpan ${subject}`}
                    </button>
                </div>
            </form>
        </dialog>
    );
}