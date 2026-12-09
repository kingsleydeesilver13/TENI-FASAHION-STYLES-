import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  REAL_MEDIA,
  SEED_COLLECTIONS,
  SEED_COMMENTS,
  SEED_PRODUCTS,
  SEED_TESTIMONIALS,
} from './seedData.ts';
import { OperationType, db, handleFirestoreError } from './firebase.ts';
import type {
  AffiliateApplication,
  Collection,
  ContactMessage,
  DeliveryOptionId,
  DeviceNotification,
  EmailSubscriber,
  NewsletterSubscriber,
  Order,
  OrderItem,
  PartnerInquiry,
  PaymentMethodId,
  PaymentStatus,
  Product,
  ProductBadge,
  ProductComment,
  ReactionKey,
  ShippingStatus,
  Testimonial,
} from '../types.ts';

const DELIVERY_FEES: Record<DeliveryOptionId, number> = {
  pickup_ibadan: 0,
  delivery_ibadan: 1500,
  delivery_outside_ibadan: 4000,
};

function sanitizeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function slugify(name: string): string {
  const s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return s || 'tfs-collection';
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toIsoDate(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function isSafeAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 600 || trimmed.includes('..')) return false;
  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/api/uploads/') ||
    /^tfs:\/\/studio\/[a-zA-Z0-9_-]+$/.test(trimmed)
  ) {
    return true;
  }
  return /^https?:\/\/.+/.test(trimmed);
}

function replaceLegacyAiUrl(url: string): string {
  if (!url.startsWith('/src/assets/images/')) return url;
  if (url.includes('plain_joggers') || url.includes('plum_joggers')) return REAL_MEDIA.plainJoggers;
  if (url.includes('kampala')) return REAL_MEDIA.kampalaJoggers;
  if (url.includes('stripe')) return REAL_MEDIA.stripeJoggers;
  if (url.includes('indigo_jorts')) return REAL_MEDIA.plainJortsIndigoCard;
  if (url.includes('sticker_jorts')) return REAL_MEDIA.stickerJortsCard;
  return REAL_MEDIA.plainJortsCard;
}

function mapCollection(id: string, data: Record<string, unknown>): Collection {
  return {
    id,
    slug: String(data.slug || id),
    name: String(data.name || ''),
    basePrice: Number(data.basePrice || 0),
    tagline: String(data.tagline || ''),
    description: String(data.description || ''),
    coverImage: replaceLegacyAiUrl(String(data.coverImage || '')),
    videos: Array.isArray(data.videos) ? data.videos.map(String) : [],
    badge: (data.badge as ProductBadge) ?? null,
    featured: Boolean(data.featured),
    createdAt: toIsoDate(data.createdAt),
  };
}

function mapProduct(id: string, data: Record<string, unknown>): Product {
  const rawReactions = (data.reactions || {}) as Record<string, unknown>;
  const imgs = Array.isArray(data.images)
    ? Array.from(new Set(data.images.map((i) => replaceLegacyAiUrl(String(i)))))
    : [];
  return {
    id,
    collectionId: String(data.collectionId || ''),
    name: String(data.name || ''),
    price: Number(data.price || 0),
    images: imgs.length > 0 ? imgs : [REAL_MEDIA.plainJortsCard],
    videos: Array.isArray(data.videos) ? data.videos.map(String) : [],
    sizes: Array.isArray(data.sizes) ? data.sizes.map(String) : ['M'],
    colorway: String(data.colorway || ''),
    stockCount: Number(data.stockCount ?? 0),
    badge: (data.badge as ProductBadge) ?? null,
    description: String(data.description || ''),
    fitNotes: String(data.fitNotes || ''),
    reactions: {
      fire: Number(rawReactions.fire || 0),
      love: Number(rawReactions.love || 0),
      drip: Number(rawReactions.drip || 0),
      clean: Number(rawReactions.clean || 0),
    },
    createdAt: toIsoDate(data.createdAt),
  };
}

function mapComment(id: string, data: Record<string, unknown>): ProductComment {
  return {
    id,
    productId: String(data.productId || ''),
    authorName: String(data.authorName || ''),
    text: String(data.text || ''),
    reaction: (data.reaction as ReactionKey | undefined) || undefined,
    status: data.status === 'hidden' ? 'hidden' : 'approved',
    createdAt: toIsoDate(data.createdAt),
  };
}

function mapTestimonial(id: string, data: Record<string, unknown>): Testimonial {
  return {
    id,
    customerName: String(data.customerName || ''),
    location: String(data.location || ''),
    itemPurchased: String(data.itemPurchased || ''),
    quote: String(data.quote || ''),
    rating: Number(data.rating || 5),
    status: data.status === 'hidden' ? 'hidden' : 'approved',
    createdAt: toIsoDate(data.createdAt),
  };
}

function mapOrder(id: string, data: Record<string, unknown>): Order {
  return {
    id,
    orderNumber: String(data.orderNumber || id),
    customerName: String(data.customerName || ''),
    whatsappPhone: String(data.whatsappPhone || ''),
    deliveryAddress: String(data.deliveryAddress || ''),
    deliveryOption: data.deliveryOption as DeliveryOptionId,
    deliveryFee: Number(data.deliveryFee || 0),
    paymentMethod: data.paymentMethod as PaymentMethodId,
    items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
    subtotal: Number(data.subtotal || 0),
    total: Number(data.total || 0),
    paymentStatus: (data.paymentStatus as PaymentStatus) || 'Pending',
    shippingStatus: (data.shippingStatus as ShippingStatus) || 'Processing',
    notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
    createdAt: toIsoDate(data.createdAt),
  };
}

function mapDeviceNotification(id: string, data: Record<string, unknown>): DeviceNotification {
  const cat = String(data.category || 'announcement');
  const category: DeviceNotification['category'] =
    cat === 'new_arrival' || cat === 'restock' || cat === 'promo' ? cat : 'announcement';
  return {
    id,
    title: String(data.title || ''),
    body: String(data.body || ''),
    category,
    url: String(data.url || '/#shop'),
    sentBy: typeof data.sentBy === 'string' ? data.sentBy : undefined,
    createdAt: toIsoDate(data.createdAt),
  };
}

function sortNewestFirst<T extends { createdAt: string }>(arr: T[]): T[] {
  return [...arr].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface PublicStoreCallbacks {
  onCollections: (collections: Collection[], isFromFirestore: boolean) => void;
  onProducts: (products: Product[], isFromFirestore: boolean) => void;
  onComments: (comments: ProductComment[]) => void;
  onTestimonials: (testimonials: Testimonial[]) => void;
  onReady: () => void;
}

export function subscribePublicStore(callbacks: PublicStoreCallbacks): () => void {
  let colsLoaded = false;
  let prodsLoaded = false;
  const checkReady = () => {
    if (colsLoaded && prodsLoaded) {
      callbacks.onReady();
    }
  };

  const unsubCols = onSnapshot(
    collection(db, 'collections'),
    (snap) => {
      colsLoaded = true;
      if (snap.empty) {
        callbacks.onCollections(SEED_COLLECTIONS, false);
      } else {
        const list = snap.docs.map((d) => mapCollection(d.id, d.data()));
        callbacks.onCollections(list, true);
      }
      checkReady();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'collections');
    }
  );

  const unsubProds = onSnapshot(
    collection(db, 'products'),
    (snap) => {
      prodsLoaded = true;
      if (snap.empty) {
        callbacks.onProducts(SEED_PRODUCTS, false);
      } else {
        const list = snap.docs.map((d) => mapProduct(d.id, d.data()));
        callbacks.onProducts(list, true);
      }
      checkReady();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    }
  );

  const unsubComments = onSnapshot(
    query(collection(db, 'comments'), where('status', '==', 'approved')),
    (snap) => {
      if (snap.empty) {
        callbacks.onComments(SEED_COMMENTS);
      } else {
        callbacks.onComments(sortNewestFirst(snap.docs.map((d) => mapComment(d.id, d.data()))));
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'comments');
    }
  );

  const unsubTestimonials = onSnapshot(
    query(collection(db, 'testimonials'), where('status', '==', 'approved')),
    (snap) => {
      if (snap.empty) {
        callbacks.onTestimonials(SEED_TESTIMONIALS);
      } else {
        callbacks.onTestimonials(
          sortNewestFirst(snap.docs.map((d) => mapTestimonial(d.id, d.data())))
        );
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'testimonials');
    }
  );

  return () => {
    unsubCols();
    unsubProds();
    unsubComments();
    unsubTestimonials();
  };
}

export function subscribeDeviceNotifications(
  onUpdate: (notifications: DeviceNotification[]) => void
): () => void {
  return onSnapshot(
    collection(db, 'deviceNotifications'),
    (snap) => {
      const items = sortNewestFirst(
        snap.docs.map((d) => mapDeviceNotification(d.id, d.data()))
      );
      onUpdate(items);
    },
    (error) => {
      console.warn('deviceNotifications listener note:', error);
    }
  );
}

export async function reactToProductInFirestore(
  product: Product,
  reaction: ReactionKey
): Promise<Product['reactions']> {
  const nextReactions = {
    ...product.reactions,
    [reaction]: (product.reactions[reaction] || 0) + 1,
  };
  const prodRef = doc(db, 'products', product.id);
  try {
    const snap = await getDoc(prodRef);
    if (!snap.exists()) {
      // Fall back to server store when Firestore catalog is not seeded yet
      const res = await fetch(`/api/products/${product.id}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction }),
      });
      if (res.ok) {
        const json = (await res.json()) as { reactions?: Product['reactions'] };
        if (json.reactions) return json.reactions;
      }
      return nextReactions;
    }
    const current = mapProduct(snap.id, snap.data()).reactions;
    const updated = {
      ...current,
      [reaction]: (current[reaction] || 0) + 1,
    };
    await updateDoc(prodRef, { reactions: updated });
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function addProductCommentInFirestore(input: {
  product: Product;
  authorName: string;
  text: string;
  reaction?: ReactionKey;
}): Promise<{ comment: ProductComment; reactions?: Product['reactions'] }> {
  const authorName = sanitizeStr(input.authorName, 80);
  const text = sanitizeStr(input.text, 600);
  if (!authorName || text.length < 2) {
    throw new Error('Please enter your name and at least 2 characters for your comment.');
  }

  const prodSnap = await getDoc(doc(db, 'products', input.product.id)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `products/${input.product.id}`)
  );

  // If Firestore products are not yet seeded by an admin, save cleanly via Express endpoint
  // so comments remain 100% open to all visitors at all times!
  if (!prodSnap.exists()) {
    const res = await fetch(`/api/products/${input.product.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName,
        text,
        reaction: input.reaction,
      }),
    });
    const json = (await res.json()) as {
      comment?: ProductComment;
      reactions?: Product['reactions'];
      error?: string;
    };
    if (!res.ok || !json.comment) {
      throw new Error(json.error || 'Could not post comment.');
    }
    return { comment: json.comment, reactions: json.reactions };
  }

  const id = makeId('cmt');
  const payload = {
    id,
    productId: input.product.id,
    authorName,
    text,
    reaction: input.reaction ?? null,
    status: 'approved' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'comments', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `comments/${id}`);
  }

  let updatedReactions: Product['reactions'] | undefined;
  if (input.reaction) {
    updatedReactions = await reactToProductInFirestore(input.product, input.reaction);
  }

  return {
    comment: {
      id,
      productId: input.product.id,
      authorName,
      text,
      reaction: input.reaction,
      status: 'approved',
      createdAt: new Date().toISOString(),
    },
    reactions: updatedReactions,
  };
}

export async function createOrderInFirestore(input: {
  customerName: string;
  whatsappPhone: string;
  deliveryAddress: string;
  deliveryOption: DeliveryOptionId;
  paymentMethod: PaymentMethodId;
  notes?: string;
  items: { productId: string; size: string; quantity: number }[];
  fallbackProducts: Product[];
  fallbackCollections: Collection[];
}): Promise<Order> {
  const customerName = sanitizeStr(input.customerName, 100);
  const whatsappPhone = sanitizeStr(input.whatsappPhone, 30);
  const deliveryAddress = sanitizeStr(input.deliveryAddress, 300);
  const notes = sanitizeStr(input.notes || '', 400);

  if (!customerName || whatsappPhone.length < 7) {
    throw new Error('Please enter your full name and a valid WhatsApp/phone number.');
  }
  if (!(input.deliveryOption in DELIVERY_FEES)) {
    throw new Error('Select a valid delivery option.');
  }
  if (input.deliveryOption !== 'pickup_ibadan' && deliveryAddress.length < 3) {
    throw new Error('Please enter your delivery address.');
  }
  if (input.items.length === 0 || input.items.length > 50) {
    throw new Error('Your cart must contain at least one item.');
  }

  const verifiedItems: OrderItem[] = [];
  let subtotal = 0;

  for (const rawItem of input.items) {
    const qty = Number(rawItem.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw new Error('Invalid item quantity.');
    }

    let product: Product | undefined;
    try {
      const snap = await getDoc(doc(db, 'products', rawItem.productId));
      if (snap.exists()) {
        product = mapProduct(snap.id, snap.data());
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `products/${rawItem.productId}`);
    }

    if (!product) {
      product = input.fallbackProducts.find((p) => p.id === rawItem.productId);
    }
    if (!product) {
      throw new Error('One of your cart items could not be found.');
    }

    const col = input.fallbackCollections.find((c) => c.id === product.collectionId);
    const size = sanitizeStr(rawItem.size, 20) || product.sizes[0] || 'M';
    verifiedItems.push({
      productId: product.id,
      productName: product.name.slice(0, 140),
      collectionName: (col?.name || 'TFS Collection').slice(0, 120),
      image: (product.images[0] || col?.coverImage || '').slice(0, 600),
      size,
      quantity: qty,
      unitPrice: product.price,
    });
    subtotal += product.price * qty;
  }

  const deliveryFee = DELIVERY_FEES[input.deliveryOption];
  const total = subtotal + deliveryFee;
  const id = makeId('ord');
  const orderNumber = `TFS-${Math.floor(1000 + Math.random() * 9000)}`;
  const paymentStatus: PaymentStatus =
    input.paymentMethod === 'bank_transfer' ? 'Awaiting Transfer' : 'Pending';
  const shippingStatus: ShippingStatus = 'Processing';

  const docPayload = {
    id,
    orderNumber,
    customerName,
    whatsappPhone,
    deliveryAddress,
    deliveryOption: input.deliveryOption,
    deliveryFee,
    paymentMethod: input.paymentMethod,
    items: verifiedItems,
    subtotal,
    total,
    paymentStatus,
    shippingStatus,
    notes,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', id), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${id}`);
  }

  return {
    id,
    orderNumber,
    customerName,
    whatsappPhone,
    deliveryAddress,
    deliveryOption: input.deliveryOption,
    deliveryFee,
    paymentMethod: input.paymentMethod,
    items: verifiedItems,
    subtotal,
    total,
    paymentStatus,
    shippingStatus,
    notes: notes || undefined,
    createdAt: new Date().toISOString(),
  };
}

export async function submitTestimonialInFirestore(input: {
  customerName: string;
  location: string;
  itemPurchased: string;
  quote: string;
  rating: number;
}): Promise<Testimonial> {
  const customerName = sanitizeStr(input.customerName, 80);
  const location = sanitizeStr(input.location, 80) || 'Nigeria';
  const itemPurchased = sanitizeStr(input.itemPurchased, 100) || 'TFS Collection';
  const quote = sanitizeStr(input.quote, 500);
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)));

  if (!customerName || quote.length < 5) {
    throw new Error('Please enter your name and at least 5 characters for your review.');
  }

  const id = makeId('test');
  try {
    await setDoc(doc(db, 'testimonials', id), {
      id,
      customerName,
      location,
      itemPurchased,
      quote,
      rating,
      status: 'approved',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `testimonials/${id}`);
  }

  return {
    id,
    customerName,
    location,
    itemPurchased,
    quote,
    rating,
    status: 'approved',
    createdAt: new Date().toISOString(),
  };
}

export async function subscribeNewsletterInFirestore(whatsappNumber: string): Promise<void> {
  const cleaned = sanitizeStr(whatsappNumber, 30);
  if (cleaned.length < 7) {
    throw new Error('Please enter a valid WhatsApp phone number.');
  }
  const id = makeId('sub');
  try {
    await setDoc(doc(db, 'newsletterSubscribers', id), {
      id,
      whatsappNumber: cleaned,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletterSubscribers/${id}`);
  }
}

export async function registerEmailSubscriberInFirestore(input: {
  email: string;
  name?: string;
  uid?: string | null;
  source: 'google_signin' | 'email_form';
  idToken?: string | null;
}): Promise<EmailSubscriber> {
  const email = sanitizeStr(input.email, 160).toLowerCase();
  const name = sanitizeStr(input.name || '', 100);
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
    throw new Error('Please enter a valid email or Gmail address.');
  }

  const uid = input.uid ? sanitizeStr(input.uid, 128) : null;
  const docId = uid ? `google_${uid}` : makeId('esub');

  try {
    if (uid) {
      const existingSnap = await getDoc(doc(db, 'emailSubscribers', docId));
      if (existingSnap.exists()) {
        await updateDoc(doc(db, 'emailSubscribers', docId), {
          name,
          source: input.source,
          subscribed: true,
        });
      } else {
        await setDoc(doc(db, 'emailSubscribers', docId), {
          id: docId,
          email,
          name,
          uid,
          source: input.source,
          subscribed: true,
          createdAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(doc(db, 'emailSubscribers', docId), {
        id: docId,
        email,
        name,
        uid: null,
        source: input.source,
        subscribed: true,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Firestore emailSubscribers write note:', error);
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (input.idToken) {
    headers.Authorization = `Bearer ${input.idToken}`;
  }
  const res = await fetch('/api/email-subscribers', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email,
      name,
      source: input.source,
    }),
  });
  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errJson.error || 'Could not save email subscription.');
  }
  const json = (await res.json()) as { subscriber?: EmailSubscriber };
  return (
    json.subscriber || {
      id: docId,
      email,
      name: name || undefined,
      uid,
      source: input.source,
      subscribed: true,
      createdAt: new Date().toISOString(),
    }
  );
}

export async function submitAffiliateInFirestore(input: {
  fullName: string;
  whatsappNumber: string;
  socialHandle: string;
  platform: string;
  audienceNote: string;
}): Promise<void> {
  const fullName = sanitizeStr(input.fullName, 100);
  const whatsappNumber = sanitizeStr(input.whatsappNumber, 30);
  const socialHandle = sanitizeStr(input.socialHandle, 80);
  const platform = sanitizeStr(input.platform, 60) || 'TikTok & Instagram';
  const audienceNote = sanitizeStr(input.audienceNote, 500);

  if (!fullName || whatsappNumber.length < 7 || !socialHandle) {
    throw new Error('Full name, WhatsApp number, and social handle are required.');
  }

  const id = makeId('aff');
  try {
    await setDoc(doc(db, 'affiliateApplications', id), {
      id,
      fullName,
      whatsappNumber,
      socialHandle,
      platform,
      audienceNote,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `affiliateApplications/${id}`);
  }
}

export async function submitPartnerInFirestore(input: {
  organizationName: string;
  contactName: string;
  emailOrPhone: string;
  partnershipType: string;
  proposal: string;
}): Promise<void> {
  const organizationName = sanitizeStr(input.organizationName, 120);
  const contactName = sanitizeStr(input.contactName, 100);
  const emailOrPhone = sanitizeStr(input.emailOrPhone, 120);
  const partnershipType = sanitizeStr(input.partnershipType, 80) || 'Boutique Stockist / Wholesale';
  const proposal = sanitizeStr(input.proposal, 1000);

  if (!organizationName || !contactName || emailOrPhone.length < 4 || proposal.length < 5) {
    throw new Error('Please complete all required partnership inquiry fields.');
  }

  const id = makeId('part');
  try {
    await setDoc(doc(db, 'partnerInquiries', id), {
      id,
      organizationName,
      contactName,
      emailOrPhone,
      partnershipType,
      proposal,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `partnerInquiries/${id}`);
  }
}

export async function submitContactMessageInFirestore(input: {
  name: string;
  contact: string;
  subject: string;
  message: string;
}): Promise<void> {
  const name = sanitizeStr(input.name, 100);
  const contact = sanitizeStr(input.contact, 120);
  const subject = sanitizeStr(input.subject, 120) || 'General Inquiry';
  const message = sanitizeStr(input.message, 1000);

  if (!name || contact.length < 4 || message.length < 3) {
    throw new Error('Please enter your name, contact, and message.');
  }

  const id = makeId('msg');
  try {
    await setDoc(doc(db, 'contactMessages', id), {
      id,
      name,
      contact,
      subject,
      message,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contactMessages/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Admin Operations (Requires Verified Admin Google Sign-In)
// ---------------------------------------------------------------------------

export async function seedInitialCatalogToFirestore(): Promise<boolean> {
  const [existingCols, existingProds] = await Promise.all([
    getDocs(collection(db, 'collections')).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'collections')
    ),
    getDocs(collection(db, 'products')).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'products')
    ),
  ]);

  let didWrite = false;

  // Automatically scrub any legacy /src/assets/images/ AI photos on existing Firestore docs
  for (const d of existingCols.docs) {
    const rawCover = String(d.data().coverImage || '');
    if (rawCover.startsWith('/src/assets/images/')) {
      const cleanedCover = replaceLegacyAiUrl(rawCover);
      await updateDoc(doc(db, 'collections', d.id), { coverImage: cleanedCover }).catch(() => null);
      didWrite = true;
    }
  }
  for (const d of existingProds.docs) {
    const rawImages: string[] = Array.isArray(d.data().images) ? d.data().images.map(String) : [];
    if (rawImages.some((u: string) => u.startsWith('/src/assets/images/'))) {
      const cleanedImages = Array.from(new Set(rawImages.map(replaceLegacyAiUrl)));
      await updateDoc(doc(db, 'products', d.id), { images: cleanedImages }).catch(() => null);
      didWrite = true;
    }
  }

  if (!existingCols.empty && !existingProds.empty) {
    return didWrite;
  }

  const existingColIds = new Set(existingCols.docs.map((d) => d.id));
  const existingProdIds = new Set(existingProds.docs.map((d) => d.id));

  const colsToSeed = SEED_COLLECTIONS.filter((c) => !existingColIds.has(c.id));
  if (colsToSeed.length > 0) {
    try {
      const batchCols = writeBatch(db);
      for (const c of colsToSeed) {
        batchCols.set(doc(db, 'collections', c.id), {
          id: c.id,
          slug: c.slug,
          name: c.name,
          basePrice: c.basePrice,
          tagline: c.tagline,
          description: c.description,
          coverImage: c.coverImage,
          videos: c.videos || [],
          badge: c.badge,
          featured: c.featured,
          createdAt: serverTimestamp(),
        });
        existingColIds.add(c.id);
      }
      await batchCols.commit();
      didWrite = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'collections/seed');
    }
  }

  const prodsToSeed = SEED_PRODUCTS.filter(
    (p) => !existingProdIds.has(p.id) && existingColIds.has(p.collectionId)
  );
  if (prodsToSeed.length > 0) {
    try {
      const batchProds = writeBatch(db);
      for (const p of prodsToSeed) {
        batchProds.set(doc(db, 'products', p.id), {
          id: p.id,
          collectionId: p.collectionId,
          name: p.name,
          price: p.price,
          images: p.images,
          videos: p.videos || [],
          sizes: p.sizes,
          colorway: p.colorway,
          stockCount: p.stockCount,
          badge: p.badge,
          description: p.description,
          fitNotes: p.fitNotes,
          reactions: p.reactions,
          createdAt: serverTimestamp(),
        });
        existingProdIds.add(p.id);
      }
      await batchProds.commit();
      didWrite = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products/seed');
    }
  }

  const [existingCmts, existingTests] = await Promise.all([
    getDocs(collection(db, 'comments')).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'comments')
    ),
    getDocs(collection(db, 'testimonials')).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'testimonials')
    ),
  ]);
  const existingCmtIds = new Set(existingCmts.docs.map((d) => d.id));
  const existingTestIds = new Set(existingTests.docs.map((d) => d.id));

  const cmtsToSeed = SEED_COMMENTS.filter(
    (cm) => !existingCmtIds.has(cm.id) && existingProdIds.has(cm.productId)
  );
  const testsToSeed = SEED_TESTIMONIALS.filter((t) => !existingTestIds.has(t.id));

  if (cmtsToSeed.length > 0 || testsToSeed.length > 0) {
    try {
      const batchMeta = writeBatch(db);
      for (const cm of cmtsToSeed) {
        batchMeta.set(doc(db, 'comments', cm.id), {
          id: cm.id,
          productId: cm.productId,
          authorName: cm.authorName,
          text: cm.text,
          reaction: cm.reaction ?? null,
          status: cm.status,
          createdAt: serverTimestamp(),
        });
      }
      for (const t of testsToSeed) {
        batchMeta.set(doc(db, 'testimonials', t.id), {
          id: t.id,
          customerName: t.customerName,
          location: t.location,
          itemPurchased: t.itemPurchased,
          quote: t.quote,
          rating: t.rating,
          status: t.status,
          createdAt: serverTimestamp(),
        });
      }
      await batchMeta.commit();
      didWrite = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'comments/seed');
    }
  }

  return didWrite;
}

export interface AdminOverviewData {
  collections: Collection[];
  products: Product[];
  orders: Order[];
  comments: ProductComment[];
  testimonials: Testimonial[];
  newsletterSubscribers: NewsletterSubscriber[];
  emailSubscribers: EmailSubscriber[];
  affiliateApplications: AffiliateApplication[];
  partnerInquiries: PartnerInquiry[];
  contactMessages: ContactMessage[];
  deviceNotifications: DeviceNotification[];
}

export async function fetchAdminOverviewFromFirestore(): Promise<AdminOverviewData> {
  try {
    const [
      colSnap,
      prodSnap,
      orderSnap,
      commentSnap,
      testSnap,
      newsSnap,
      emailSubSnap,
      affSnap,
      partSnap,
      msgSnap,
      notifSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'collections')),
      getDocs(collection(db, 'products')),
      getDocs(collection(db, 'orders')),
      getDocs(collection(db, 'comments')),
      getDocs(collection(db, 'testimonials')),
      getDocs(collection(db, 'newsletterSubscribers')),
      getDocs(collection(db, 'emailSubscribers')),
      getDocs(collection(db, 'affiliateApplications')),
      getDocs(collection(db, 'partnerInquiries')),
      getDocs(collection(db, 'contactMessages')),
      getDocs(collection(db, 'deviceNotifications')).catch(() => null),
    ]);

    return {
      collections: colSnap.docs.map((d) => mapCollection(d.id, d.data())),
      products: prodSnap.docs.map((d) => mapProduct(d.id, d.data())),
      orders: sortNewestFirst(orderSnap.docs.map((d) => mapOrder(d.id, d.data()))),
      comments: sortNewestFirst(commentSnap.docs.map((d) => mapComment(d.id, d.data()))),
      testimonials: sortNewestFirst(testSnap.docs.map((d) => mapTestimonial(d.id, d.data()))),
      newsletterSubscribers: sortNewestFirst(
        newsSnap.docs.map((d) => ({
          id: d.id,
          whatsappNumber: String(d.data().whatsappNumber || ''),
          createdAt: toIsoDate(d.data().createdAt),
        }))
      ),
      emailSubscribers: sortNewestFirst(
        emailSubSnap.docs.map((d) => ({
          id: d.id,
          email: String(d.data().email || ''),
          name: typeof d.data().name === 'string' && d.data().name ? d.data().name : undefined,
          uid: typeof d.data().uid === 'string' ? d.data().uid : null,
          source: d.data().source === 'google_signin' ? 'google_signin' : 'email_form',
          subscribed: d.data().subscribed !== false,
          createdAt: toIsoDate(d.data().createdAt),
        }))
      ),
      affiliateApplications: sortNewestFirst(
        affSnap.docs.map((d) => ({
          id: d.id,
          fullName: String(d.data().fullName || ''),
          whatsappNumber: String(d.data().whatsappNumber || ''),
          socialHandle: String(d.data().socialHandle || ''),
          platform: String(d.data().platform || ''),
          audienceNote: String(d.data().audienceNote || ''),
          status: (d.data().status as AffiliateApplication['status']) || 'pending',
          createdAt: toIsoDate(d.data().createdAt),
        }))
      ),
      partnerInquiries: sortNewestFirst(
        partSnap.docs.map((d) => ({
          id: d.id,
          organizationName: String(d.data().organizationName || ''),
          contactName: String(d.data().contactName || ''),
          emailOrPhone: String(d.data().emailOrPhone || ''),
          partnershipType: String(d.data().partnershipType || ''),
          proposal: String(d.data().proposal || ''),
          status: (d.data().status as PartnerInquiry['status']) || 'pending',
          createdAt: toIsoDate(d.data().createdAt),
        }))
      ),
      contactMessages: sortNewestFirst(
        msgSnap.docs.map((d) => ({
          id: d.id,
          name: String(d.data().name || ''),
          contact: String(d.data().contact || ''),
          subject: String(d.data().subject || ''),
          message: String(d.data().message || ''),
          createdAt: toIsoDate(d.data().createdAt),
        }))
      ),
      deviceNotifications: notifSnap
        ? sortNewestFirst(notifSnap.docs.map((d) => mapDeviceNotification(d.id, d.data())))
        : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin/overview');
  }
}

export async function publishDeviceNotificationInFirestore(input: {
  title: string;
  body: string;
  category: DeviceNotification['category'];
  url: string;
  sentBy?: string;
  idToken?: string | null;
}): Promise<DeviceNotification> {
  const title = sanitizeStr(input.title, 100);
  const body = sanitizeStr(input.body, 260);
  const category = input.category;
  const url = input.url.startsWith('/#') || input.url === '/' ? input.url : '/#shop';

  if (title.length < 2 || body.length < 4) {
    throw new Error('Notification title and message body are required.');
  }

  const id = makeId('notif');

  try {
    await setDoc(doc(db, 'deviceNotifications', id), {
      id,
      title,
      body,
      category,
      url,
      sentBy: 'TFS Admin',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `deviceNotifications/${id}`);
  }

  if (input.idToken) {
    await fetch('/api/admin/device-notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.idToken}`,
      },
      body: JSON.stringify({ id, title, body, category, url }),
    }).catch(() => null);
  }

  return {
    id,
    title,
    body,
    category,
    url,
    sentBy: input.sentBy,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteDeviceNotificationInFirestore(
  id: string,
  idToken?: string | null
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'deviceNotifications', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `deviceNotifications/${id}`);
  }
  if (idToken) {
    await fetch(`/api/admin/device-notifications/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    }).catch(() => null);
  }
}

export async function saveCollectionInFirestore(
  input: {
    name: string;
    basePrice: number;
    tagline: string;
    description: string;
    coverImage: string;
    videos: string[];
    badge: ProductBadge;
    featured: boolean;
  },
  editingId: string | null
): Promise<void> {
  const name = sanitizeStr(input.name, 120);
  const basePrice = Number(input.basePrice);
  const tagline = sanitizeStr(input.tagline, 200);
  const description = sanitizeStr(input.description, 1500);
  const coverImage = sanitizeStr(input.coverImage, 600);
  const videos = input.videos.map((v) => sanitizeStr(v, 600)).filter(isSafeAssetUrl).slice(0, 10);

  if (name.length < 2 || !Number.isFinite(basePrice) || basePrice < 500) {
    throw new Error('Collection name (min 2 chars) and valid price (min ₦500) are required.');
  }
  if (!isSafeAssetUrl(coverImage)) {
    throw new Error('Please upload or provide a valid cover image path/URL.');
  }

  if (editingId) {
    try {
      await updateDoc(doc(db, 'collections', editingId), {
        slug: slugify(name),
        name,
        basePrice,
        tagline,
        description,
        coverImage,
        videos,
        badge: input.badge ?? null,
        featured: Boolean(input.featured),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `collections/${editingId}`);
    }
  } else {
    const id = `col-${slugify(name)}-${makeId('').slice(1, 5)}`.slice(0, 80);
    try {
      await setDoc(doc(db, 'collections', id), {
        id,
        slug: slugify(name),
        name,
        basePrice,
        tagline,
        description,
        coverImage,
        videos,
        badge: input.badge ?? null,
        featured: Boolean(input.featured),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `collections/${id}`);
    }
  }
}

export async function deleteCollectionInFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'collections', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `collections/${id}`);
  }
}

export async function saveProductInFirestore(
  input: {
    collectionId: string;
    name: string;
    price: number;
    colorway: string;
    stockCount: number;
    badge: ProductBadge;
    sizes: string[];
    images: string[];
    videos: string[];
    description: string;
    fitNotes: string;
  },
  editingId: string | null
): Promise<void> {
  const collectionId = sanitizeStr(input.collectionId, 128);
  const name = sanitizeStr(input.name, 140);
  const price = Number(input.price);
  const colorway = sanitizeStr(input.colorway, 120);
  const stockCount = Math.max(0, Math.min(100000, Math.round(Number(input.stockCount) || 0)));
  const sizes = input.sizes.map((s) => sanitizeStr(s, 16)).filter(Boolean).slice(0, 10);
  const images = input.images.map((u) => sanitizeStr(u, 600)).filter(isSafeAssetUrl).slice(0, 12);
  const videos = input.videos.map((u) => sanitizeStr(u, 600)).filter(isSafeAssetUrl).slice(0, 10);
  const description = sanitizeStr(input.description, 2000);
  const fitNotes = sanitizeStr(input.fitNotes, 400);

  if (!collectionId || name.length < 2 || !Number.isFinite(price) || price < 500) {
    throw new Error('Collection, product name, and valid price (min ₦500) are required.');
  }
  if (images.length === 0) {
    throw new Error('Please upload or paste at least one product image.');
  }
  if (sizes.length === 0) {
    throw new Error('Select at least one available size.');
  }

  if (editingId) {
    try {
      await updateDoc(doc(db, 'products', editingId), {
        collectionId,
        name,
        price,
        images,
        videos,
        sizes,
        colorway,
        stockCount,
        badge: input.badge ?? null,
        description,
        fitNotes,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${editingId}`);
    }
  } else {
    const id = makeId('prod');
    try {
      await setDoc(doc(db, 'products', id), {
        id,
        collectionId,
        name,
        price,
        images,
        videos,
        sizes,
        colorway,
        stockCount,
        badge: input.badge ?? null,
        description,
        fitNotes,
        reactions: { fire: 0, love: 0, drip: 0, clean: 0 },
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `products/${id}`);
    }
  }
}

export async function updateProductStockInFirestore(
  productId: string,
  stockCount: number
): Promise<void> {
  const safeCount = Math.max(0, Math.min(100000, Math.round(stockCount)));
  try {
    await updateDoc(doc(db, 'products', productId), { stockCount: safeCount });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function deleteProductInFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  patch: { paymentStatus?: PaymentStatus; shippingStatus?: ShippingStatus }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function moderateCommentInFirestore(
  commentId: string,
  status: 'approved' | 'hidden'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'comments', commentId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `comments/${commentId}`);
  }
}

export async function deleteCommentInFirestore(commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `comments/${commentId}`);
  }
}

export async function moderateTestimonialInFirestore(
  testimonialId: string,
  status: 'approved' | 'hidden'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'testimonials', testimonialId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `testimonials/${testimonialId}`);
  }
}

export async function deleteTestimonialInFirestore(testimonialId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'testimonials', testimonialId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `testimonials/${testimonialId}`);
  }
}

export async function updateAffiliateStatusInFirestore(
  id: string,
  status: 'pending' | 'approved' | 'declined'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'affiliateApplications', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `affiliateApplications/${id}`);
  }
}

export async function updatePartnerStatusInFirestore(
  id: string,
  status: 'pending' | 'reviewed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'partnerInquiries', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `partnerInquiries/${id}`);
  }
}
