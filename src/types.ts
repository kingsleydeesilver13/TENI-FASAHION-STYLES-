export type ProductBadge = 'New Arrivals' | 'Best Seller' | 'Low Stock' | null;

export type DeliveryOptionId =
  | 'pickup_ibadan'
  | 'delivery_ibadan'
  | 'delivery_outside_ibadan';

export type PaymentMethodId =
  | 'bank_transfer'
  | 'pay_on_delivery'
  | 'whatsapp_concierge';

export type PaymentStatus = 'Pending' | 'Awaiting Transfer' | 'Paid' | 'Refunded';

export type ShippingStatus =
  | 'Processing'
  | 'Packed in Ibadan'
  | 'Dispatched'
  | 'Delivered';

export type ReactionKey = 'fire' | 'love' | 'drip' | 'clean';

export interface Collection {
  id: string;
  slug: string;
  name: string;
  basePrice: number;
  tagline: string;
  description: string;
  coverImage: string;
  videos?: string[];
  badge: ProductBadge;
  featured: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  collectionId: string;
  name: string;
  price: number;
  images: string[];
  videos?: string[];
  sizes: string[];
  colorway: string;
  stockCount: number;
  badge: ProductBadge;
  description: string;
  fitNotes: string;
  reactions: Record<ReactionKey, number>;
  createdAt: string;
}

export interface ProductComment {
  id: string;
  productId: string;
  authorName: string;
  text: string;
  reaction?: ReactionKey;
  status: 'approved' | 'hidden';
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  collectionName: string;
  image: string;
  size: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  whatsappPhone: string;
  deliveryAddress: string;
  deliveryOption: DeliveryOptionId;
  deliveryFee: number;
  paymentMethod: PaymentMethodId;
  items: OrderItem[];
  subtotal: number;
  total: number;
  paymentStatus: PaymentStatus;
  shippingStatus: ShippingStatus;
  notes?: string;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  customerName: string;
  location: string;
  itemPurchased: string;
  quote: string;
  rating: number;
  status: 'approved' | 'hidden';
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  whatsappNumber: string;
  createdAt: string;
}

export interface AffiliateApplication {
  id: string;
  fullName: string;
  whatsappNumber: string;
  socialHandle: string;
  platform: string;
  audienceNote: string;
  status: 'pending' | 'approved' | 'declined';
  createdAt: string;
}

export interface PartnerInquiry {
  id: string;
  organizationName: string;
  contactName: string;
  emailOrPhone: string;
  partnershipType: string;
  proposal: string;
  status: 'pending' | 'reviewed';
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  contact: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  collectionId: string;
  collectionName: string;
  productName: string;
  image: string;
  size: string;
  price: number;
  quantity: number;
}

export interface EmailSubscriber {
  id: string;
  email: string;
  name?: string;
  uid?: string | null;
  source: 'google_signin' | 'email_form';
  subscribed: boolean;
  createdAt: string;
}

export interface DeviceNotification {
  id: string;
  title: string;
  body: string;
  category: 'new_arrival' | 'restock' | 'promo' | 'announcement';
  url: string;
  sentBy?: string;
  createdAt: string;
}

export interface StorePublicSnapshot {
  collections: Collection[];
  products: Product[];
  comments: ProductComment[];
  testimonials: Testimonial[];
  deviceNotifications?: DeviceNotification[];
}
