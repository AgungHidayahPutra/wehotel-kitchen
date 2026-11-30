import { useEffect, useRef } from 'react';

import type { FormEvent } from 'react';

import { useForm } from '@inertiajs/react';

import {
    X,
    Save,
    LoaderCircle,
} from 'lucide-react';

import type {
    LocationCategory,
    LocationFormData,
    LocationMasterKind,
    LocationMasterRecord,
} from '@/types/location';

interface LocationFormProps {
    kind: LocationMasterKind;
    record: LocationMasterRecord | null;
    categories: LocationCategory[];
    onClose: () => void;
    onSuccess: (message: string) => void;
}

export default function LocationForm({
    kind,
    record,
    categories,
    onClose,
    onSuccess,
}: LocationFormProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    const isCategory = kind === 'categories';

    const baseUrl = isCategory
        ? '/admin/location-categories'
        : '/admin/locations';

    const subject = isCategory
        ? 'Kategori lokasi'
        : 'Lokasi';

    const form = useForm<LocationFormData>({
        code: record?.code ?? '',
        name: record?.name ?? '',
        location_category_id:
            record?.location_category_id
                ? String(record.location_category_id)
                : '',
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
                    `${subject} berhasil ${record ? 'diperbarui' : 'ditambahkan'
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
            aria-labelledby="location-dialog-title"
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
                        MASTER DATA
                    </span>

                    <h2 id="location-dialog-title">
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
                    disabled={form.processing}
                    onClick={onClose}
                    aria-label="Tutup form"
                >
                    <X size={21} />
                </button>
            </div>

            <form onSubmit={submit}>
                <div className="location-form-body">

                    {!isCategory && (
                        <div className="master-field">
                            <label htmlFor="category">
                                Kategori lokasi
                            </label>

                            <select
                                id="category"
                                value={
                                    form.data.location_category_id
                                }
                                onChange={(event) =>
                                    form.setData(
                                        'location_category_id',
                                        event.target.value
                                    )
                                }
                                required
                            >
                                <option value="">
                                    Pilih kategori
                                </option>

                                {categories.map((category) => (
                                    <option
                                        key={category.id}
                                        value={category.id}
                                    >
                                        {category.name}
                                        {!category.is_active
                                            ? ' (Nonaktif)'
                                            : ''}
                                    </option>
                                ))}
                            </select>

                            {form.errors.location_category_id && (
                                <small className="master-error">
                                    {
                                        form.errors
                                            .location_category_id
                                    }
                                </small>
                            )}
                        </div>
                    )}

                    <div className="master-field">
                        <label htmlFor="code">
                            Kode
                        </label>

                        <input
                            id="code"
                            value={form.data.code}
                            maxLength={30}
                            placeholder={
                                isCategory
                                    ? 'Contoh: TABLE'
                                    : 'Contoh: T6'
                            }
                            onChange={(event) =>
                                form.setData(
                                    'code',
                                    event.target.value
                                        .toUpperCase()
                                )
                            }
                            required
                        />

                        <small className="master-hint">
                            Gunakan huruf, angka,
                            tanda hubung atau underscore.
                        </small>

                        {form.errors.code && (
                            <small className="master-error">
                                {form.errors.code}
                            </small>
                        )}
                    </div>

                    <div className="master-field">
                        <label htmlFor="name">
                            Nama
                        </label>

                        <input
                            id="name"
                            value={form.data.name}
                            maxLength={isCategory ? 100 : 150}
                            placeholder={
                                isCategory
                                    ? 'Contoh: Table'
                                    : 'Contoh: Table 6'
                            }
                            onChange={(event) =>
                                form.setData(
                                    'name',
                                    event.target.value
                                )
                            }
                            required
                        />

                        {form.errors.name && (
                            <small className="master-error">
                                {form.errors.name}
                            </small>
                        )}
                    </div>

                    <label className="master-status-control">
                        <div>
                            <strong>Status aktif</strong>

                            <small>
                                Data aktif dapat digunakan
                                dalam operasional.
                            </small>
                        </div>

                        <input
                            type="checkbox"
                            className="master-switch"
                            checked={form.data.is_active}
                            onChange={(event) =>
                                form.setData(
                                    'is_active',
                                    event.target.checked
                                )
                            }
                        />
                    </label>

                    {form.errors.is_active && (
                        <small className="master-error">
                            {form.errors.is_active}
                        </small>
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
                            : 'Simpan'}
                    </button>
                </div>
            </form>
        </dialog>
    );
}