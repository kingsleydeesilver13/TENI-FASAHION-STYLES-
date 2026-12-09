import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { formatNaira } from '../lib/format.ts';
import type { CartItem } from '../types.ts';
import { SmartImage } from './SmartImage.tsx';

interface CartPageViewProps {
  items: CartItem[];
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemove: (productId: string, size: string) => void;
  onContinueShopping: () => void;
  onCheckout: () => void;
}

export function CartPageView({
  items,
  onUpdateQty,
  onRemove,
  onContinueShopping,
  onCheckout,
}: CartPageViewProps) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#E4D3F8] dark:border-[#2E1F45] pb-5">
        <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
          Shopping Bag
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
          Your Selected Pieces
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-[#F3EAFF] dark:bg-[#1D132B] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6 text-[#6D11B8] dark:text-[#C77DFF]" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            Your cart is currently empty
          </h2>
          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] max-w-md mx-auto">
            Explore Plain Joggers, Kampala Joggers, Stripe Joggers, Plain Jorts, and Sticker Jorts to add your favourite pieces.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
          >
            Browse Collections
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={`${item.productId}-${item.size}`}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex gap-4 sm:gap-6 items-center"
              >
                <div className="w-24 h-32 rounded-xl overflow-hidden shrink-0 bg-[#F3EAFF] dark:bg-[#1D132B]">
                  <SmartImage
                    src={item.image}
                    alt={item.productName}
                    fallbackTitle={item.productName}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] truncate">
                    {item.collectionName}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] truncate">
                    {item.productName}
                  </h3>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                    Size: <span className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">{item.size}</span>
                    <span className="mx-2">·</span>
                    Unit Price: <span className="font-mono-tabular">{formatNaira(item.price)}</span>
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.size, -1)}
                        aria-label="Decrease quantity"
                        className="p-2 text-[#0D0814] dark:text-[#F7F1FF] hover:text-[#6D11B8]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-3 text-sm font-semibold tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.size, 1)}
                        aria-label="Increase quantity"
                        className="p-2 text-[#0D0814] dark:text-[#F7F1FF] hover:text-[#6D11B8]"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-mono-tabular text-base font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                        {formatNaira(item.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemove(item.productId, item.size)}
                        aria-label={`Remove ${item.productName}`}
                        className="inline-flex items-center gap-1 text-xs text-[#5A4970] dark:text-[#B4A3CC] hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              Order Summary
            </h2>
            <div className="space-y-2.5 text-sm border-y border-[#E4D3F8] dark:border-[#2E1F45] py-4">
              <div className="flex justify-between text-[#5A4970] dark:text-[#B4A3CC]">
                <span>Items Subtotal</span>
                <span className="font-mono-tabular font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                  {formatNaira(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#5A4970] dark:text-[#B4A3CC]">
                <span>Delivery Options</span>
                <span className="text-xs">Calculated next step</span>
              </div>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF]">
                Estimated Total
              </span>
              <span className="font-mono-tabular text-2xl font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
                {formatNaira(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="w-full py-2.5 px-4 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
