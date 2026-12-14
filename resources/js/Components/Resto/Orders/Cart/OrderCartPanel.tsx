import {
    useState,
} from 'react';

import {
    ShoppingCart,
    Utensils,
    CupSoda,
    Minus,
    Plus,
    Trash2,
    ReceiptText,
    ChefHat,
    MessageSquare,
    AlertCircle,
} from 'lucide-react';

import ClearCartDialog from './ClearCartDialog';

import type {
    OrderCart,
} from '@/Hooks/useOrderCart';

import {
    MAX_CART_LINES,
    MAX_LINE_QUANTITY,
    MAX_ORDER_NOTES,
} from '@/types/order-cart';

interface Props {
    cart: OrderCart;
}

export default function OrderCartPanel({
    cart,
}: Props) {
    const [confirmClear, setConfirmClear] =
        useState(false);

    const hasDraft =
        cart.lineCount > 0
        || cart.draft.notes !== '';

    const canAddLine =
        cart.lineCount < MAX_CART_LINES;

    function handleClear() {
        cart.clearCart();

        setConfirmClear(false);
    }

    return (
        <section
            id="resto-order-cart"
            className="order-panel resto-cart-panel"
        >
            <div className="order-panel-heading">
                <div>
                    <span className="order-eyebrow">
                        LANGKAH 4
                    </span>

                    <h2>Keranjang Pesanan</h2>

                    <p>
                        Periksa jumlah menu dan
                        catatan pesanan tamu.
                    </p>
                </div>

                <button
                    type="button"
                    className="order-button secondary cart-clear-button"
                    disabled={!hasDraft}
                    onClick={() =>
                        setConfirmClear(true)
                    }
                >
                    <Trash2 size={17} />

                    Kosongkan Keranjang
                </button>
            </div>

            <div className="cart-line-counter">
                <ShoppingCart size={18} />

                {cart.lineCount} / {MAX_CART_LINES}
                {' baris pesanan'}
            </div>

            {!canAddLine && (
                <div className="order-notice warning">
                    <AlertCircle size={19} />

                    Maksimal 100 baris menu
                    dalam satu Captain Order.
                </div>
            )}

            {cart.lineCount === 0 ? (
                <div className="order-empty">
                    <ShoppingCart size={34} />

                    <strong>
                        Keranjang masih kosong
                    </strong>

                    <p>
                        Tekan tombol tambah pada card
                        menu untuk mulai menyusun pesanan.
                    </p>
                </div>
            ) : (
                <div className="cart-items">
                    {cart.draft.lines.map((line, index) => {
                        const isFood =
                            line.menu.item_type === 'food';

                        const Icon =
                            isFood ? Utensils : CupSoda;

                        return (
                            <article
                                key={line.id}
                                className="cart-item"
                            >
                                <div className="cart-item-top">
                                    <div
                                        className={`resto-menu-card-icon ${isFood
                                            ? 'food'
                                            : 'beverage'
                                            }`}
                                    >
                                        <Icon size={22} />
                                    </div>

                                    <div className="cart-item-identity">
                                        <small>
                                            Baris {index + 1}
                                            {' · '}
                                            {line.menu.code}
                                        </small>

                                        <h3>
                                            {line.menu.name}
                                        </h3>

                                        <span>
                                            Dikerjakan oleh{' '}
                                            {line.menu.station_name}
                                        </span>
                                    </div>

                                    <div className="cart-item-actions">
                                        <div className="cart-quantity-control">
                                            <button
                                                type="button"
                                                aria-label={`Kurangi ${line.menu.name} baris ${index + 1}`}
                                                disabled={
                                                    line.quantity <= 1
                                                }
                                                onClick={() =>
                                                    cart.setQuantity(
                                                        line.id,
                                                        line.quantity - 1,
                                                    )
                                                }
                                            >
                                                <Minus size={17} />
                                            </button>

                                            <strong>
                                                {line.quantity}
                                            </strong>

                                            <button
                                                type="button"
                                                aria-label={`Tambah ${line.menu.name} baris ${index + 1}`}
                                                disabled={
                                                    line.quantity
                                                    >= MAX_LINE_QUANTITY
                                                }
                                                onClick={() =>
                                                    cart.setQuantity(
                                                        line.id,
                                                        line.quantity + 1,
                                                    )
                                                }
                                            >
                                                <Plus size={17} />
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            className="cart-remove-button"
                                            aria-label={`Hapus ${line.menu.name} baris ${index + 1}`}
                                            onClick={() =>
                                                cart.removeLine(line.id)
                                            }
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>

                                <div className="cart-note-field">
                                    <label
                                        htmlFor={`cart-note-${line.id}`}
                                    >
                                        <MessageSquare size={15} />

                                        Catatan menu (opsional)
                                    </label>

                                    <textarea
                                        id={`cart-note-${line.id}`}
                                        rows={2}
                                        maxLength={MAX_ORDER_NOTES}
                                        value={line.notes}
                                        placeholder="Contoh: 1 tidak pedas, 1 pedas, 1 biasa..."
                                        onChange={event =>
                                            cart.setLineNotes(
                                                line.id,
                                                event.target.value,
                                            )
                                        }
                                    />

                                    <div className="cart-note-footer">
                                        <button
                                            type="button"
                                            className="cart-variant-button"
                                            disabled={!canAddLine}
                                            onClick={() =>
                                                cart.addVariant(line.id)
                                            }
                                        >
                                            <Plus size={15} />

                                            Tambah baris berbeda (opsional)
                                        </button>

                                        <small>
                                            {line.notes.length}
                                            {' / '}
                                            {MAX_ORDER_NOTES}
                                        </small>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* General Order Notes */}

            <div className="cart-note-field cart-general-notes">
                <label htmlFor="cart-general-notes">
                    <MessageSquare size={17} />

                    Catatan umum pesanan
                </label>

                <textarea
                    id="cart-general-notes"
                    rows={3}
                    maxLength={MAX_ORDER_NOTES}
                    value={cart.draft.notes}
                    placeholder="Contoh: Antar ke kamar setelah semua menu siap."
                    onChange={event =>
                        cart.setNotes(
                            event.target.value,
                        )
                    }
                />

                <div className="cart-note-footer">
                    <small>
                        Opsional, berlaku untuk CO ini.
                    </small>

                    <small>
                        {cart.draft.notes.length}
                        {' / '}
                        {MAX_ORDER_NOTES}
                    </small>
                </div>
            </div>

            {/* Quantity Summary */}

            <div className="cart-summary-grid">
                <article className="cart-summary-card cart-summary-resto">
                    <ReceiptText size={25} />

                    <div>
                        <span>
                            Total CO Resto
                        </span>

                        <strong>
                            {cart.totalQuantity}
                            <small> qty</small>
                        </strong>

                        <p>
                            Seluruh makanan dan minuman
                        </p>
                    </div>
                </article>

                <article className="cart-summary-card cart-summary-kitchen">
                    <ChefHat size={25} />

                    <div>
                        <span>
                            Total CO Kitchen
                        </span>

                        <strong>
                            {cart.kitchenQuantity}
                            <small> qty</small>
                        </strong>

                        <p>
                            Khusus menu station Kitchen
                        </p>
                    </div>
                </article>
            </div>

            {confirmClear && (
                <ClearCartDialog
                    totalQuantity={cart.totalQuantity}
                    onClose={() =>
                        setConfirmClear(false)
                    }
                    onConfirm={handleClear}
                />
            )}
        </section>
    );
}