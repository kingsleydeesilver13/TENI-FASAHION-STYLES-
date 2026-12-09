import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatNaira } from '../lib/format.ts';
import type { CartItem } from '../types.ts';
import { SmartImage } from './SmartImage.tsx';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemove: (productId: string, size: string) => void;
  onOpenCartPage: () => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onOpenCartPage,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm">
      <div
        className="w-full max-w-md h-full flex flex-col bg-[#FFFFFF] dark:bg-[#140D1E] border-l border-[#E4D3F8] dark:border-[#2E1F45] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E4D3F8] dark:border-[#2E1F45]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
            <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              Your Bag ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag drawer"
            className="p-2 rounded-lg text-[#5A4970] dark:text-[#B4A3CC] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-[#F3EAFF] dark:bg-[#1D132B] flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6 text-[#6D11B8] dark:text-[#C77DFF]" />
              </div>
              <p className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                Your bag is empty
              </p>
              <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] mt-1.5 max-w-xs">
                Explore our signature joggers and jorts collections to add pieces to your bag.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}-${item.size}`}
                className="flex gap-4 pb-4 border-b border-[#E4D3F8] dark:border-[#2E1F45]"
              >
                <div className="w-20 h-24 rounded-xl overflow-hidden shrink-0 bg-[#F3EAFF] dark:bg-[#1D132B]">
                  <SmartImage
                    src={item.image}
                    alt={item.productName}
                    fallbackTitle={item.productName}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] truncate">
                    {item.collectionName}
                  </p>
                  <h3 className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF] truncate mt-0.5">
                    {item.productName}
                  </h3>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-1">
                    Size: {item.size}
                  </p>
                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.size, -1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-[#0D0814] dark:text-[#F7F1FF] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-medium tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.size, 1)}
                        aria-label="Increase quantity"
                        className="p-1.5 text-[#0D0814] dark:text-[#F7F1FF] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                        {formatNaira(item.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemove(item.productId, item.size)}
                        aria-label={`Remove ${item.productName}`}
                        className="p-1.5 text-[#5A4970] dark:text-[#B4A3CC] hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">Subtotal</span>
              <span className="text-lg font-semibold tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                {formatNaira(subtotal)}
              </span>
            </div>
            <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
              Delivery fees (Pickup in Ibadan ₦0, Ibadan Dispatch ₦1,500, Nationwide ₦4,000) calculated at checkout.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCartPage();
                }}
                className="px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors whitespace-nowrap"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCheckout();
                }}
                className="px-4 py-2.5 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
