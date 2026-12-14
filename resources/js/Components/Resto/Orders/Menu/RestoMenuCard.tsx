import {
    Utensils,
    CupSoda,
    Star,
    ChevronDown,
    ChefHat,
    Minus,
    Plus,
} from 'lucide-react';

import type {
    OrderMenuItem,
} from '@/types/order-menu';

interface Props {
    menu: OrderMenuItem;

    selected: boolean;
    quantity: number;
    canIncrease: boolean;

    onSelect: () => void;
    onIncrease: () => void;
    onDecrease: () => void;
}

export default function RestoMenuCard({
    menu,
    selected,
    quantity,
    canIncrease,
    onSelect,
    onIncrease,
    onDecrease,
}: Props) {
    const isFood =
        menu.item_type === 'food';

    const isKitchen =
        menu.station.code === 'KITCHEN';

    const Icon =
        isFood ? Utensils : CupSoda;

    return (
        <article
            className={`resto-menu-card ${quantity > 0
                    ? 'in-cart'
                    : ''
                } ${selected
                    ? 'selected'
                    : ''
                }`}
        >
            <button
                type="button"
                className="resto-menu-card-main"
                aria-expanded={selected}
                aria-controls={`menu-detail-${menu.id}`}
                onClick={onSelect}
            >
                <div className="resto-menu-card-top">
                    <div
                        className={`resto-menu-card-icon ${isFood ? 'food' : 'beverage'
                            }`}
                    >
                        <Icon size={25} />
                    </div>

                    {menu.is_favorite && (
                        <Star
                            size={17}
                            fill="currentColor"
                            className="resto-menu-star"
                            aria-label="Menu favorit"
                        />
                    )}
                </div>

                <div className="resto-menu-card-identity">
                    <span className="resto-menu-code">
                        {menu.code}
                    </span>

                    <h3>
                        {menu.name}
                    </h3>

                    <small>
                        {menu.group?.name
                            ?? menu.category.name}
                    </small>
                </div>

                <div className="resto-menu-card-bottom">
                    <span
                        className={`resto-menu-item-type ${isFood ? 'food' : 'beverage'
                            }`}
                    >
                        {isFood
                            ? 'Makanan'
                            : 'Minuman'}
                    </span>

                    <ChevronDown
                        size={17}
                        className={
                            selected
                                ? 'cart-detail-expanded'
                                : ''
                        }
                    />
                </div>
            </button>

            <div
                id={`menu-detail-${menu.id}`}
                className="resto-menu-card-detail"
                hidden={!selected}
            >
                <div>
                    <small>Kategori</small>

                    <strong>
                        {menu.category.name}
                    </strong>
                </div>

                <div>
                    <small>Kelompok</small>

                    <strong>
                        {menu.group?.name
                            ?? 'Tanpa kelompok'}
                    </strong>
                </div>

                <div className="resto-menu-station">
                    {isKitchen ? (
                        <ChefHat size={17} />
                    ) : (
                        <CupSoda size={17} />
                    )}

                    <span>
                        Dikerjakan oleh {menu.station.name}
                    </span>
                </div>
            </div>

            {/* Quantity Controls */}

            <div className="cart-menu-quantity">
                <span>
                    {quantity > 0
                        ? 'Dalam keranjang'
                        : 'Jumlah pesanan'}
                </span>

                <div className="cart-quantity-control">
                    <button
                        type="button"
                        aria-label={`Kurangi ${menu.name}`}
                        disabled={quantity <= 0}
                        onClick={onDecrease}
                    >
                        <Minus size={19} />
                    </button>

                    <strong aria-live="polite">
                        {quantity}
                    </strong>

                    <button
                        type="button"
                        aria-label={`Tambah ${menu.name}`}
                        disabled={!canIncrease}
                        onClick={onIncrease}
                    >
                        <Plus size={19} />
                    </button>
                </div>

                {!canIncrease && (
                    <small className="cart-limit-note">
                        Batas qty baris atau keranjang tercapai.
                    </small>
                )}
            </div>
        </article>
    );
}