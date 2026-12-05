import { useState } from 'react';

import type { FormEvent } from 'react';

import { Info } from 'lucide-react';

import ShiftStatusSwitch from './ShiftStatusSwitch';

import ShiftDialog from './ShiftDialog';

import type {
    ShiftSettingRow,
} from '@/types/shift-settings';

interface Props {
    row: ShiftSettingRow;
    editing: boolean;
    codeLocked: boolean;
    onClose: () => void;
    onSave: (row: ShiftSettingRow) => string | void;
}

export default function ShiftSettingForm({
    row,
    editing,
    codeLocked,
    onClose,
    onSave,
}: Props) {
    const [data, setData] = useState(row);

    const [error, setError] = useState('');

    function update<K extends keyof ShiftSettingRow>(
        field: K,
        value: ShiftSettingRow[K],
    ) {
        setData(current => ({
            ...current,
            [field]: value,
        }));

        setError('');
    }

    function submit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        const code = data.code.trim().toUpperCase();

        const name = data.name.trim();

        if (!name || !/^[A-Z0-9_-]+$/.test(code)) {
            setError(
                'Isi nama dan kode shift yang valid.',
            );

            return;
        }

        if (
            data.enabled
            && (
                !data.start_time
                || !data.end_time
            )
        ) {
            setError(
                'Jam masuk dan pulang wajib diisi.',
            );

            return;
        }

        if (
            data.enabled
            && data.start_time === data.end_time
        ) {
            setError(
                'Jam masuk dan pulang tidak boleh sama.',
            );

            return;
        }

        const message = onSave({
            ...data,
            code,
            name,
        });

        if (message) {
            setError(message);
        }
    }

    return (
        <ShiftDialog
            title={editing ? 'Edit Shift' : 'Tambah Shift'}
            description="Atur identitas dan jam kerja shift."
            processing={false}
            submitLabel="Terapkan"
            onClose={onClose}
            onSubmit={submit}
        >
            <div className="master-field">
                <label htmlFor="setting-shift-name">
                    Nama shift
                </label>

                <input
                    id="setting-shift-name"
                    required
                    maxLength={100}
                    value={data.name}
                    placeholder="Contoh: Middle"
                    onChange={event =>
                        update('name', event.target.value)
                    }
                />
            </div>

            <div className="master-field">
                <label htmlFor="setting-shift-code">
                    Kode shift
                </label>

                <input
                    id="setting-shift-code"
                    required
                    maxLength={30}
                    readOnly={codeLocked}
                    value={data.code}
                    placeholder="Contoh: MIDDLE"
                    onChange={event =>
                        update(
                            'code',
                            event.target.value.toUpperCase(),
                        )
                    }
                />

                {codeLocked && (
                    <small className="master-hint">
                        Kode sudah digunakan dalam riwayat
                        sehingga tidak dapat diubah.
                    </small>
                )}
            </div>

            <ShiftStatusSwitch
                label="Aktif dalam jadwal baru"
                description={
                    data.enabled
                        ? 'Shift akan digunakan dalam konfigurasi berikutnya.'
                        : 'Shift tidak digunakan dalam konfigurasi berikutnya.'
                }
                checked={data.enabled}
                onChange={value =>
                    update('enabled', value)
                }
            />

            <div className="shift-form-grid">
                <div className="master-field">
                    <label htmlFor="setting-shift-start">
                        Jam masuk
                    </label>

                    <input
                        id="setting-shift-start"
                        type="time"
                        required={data.enabled}
                        disabled={!data.enabled}
                        value={data.start_time}
                        onChange={event =>
                            update(
                                'start_time',
                                event.target.value,
                            )
                        }
                    />
                </div>

                <div className="master-field">
                    <label htmlFor="setting-shift-end">
                        Jam pulang
                    </label>

                    <input
                        id="setting-shift-end"
                        type="time"
                        required={data.enabled}
                        disabled={!data.enabled}
                        value={data.end_time}
                        onChange={event =>
                            update(
                                'end_time',
                                event.target.value,
                            )
                        }
                    />
                </div>
            </div>

            {data.enabled
                && data.start_time
                && data.end_time
                && data.end_time < data.start_time
                && (
                    <small className="shift-next-day">
                        Jam pulang berada pada hari berikutnya.
                    </small>
                )}

            <div className="master-field">
                <label htmlFor="setting-shift-type">
                    Jenis shift
                </label>

                <select
                    id="setting-shift-type"
                    disabled={!data.enabled}
                    value={
                        data.is_reporting
                            ? 'main'
                            : 'additional'
                    }
                    onChange={event =>
                        update(
                            'is_reporting',
                            event.target.value === 'main',
                        )
                    }
                >
                    <option value="main">
                        Shift utama (pelaporan)
                    </option>

                    <option value="additional">
                        Shift tambahan
                    </option>
                </select>

                <small className="master-hint">
                    Shift utama digunakan dalam rekap
                    pengeluaran makanan. Shift tambahan
                    dapat bertumpang tindih dengan shift utama.
                </small>
            </div>

            <div className="people-form-note">
                <Info size={18} />

                <span>
                    Tombol Terapkan hanya memasukkan perubahan
                    ke daftar pengaturan. Tekan Simpan Pengaturan
                    Shift pada halaman utama untuk menyimpannya
                    ke database.
                </span>
            </div>

            {error && (
                <div className="account-error" role="alert">
                    {error}
                </div>
            )}
        </ShiftDialog>
    );
}