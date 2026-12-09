import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { createOrderInFirestore } from '../lib/firestoreStore.ts';
import {
  BRAND_INFO,
  DELIVERY_OPTIONS,
  PAYMENT_METHODS,
  buildWhatsAppUrl,
  formatNaira,
} from '../lib/format.ts';
import type {
  CartItem,
  Collection,
  DeliveryOptionId,
  Order,
  PaymentMethodId,
  Product,
} from '../types.ts';
import { SmartImage } from './SmartImage.tsx';

interface CheckoutViewProps {
  items: CartItem[];
  products: Product[];
  collections: Collection[];
  customerUser?: { email: string; name?: string | null } | null;
  onBackToCart: () => void;
  onOrderCompleted: (order: Order) => void;
  onContinueShopping: () => void;
}

export function CheckoutView({
  items,
  products,
  collections,
  customerUser,
  onBackToCart,
  onOrderCompleted,
  onContinueShopping,
}: CheckoutViewProps) {
  const [customerName, setCustomerName] = useState(customerUser?.name || '');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOptionId>('delivery_ibadan');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('bank_transfer');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryFee = DELIVERY_OPTIONS[deliveryOption].fee;
  const total = subtotal + deliveryFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const order = await createOrderInFirestore({
        customerName,
        whatsappPhone,
        deliveryAddress,
        deliveryOption,
        paymentMethod,
        notes,
        items: items.map((i) => ({
          productId: i.productId,
          size: i.size,
          quantity: i.quantity,
        })),
        fallbackProducts: products,
        fallbackCollections: collections,
      });
      setConfirmedOrder(order);
      onOrderCompleted(order);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your order. Please verify your details and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const receiptMessage = `Hi TFS, I just placed order ${confirmedOrder.orderNumber}!\nName: ${confirmedOrder.customerName}\nDelivery: ${DELIVERY_OPTIONS[confirmedOrder.deliveryOption].label}\nTotal: ${formatNaira(confirmedOrder.total)}\nItems:\n${confirmedOrder.items
      .map((i) => `- ${i.productName} (${i.size}) x${i.quantity}`)
      .join('\n')}`;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="p-8 sm:p-10 rounded-3xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
                Order Confirmed
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                Order {confirmedOrder.orderNumber} Received
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] leading-relaxed">
            Thank you, <span className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">{confirmedOrder.customerName}</span>. Our Ibadan fulfillment desk has logged your order and is ready to confirm dispatch on WhatsApp ({BRAND_INFO.whatsappDisplay}).
          </p>

          <div className="rounded-2xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] p-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#5A4970] dark:text-[#B4A3CC]">Order Number</span>
              <span className="font-mono-tabular font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                {confirmedOrder.orderNumber}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5A4970] dark:text-[#B4A3CC]">Delivery Method</span>
              <span className="font-medium text-[#0D0814] dark:text-[#F7F1FF]">
                {DELIVERY_OPTIONS[confirmedOrder.deliveryOption].label}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5A4970] dark:text-[#B4A3CC]">Payment Method</span>
              <span className="font-medium text-[#0D0814] dark:text-[#F7F1FF]">
                {PAYMENT_METHODS[confirmedOrder.paymentMethod].label}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E4D3F8] dark:border-[#2E1F45] pt-3">
              <span className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">Total Amount</span>
              <span className="font-mono-tabular text-lg font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
                {formatNaira(confirmedOrder.total)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              Items Ordered
            </p>
            {confirmedOrder.items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-sm py-2 border-b border-[#E4D3F8] dark:border-[#2E1F45]"
              >
                <span className="text-[#0D0814] dark:text-[#F7F1FF]">
                  {item.productName} (Size {item.size}) × {item.quantity}
                </span>
                <span className="font-mono-tabular font-medium text-[#0D0814] dark:text-[#F7F1FF]">
                  {formatNaira(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={buildWhatsAppUrl(receiptMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Send Receipt to TFS WhatsApp
            </a>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 py-3 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={onBackToCart}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#5A4970] dark:text-[#B4A3CC] hover:text-[#6D11B8] dark:hover:text-[#C77DFF] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Cart
      </button>

      <div>
        <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
          Secure Checkout
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
          Delivery & Payment Details
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] text-center space-y-4">
          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">
            Your bag is empty. Add items before checking out.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="px-6 py-2.5 rounded-xl bg-[#6D11B8] text-white text-sm font-semibold"
          >
            Explore Shop
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* CUSTOMER INFO */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                1. Contact & Recipient
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Teniola Adeyemi"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1.5">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="e.g. 08164201053"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                  />
                </div>
              </div>
            </div>

            {/* DELIVERY OPTION */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                  2. Delivery Option & Fee Calculation
                </h2>
                <Truck className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
              </div>

              <div className="space-y-2.5">
                {(Object.keys(DELIVERY_OPTIONS) as DeliveryOptionId[]).map((optKey) => {
                  const opt = DELIVERY_OPTIONS[optKey];
                  const active = deliveryOption === optKey;
                  return (
                    <label
                      key={optKey}
                      className={`flex items-start justify-between gap-4 p-4 rounded-xl border cursor-pointer transition-colors ${
                        active
                          ? 'border-[#6D11B8] bg-[#F3EAFF]/60 dark:border-[#9D4EDD] dark:bg-[#1D132B]'
                          : 'border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="deliveryOption"
                          value={optKey}
                          checked={active}
                          onChange={() => setDeliveryOption(optKey)}
                          className="mt-1 accent-[#6D11B8]"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                            {opt.label} · <span className="text-xs font-normal text-[#5A4970] dark:text-[#B4A3CC]">{opt.eta}</span>
                          </p>
                          <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                            {opt.detail}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF] shrink-0">
                        {opt.fee === 0 ? 'Free' : formatNaira(opt.fee)}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1.5">
                  {deliveryOption === 'pickup_ibadan'
                    ? 'Preferred Pickup Time / Note (Optional)'
                    : 'Full Delivery Address (Street, Bustop, City, State)'}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#5A4970] dark:text-[#B4A3CC] absolute left-3.5 top-3" />
                  <textarea
                    rows={2}
                    required={deliveryOption !== 'pickup_ibadan'}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={
                      deliveryOption === 'pickup_ibadan'
                        ? 'e.g. Coming to Challenge Hub around 3pm'
                        : 'e.g. 12 Bodija Estate Road, Ibadan, Oyo State'
                    }
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                  />
                </div>
              </div>
            </div>

            {/* PAYMENT METHOD */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                3. Payment Method
              </h2>
              <div className="space-y-2.5">
                {(Object.keys(PAYMENT_METHODS) as PaymentMethodId[]).map((pmKey) => {
                  const pm = PAYMENT_METHODS[pmKey];
                  const active = paymentMethod === pmKey;
                  return (
                    <label
                      key={pmKey}
                      className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                        active
                          ? 'border-[#6D11B8] bg-[#F3EAFF]/60 dark:border-[#9D4EDD] dark:bg-[#1D132B]'
                          : 'border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={pmKey}
                        checked={active}
                        onChange={() => setPaymentMethod(pmKey)}
                        className="mt-1 accent-[#6D11B8]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                          {pm.label}
                        </p>
                        <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                          {pm.detail}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1.5">
                  Order Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any sizing or delivery instructions..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                />
              </div>
            </div>
          </div>

          {/* STICKY ORDER TOTAL */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} Items)
            </h2>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.size}`}
                  className="flex items-center gap-3 text-sm"
                >
                  <div className="w-12 h-14 rounded-lg overflow-hidden shrink-0 bg-[#F3EAFF] dark:bg-[#1D132B]">
                    <SmartImage src={item.image} alt={item.productName} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#0D0814] dark:text-[#F7F1FF] truncate">
                      {item.productName}
                    </p>
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                      Size {item.size} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                    {formatNaira(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 text-sm border-y border-[#E4D3F8] dark:border-[#2E1F45] py-4">
              <div className="flex justify-between text-[#5A4970] dark:text-[#B4A3CC]">
                <span>Subtotal</span>
                <span className="font-mono-tabular font-medium text-[#0D0814] dark:text-[#F7F1FF]">
                  {formatNaira(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#5A4970] dark:text-[#B4A3CC]">
                <span>{DELIVERY_OPTIONS[deliveryOption].label}</span>
                <span className="font-mono-tabular font-medium text-[#0D0814] dark:text-[#F7F1FF]">
                  {deliveryFee === 0 ? 'Free (₦0)' : formatNaira(deliveryFee)}
                </span>
              </div>
            </div>

            <div className="flex justify-between items-baseline">
              <span className="text-base font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                Total
              </span>
              <span className="font-mono-tabular text-2xl font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
                {formatNaira(total)}
              </span>
            </div>

            {error && (
              <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-sm font-semibold transition-colors shadow-sm"
            >
              {submitting ? 'Confirming Order...' : `Place Order · ${formatNaira(total)}`}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-xs text-[#5A4970] dark:text-[#B4A3CC]">
              <ShieldCheck className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
              SSL-encrypted checkout & verified TFS Ibadan order desk
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
