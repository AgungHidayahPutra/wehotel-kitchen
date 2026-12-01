import { useEffect, useRef } from 'react';

import type { FormEvent } from 'react';

import { useForm } from '@inertiajs/react';

import {
    X,
    Save,
    LoaderCircle,
} from 'lucide-react';

import StatusSwitch from './StatusSwitch';

import {
    MENU_MASTER_LABELS,
} from '@/types/menu';

import type {
    MenuFormData,
    MenuGroupOption,
    MenuMasterKind,
    MenuMasterRecord,
    MenuOption,
    MenuItemType,
} from '@/types/menu';

interface MenuFormProps {
    kind: MenuMasterKind;
    record: MenuMasterRecord | null;
    categories: MenuOption[];
    groups: MenuGroupOption[];
    stations: MenuOption[];
    onClose: () => void;
    onSuccess: (message: string) => void;
}

export default function MenuForm({
    kind,
    record,
    categories,
    groups,
    stations,
    onClose,
    onSuccess,
}: MenuFormProps) {
    const dialogRef =
        useRef<HTMLDialogElement>(null);

    const isItem = kind === 'items';
    const isGroup = kind === 'groups';
    const isStation = kind === 'stations';

    const baseUrl = `/admin/menu-master/${kind}`;

    const subject = MENU_MASTER_LABELS[kind];

    const form = useForm<MenuFormData>({
        code: record?.code ?? '',

        name: record?.name ?? '',

        menu_category_id: String(
            record?.menu_category_id ?? ''
        ),

        menu_group_id: String(
            record?.menu_group_id ?? ''
        ),

        preparation_station_id: String(
            record?.preparation_station_id ?? ''
        ),

        item_type: record?.item_type ?? 'food',

        is_available: record?.is_available ?? true,

        is_favorite: record?.is_favorite ?? false,

        is_active: record?.is_active ?? true,

        aliases: record?.aliases
            ?.map((item) => item.alias)
            .join('\n') ?? '',
    });

    const availableGroups = groups.filter(
        (group) =>
            String(group.menu_category_id) ===
            form.data.menu_category_id
    );

    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, []);

    function changeCategory(value: string) {
        form.setData({
            ...form.data,
            menu_category_id: value,
            menu_group_id: '',
        });
    }

    function changeType(value: MenuItemType) {
        const defaultCode = value === 'food'
            ? 'KITCHEN'
            : 'RESTO';

        const recommendedStation = stations.find(
            (station) =>
                station.code === defaultCode &&
                station.is_active
        );

        form.setData({
            ...form.data,

            item_type: value,

            preparation_station_id:
                recommendedStation
                    ? String(recommendedStation.id)
                    : '',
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
                onSuccess(
                    record
                        ? 'Data berhasil diperbarui.'
                        : 'Data berhasil ditambahkan.'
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
            className="location-dialog menu-dialog"
            aria-labelledby="menu-dialog-title"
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
                        FOOD & BEVERAGE
                    </span>

                    <h2 id="menu-dialog-title">
                        {record ? 'Edit' : 'Tambah'}{' '}
                        {isItem ? 'Menu' : subject}
                    </h2>

                    <p>
                        Lengkapi informasi master data.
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

                    <div className="menu-form-grid">
                        <div className="master-field">
                            <label htmlFor="menu-code">
                                Kode
                            </label>

                            <input
                                id="menu-code"
                                value={form.data.code}
                                readOnly={isStation}
                                maxLength={isItem ? 50 : 30}
                                onChange={(event) =>
                                    form.setData(
                                        'code',
                                        event.target.value.toUpperCase()
                                    )
                                }
                                required
                                placeholder={
                                    isItem ? 'FD001' : 'MAIN'
                                }
                            />

                            {isStation && (
                                <small className="master-hint">
                                    Kode internal sistem.
                                </small>
                            )}

                            {form.errors.code && (
                                <small className="master-error">
                                    {form.errors.code}
                                </small>
                            )}
                        </div>

                        {isItem && (
                            <div className="master-field">
                                <label htmlFor="menu-type">
                                    Jenis menu
                                </label>

                                <select
                                    id="menu-type"
                                    value={form.data.item_type}
                                    onChange={(event) =>
                                        changeType(
                                            event.target.value as MenuItemType
                                        )
                                    }
                                >
                                    <option value="food">
                                        Makanan
                                    </option>

                                    <option value="beverage">
                                        Minuman
                                    </option>
                                </select>

                                {form.errors.item_type && (
                                    <small className="master-error">
                                        {form.errors.item_type}
                                    </small>
                                )}
                            </div>
                        )}

                        <div className="master-field menu-field-full">
                            <label htmlFor="menu-name">
                                Nama
                            </label>

                            <input
                                id="menu-name"
                                value={form.data.name}
                                maxLength={isItem ? 150 : 100}
                                onChange={(event) =>
                                    form.setData(
                                        'name',
                                        event.target.value
                                    )
                                }
                                required
                                placeholder="Masukkan nama..."
                            />

                            {form.errors.name && (
                                <small className="master-error">
                                    {form.errors.name}
                                </small>
                            )}
                        </div>

                        {(isItem || isGroup) && (
                            <div className="master-field">
                                <label htmlFor="menu-category">
                                    Kategori
                                </label>

                                <select
                                    id="menu-category"
                                    value={
                                        form.data.menu_category_id
                                    }
                                    onChange={(event) =>
                                        changeCategory(
                                            event.target.value
                                        )
                                    }
                                    required
                                >
                                    <option value="">
                                        Pilih kategori
                                    </option>

                                    {categories.map((item) => (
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

                                {form.errors.menu_category_id && (
                                    <small className="master-error">
                                        {form.errors.menu_category_id}
                                    </small>
                                )}
                            </div>
                        )}

                        {isItem && (
                            <>
                                <div className="master-field">
                                    <label htmlFor="menu-group">
                                        Kelompok
                                    </label>

                                    <select
                                        id="menu-group"
                                        value={
                                            form.data.menu_group_id
                                        }
                                        disabled={
                                            !form.data.menu_category_id
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'menu_group_id',
                                                event.target.value
                                            )
                                        }
                                    >
                                        <option value="">
                                            Tanpa kelompok
                                        </option>

                                        {availableGroups.map((item) => (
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

                                    {form.errors.menu_group_id && (
                                        <small className="master-error">
                                            {form.errors.menu_group_id}
                                        </small>
                                    )}
                                </div>

                                <div className="master-field menu-field-full">
                                    <label htmlFor="menu-station">
                                        Tujuan produksi
                                    </label>

                                    <select
                                        id="menu-station"
                                        value={
                                            form.data.preparation_station_id
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'preparation_station_id',
                                                event.target.value
                                            )
                                        }
                                        required
                                    >
                                        <option value="">
                                            Pilih tujuan produksi
                                        </option>

                                        {stations.map((item) => (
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

                                    <small className="master-hint">
                                        Menentukan tempat pesanan diproses.
                                        Printer Resto tetap menerima seluruh CO.
                                    </small>

                                    {form.errors.preparation_station_id && (
                                        <small className="master-error">
                                            {
                                                form.errors
                                                    .preparation_station_id
                                            }
                                        </small>
                                    )}
                                </div>

                                <div className="master-field menu-field-full">
                                    <label htmlFor="menu-aliases">
                                        Alias pencarian
                                    </label>

                                    <textarea
                                        id="menu-aliases"
                                        rows={4}
                                        maxLength={2500}
                                        value={form.data.aliases}
                                        onChange={(event) =>
                                            form.setData(
                                                'aliases',
                                                event.target.value
                                            )
                                        }
                                        placeholder={
                                            'Nasgor\nNasgor Seafood'
                                        }
                                    />

                                    <small className="master-hint">
                                        Pisahkan alias dengan baris baru
                                        atau koma. Maksimal 20 alias.
                                    </small>

                                    {form.errors.aliases && (
                                        <small className="master-error">
                                            {form.errors.aliases}
                                        </small>
                                    )}
                                </div>
                            </>
                        )}
                    </div>

                    {isItem && (
                        <>
                            <StatusSwitch
                                label="Menu tersedia"
                                description="Nonaktifkan sementara apabila bahan habis."
                                checked={form.data.is_available}
                                error={form.errors.is_available}
                                onChange={(value) =>
                                    form.setData(
                                        'is_available',
                                        value
                                    )
                                }
                            />

                            <StatusSwitch
                                label="Menu favorit"
                                description="Prioritaskan dalam katalog pemesanan."
                                checked={form.data.is_favorite}
                                error={form.errors.is_favorite}
                                onChange={(value) =>
                                    form.setData(
                                        'is_favorite',
                                        value
                                    )
                                }
                            />
                        </>
                    )}

                    <StatusSwitch
                        label="Status aktif"
                        description="Data aktif dapat digunakan untuk operasional."
                        checked={form.data.is_active}
                        error={form.errors.is_active}
                        onChange={(value) =>
                            form.setData(
                                'is_active',
                                value
                            )
                        }
                    />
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