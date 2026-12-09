import type { DeliveryOptionId, PaymentMethodId } from '../types.ts';

export const BRAND_INFO = {
  name: 'Teni Fashion Styles',
  shortName: 'TFS',
  slogan: 'Look Good • Feel Confident',
  mission:
    'Teni Fashion Styles is a fashion brand dedicated to providing stylish, comfortable and quality clothing for both men and women. Our mission is to make everyone look good, look confident and express their unique styles without robbing a bank.',
  location: 'Ibadan, Oyo State, Nigeria',
  whatsappDisplay: '08164201053',
  whatsappIntl: '2348164201053',
  email: 'Tenifashionstyles@gmail.com',
  instagramHandle: 'Teni fashion styles',
  instagramUrl: 'https://www.instagram.com/',
  tiktokHandle: 'Teni fashion styles',
  tiktokUrl: 'https://www.tiktok.com/',
  logoPath: '/assets/aistudio/WhatsApp_Image_2026-11-23_at_09.43.57_96ef09f9.jpeg',
};

export const DELIVERY_OPTIONS: Record<
  DeliveryOptionId,
  { label: string; eta: string; fee: number; detail: string }
> = {
  pickup_ibadan: {
    label: 'Pickup in Ibadan',
    eta: 'Ready within 2–4 hours',
    fee: 0,
    detail: 'Collect directly from our Ibadan hub (Ring Road / Challenge axis) with zero dispatch cost.',
  },
  delivery_ibadan: {
    label: 'Delivery in Ibadan',
    eta: 'Same-day or next-day',
    fee: 1500,
    detail: 'Doorstep rider dispatch across Bodija, Akobo, UI, Ring Road, Oluyole, and Ibadan metro.',
  },
  delivery_outside_ibadan: {
    label: 'Delivery Outside Ibadan',
    eta: '1–3 business days nationwide',
    fee: 4000,
    detail: 'Tracked interstate express courier to Lagos, Abuja, Port Harcourt, Ogun, and nationwide.',
  },
};

export const PAYMENT_METHODS: Record<
  PaymentMethodId,
  { label: string; detail: string }
> = {
  bank_transfer: {
    label: 'Bank Transfer',
    detail: 'Instant Naira bank transfer — account details appear immediately on your order receipt.',
  },
  pay_on_delivery: {
    label: 'Pay on Delivery (Ibadan Only)',
    detail: 'Available for verified Ibadan doorstep deliveries and Ibadan hub pickups.',
  },
  whatsapp_concierge: {
    label: 'Confirm & Pay via WhatsApp',
    detail: 'Finalize payment directly with our TFS concierge on WhatsApp (08164201053).',
  },
};

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${BRAND_INFO.whatsappIntl}?text=${encodeURIComponent(message)}`;
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-NG', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
