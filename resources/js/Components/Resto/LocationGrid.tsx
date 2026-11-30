import { useMemo, useState } from 'react';

import {
    MapPin,
    Search,
    Armchair,
    BedDouble,
    Sofa,
    Sun,
} from 'lucide-react';

import type { RestoLocation } from '@/types/location';

interface LocationGridProps {
    locations: RestoLocation[];
}

function getLocationIcon(code: string) {
    switch (code.toUpperCase()) {
        case 'ROOM':
            return BedDouble;

        case 'TABLE':
            return Armchair;

        case 'SOFA':
            return Sofa;

        case 'BALKON':
            return Sun;

        default:
            return MapPin;
    }
}

export default function LocationGrid({
    locations,
}: LocationGridProps) {
    const [search, setSearch] =
        useState('');

    const [categoryId, setCategoryId] =
        useState<number | null>(null);

    const categories = useMemo(() => {
        const unique = new Map(
            locations.map((location) => [
                location.category.id,
                location.category,
            ])
        );

        return Array.from(unique.values())
            .sort((a, b) =>
                a.name.localeCompare(b.name)
            );
    }, [locations]);

    const filtered = useMemo(() => {
        const keyword = search
            .trim()
            .toLowerCase();

        return locations.filter((location) => {
            const matchesCategory =
                categoryId === null ||
                location.category.id === categoryId;

            const matchesSearch =
                location.code
                    .toLowerCase()
                    .includes(keyword) ||
                location.name
                    .toLowerCase()
                    .includes(keyword) ||
                location.category.name
                    .toLowerCase()
                    .includes(keyword);

            return (
                matchesCategory &&
                matchesSearch
            );
        });
    }, [locations, categoryId, search]);

    return (
        <article className="panel resto-location-panel">
            <div className="resto-location-heading">
                <div>
                    <h2>Lokasi pemesanan</h2>

                    <p>
                        {locations.length} lokasi terdaftar
                    </p>
                </div>

                <MapPin
                    size={22}
                    className="resto-location-mark"
                />
            </div>

            {locations.length === 0 ? (
                <div className="modern-empty">
                    <div className="empty-icon">
                        <MapPin size={30} />
                    </div>

                    <strong>
                        Belum ada lokasi aktif
                    </strong>

                    <p>
                        Lokasi akan muncul setelah
                        ditambahkan oleh administrator.
                    </p>
                </div>
            ) : (
                <>
                    <div className="master-search resto-location-search">
                        <Search size={19} />

                        <input
                            type="search"
                            value={search}
                            placeholder="Cari lokasi..."
                            aria-label="Cari lokasi pemesanan"
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <div className="resto-category-filters">
                        <button
                            type="button"
                            className={
                                categoryId === null
                                    ? 'active'
                                    : ''
                            }
                            onClick={() =>
                                setCategoryId(null)
                            }
                            aria-pressed={
                                categoryId === null
                            }
                        >
                            Semua
                        </button>

                        {categories.map((category) => (
                            <button
                                type="button"
                                key={category.id}
                                className={
                                    categoryId === category.id
                                        ? 'active'
                                        : ''
                                }
                                aria-pressed={
                                    categoryId === category.id
                                }
                                onClick={() =>
                                    setCategoryId(category.id)
                                }
                            >
                                {category.name}
                            </button>
                        ))}
                    </div>

                    {filtered.length > 0 ? (
                        <div className="resto-location-grid">
                            {filtered.map((location) => {
                                const Icon =
                                    getLocationIcon(
                                        location.category.code
                                    );

                                return (
                                    <article
                                        key={location.id}
                                        className="resto-location-card"
                                    >
                                        <div className="resto-location-icon">
                                            <Icon size={24} />
                                        </div>

                                        <strong>
                                            {location.code}
                                        </strong>

                                        <span>
                                            {location.name}
                                        </span>

                                        <small>
                                            {
                                                location.category
                                                    .name
                                            }
                                        </small>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="modern-empty">
                            <Search size={28} />

                            <strong>
                                Lokasi tidak ditemukan
                            </strong>

                            <p>
                                Coba kata kunci lainnya.
                            </p>
                        </div>
                    )}

                    <p className="resto-location-note">
                        Pemilihan lokasi untuk membuat
                        CO akan diaktifkan pada modul
                        Restaurant Ordering.
                    </p>
                </>
            )}
        </article>
    );
}