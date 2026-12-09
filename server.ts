import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getUploadsDir, readStore, writeStore } from './src/server/store.ts';
import type {
  Collection,
  DeliveryOptionId,
  DeviceNotification,
  EmailSubscriber,
  Order,
  OrderItem,
  PaymentMethodId,
  PaymentStatus,
  Product,
  ProductBadge,
  ReactionKey,
  ShippingStatus,
} from './src/types.ts';

dotenv.config();

const PORT = 3000;

const DELIVERY_FEES: Record<DeliveryOptionId, number> = {
  pickup_ibadan: 0,
  delivery_ibadan: 1500,
  delivery_outside_ibadan: 4000,
};

const VALID_PAYMENT_METHODS: PaymentMethodId[] = [
  'bank_transfer',
  'pay_on_delivery',
  'whatsapp_concierge',
];

const VALID_PAYMENT_STATUSES: PaymentStatus[] = [
  'Pending',
  'Awaiting Transfer',
  'Paid',
  'Refunded',
];

const VALID_SHIPPING_STATUSES: ShippingStatus[] = [
  'Processing',
  'Packed in Ibadan',
  'Dispatched',
  'Delivered',
];

const VALID_REACTIONS: ReactionKey[] = ['fire', 'love', 'drip', 'clean'];
const VALID_NOTIF_CATEGORIES: DeviceNotification['category'][] = [
  'new_arrival',
  'restock',
  'promo',
  'announcement',
];

function sanitizeStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isSafeImagePath(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/api/uploads/') ||
    /^tfs:\/\/studio\/[a-zA-Z0-9_-]+$/.test(trimmed)
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

const ADMIN_EMAILS = new Set([
  'kingsleydeesilver@gmail.com',
  'ajibolaislamiyyah91@gmail.com',
]);

const FIREBASE_PROJECT_ID = (() => {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf-8');
    const cfg = JSON.parse(raw) as { projectId?: string };
    return cfg.projectId || '';
  } catch {
    return '';
  }
})();

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/.exec(cacheControl);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await res.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: Date.now() + maxAgeMs };
  return certs;
}

async function verifyFirebaseIdTokenPayload(
  token: string | undefined
): Promise<{ sub: string; email?: string; email_verified?: boolean; name?: string } | null> {
  if (!token || !FIREBASE_PROJECT_ID) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    const certs = await getGoogleCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    if (!verifier.verify(pem, Buffer.from(sigB64, 'base64url'))) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      email_verified: payload.email_verified,
      name: payload.name,
    };
  } catch {
    return null;
  }
}

async function verifyFirebaseAdminIdToken(
  token: string | undefined
): Promise<{ email: string } | null> {
  const payload = await verifyFirebaseIdTokenPayload(token);
  if (
    payload &&
    payload.email_verified === true &&
    payload.email &&
    ADMIN_EMAILS.has(payload.email.toLowerCase())
  ) {
    return { email: payload.email.toLowerCase() };
  }
  return null;
}

interface AdminRequest extends Request {
  adminEmail?: string;
}

async function requireAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const admin = await verifyFirebaseAdminIdToken(token);
  if (admin) {
    req.adminEmail = admin.email;
    next();
    return;
  }
  res.status(401).json({ error: 'Authorized administrator Google sign-in required.' });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (frame-compatible for AI Studio preview)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: '6mb' }));

  // Ensure store is initialized
  readStore();

  // Serve uploaded product images & videos safely with path confinement
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = sanitizeStr(req.params.filename, 120);
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|mp4|webm|mov)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }
    const uploadsDir = getUploadsDir();
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Public Catalog Snapshot
  app.get('/api/store', (_req, res) => {
    const store = readStore();
    res.json({
      collections: store.collections,
      products: store.products,
      comments: store.comments.filter((c) => c.status === 'approved'),
      testimonials: store.testimonials.filter((t) => t.status === 'approved'),
      deviceNotifications: store.deviceNotifications.slice(0, 10),
    });
  });

  // Lightweight Device Notification Endpoint (<1KB payload for background data efficiency)
  app.get('/api/notifications/latest', (_req, res) => {
    const store = readStore();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      notification: store.deviceNotifications[0] || null,
    });
  });

  app.get('/api/notifications', (_req, res) => {
    const store = readStore();
    res.json({
      notifications: store.deviceNotifications.slice(0, 20),
    });
  });

  // Product Reaction (Fire / Love / Drip / Clean)
  app.post('/api/products/:id/react', (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const reaction = req.body?.reaction as ReactionKey;
    if (!VALID_REACTIONS.includes(reaction)) {
      res.status(400).json({ error: 'Invalid reaction type.' });
      return;
    }
    const store = readStore();
    const product = store.products.find((p) => p.id === id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    product.reactions[reaction] = (product.reactions[reaction] || 0) + 1;
    writeStore(store);
    res.json({ reactions: product.reactions });
  });

  // Product Comment Submission (Open to All Shoppers)
  app.post('/api/products/:id/comments', (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const authorName = sanitizeStr(req.body?.authorName, 80);
    const text = sanitizeStr(req.body?.text, 600);
    const reaction = VALID_REACTIONS.includes(req.body?.reaction)
      ? (req.body.reaction as ReactionKey)
      : undefined;

    if (!authorName || text.length < 2) {
      res.status(400).json({ error: 'Please provide your name and a comment.' });
      return;
    }
    const store = readStore();
    const product = store.products.find((p) => p.id === id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const comment = {
      id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
      productId: id,
      authorName,
      text,
      reaction,
      status: 'approved' as const,
      createdAt: new Date().toISOString(),
    };
    store.comments.unshift(comment);
    if (reaction) {
      product.reactions[reaction] = (product.reactions[reaction] || 0) + 1;
    }
    writeStore(store);
    res.status(201).json({ comment, reactions: product.reactions });
  });

  // Order Checkout Submission
  app.post('/api/orders', (req, res) => {
    const customerName = sanitizeStr(req.body?.customerName, 100);
    const whatsappPhone = sanitizeStr(req.body?.whatsappPhone, 30);
    const deliveryAddress = sanitizeStr(req.body?.deliveryAddress, 300);
    const deliveryOption = req.body?.deliveryOption as DeliveryOptionId;
    const paymentMethod = req.body?.paymentMethod as PaymentMethodId;
    const notes = sanitizeStr(req.body?.notes, 400);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName || !whatsappPhone) {
      res.status(400).json({ error: 'Name and WhatsApp/Phone number are required.' });
      return;
    }
    if (!(deliveryOption in DELIVERY_FEES)) {
      res.status(400).json({ error: 'Select a valid delivery option.' });
      return;
    }
    if (deliveryOption !== 'pickup_ibadan' && !deliveryAddress) {
      res.status(400).json({ error: 'Delivery address is required for dispatch.' });
      return;
    }
    if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400).json({ error: 'Select a valid payment method.' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'Cart must contain at least one valid item.' });
      return;
    }

    const store = readStore();
    const verifiedItems: OrderItem[] = [];

    for (const rawItem of rawItems) {
      const productId = sanitizeStr(rawItem?.productId, 80);
      const size = sanitizeStr(rawItem?.size, 15);
      const quantity = Number(rawItem?.quantity);

      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        res.status(400).json({ error: 'Invalid item quantity.' });
        return;
      }
      const product = store.products.find((p) => p.id === productId);
      if (!product) {
        res.status(400).json({ error: 'One or more products are no longer available.' });
        return;
      }
      if (!product.sizes.includes(size)) {
        res.status(400).json({ error: `Invalid size selected for ${product.name}.` });
        return;
      }
      const collection = store.collections.find((c) => c.id === product.collectionId);
      verifiedItems.push({
        productId: product.id,
        productName: product.name,
        collectionName: collection?.name || 'TFS Collection',
        image: product.images[0] || collection?.coverImage || '',
        size,
        quantity,
        unitPrice: product.price,
      });
    }

    const subtotal = verifiedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const deliveryFee = DELIVERY_FEES[deliveryOption];
    const total = subtotal + deliveryFee;

    const order: Order = {
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: `TFS-${1043 + store.orders.length}`,
      customerName,
      whatsappPhone,
      deliveryAddress:
        deliveryOption === 'pickup_ibadan'
          ? deliveryAddress || 'Ibadan Atelier Pickup'
          : deliveryAddress,
      deliveryOption,
      deliveryFee,
      paymentMethod,
      items: verifiedItems,
      subtotal,
      total,
      paymentStatus: paymentMethod === 'bank_transfer' ? 'Awaiting Transfer' : 'Pending',
      shippingStatus: 'Processing',
      notes: notes || undefined,
      createdAt: new Date().toISOString(),
    };

    store.orders.unshift(order);
    writeStore(store);
    res.status(201).json({ order });
  });

  // Customer Testimonials
  app.post('/api/testimonials', (req, res) => {
    const customerName = sanitizeStr(req.body?.customerName, 80);
    const location = sanitizeStr(req.body?.location, 80);
    const itemPurchased = sanitizeStr(req.body?.itemPurchased, 120);
    const quote = sanitizeStr(req.body?.quote, 500);
    const rating = Math.min(5, Math.max(1, Number(req.body?.rating) || 5));

    if (!customerName || !quote) {
      res.status(400).json({ error: 'Name and review text are required.' });
      return;
    }

    const store = readStore();
    const testimonial = {
      id: `test-${crypto.randomUUID().slice(0, 8)}`,
      customerName,
      location: location || 'Nigeria',
      itemPurchased: itemPurchased || 'TFS Collection',
      quote,
      rating,
      status: 'approved' as const,
      createdAt: new Date().toISOString(),
    };
    store.testimonials.unshift(testimonial);
    writeStore(store);
    res.status(201).json({ testimonial });
  });

  // WhatsApp Newsletter
  app.post('/api/newsletter', (req, res) => {
    const whatsappNumber = sanitizeStr(req.body?.whatsappNumber, 30);
    if (!whatsappNumber || whatsappNumber.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Enter a valid WhatsApp phone number.' });
      return;
    }
    const store = readStore();
    const exists = store.newsletterSubscribers.some(
      (s) => s.whatsappNumber.toLowerCase() === whatsappNumber.toLowerCase()
    );
    if (!exists) {
      store.newsletterSubscribers.unshift({
        id: `sub-${crypto.randomUUID().slice(0, 8)}`,
        whatsappNumber,
        createdAt: new Date().toISOString(),
      });
      writeStore(store);
    }
    res.status(201).json({ ok: true });
  });

  // Voluntary Customer Email Updates & Gmail Sign-In Opt-In
  app.post('/api/email-subscribers', async (req, res) => {
    const authHeader = req.headers.authorization;
    const idToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const verifiedToken = await verifyFirebaseIdTokenPayload(idToken);

    const rawEmail =
      verifiedToken?.email_verified && verifiedToken.email
        ? verifiedToken.email
        : sanitizeStr(req.body?.email, 160);
    const email = rawEmail.trim().toLowerCase();

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const name = sanitizeStr(verifiedToken?.name || req.body?.name, 100) || undefined;
    const source: EmailSubscriber['source'] = verifiedToken ? 'google_signin' : 'email_form';
    const uid = verifiedToken?.sub || null;

    const store = readStore();
    const existingIdx = store.emailSubscribers.findIndex(
      (s) => s.email.toLowerCase() === email
    );

    if (existingIdx !== -1) {
      const existing = store.emailSubscribers[existingIdx];
      store.emailSubscribers[existingIdx] = {
        ...existing,
        name: name || existing.name,
        uid: uid || existing.uid,
        source: verifiedToken ? 'google_signin' : existing.source,
        subscribed: true,
      };
      writeStore(store);
      res.json({ ok: true, subscriber: store.emailSubscribers[existingIdx] });
      return;
    }

    const subscriber: EmailSubscriber = {
      id: `esub-${crypto.randomUUID().slice(0, 8)}`,
      email,
      name,
      uid,
      source,
      subscribed: true,
      createdAt: new Date().toISOString(),
    };
    store.emailSubscribers.unshift(subscriber);
    writeStore(store);
    res.status(201).json({ ok: true, subscriber });
  });

  // Affiliate Application
  app.post('/api/affiliates', (req, res) => {
    const fullName = sanitizeStr(req.body?.fullName, 100);
    const whatsappNumber = sanitizeStr(req.body?.whatsappNumber, 30);
    const socialHandle = sanitizeStr(req.body?.socialHandle, 100);
    const platform = sanitizeStr(req.body?.platform, 40) || 'Instagram / TikTok';
    const audienceNote = sanitizeStr(req.body?.audienceNote, 400);

    if (!fullName || !whatsappNumber || !socialHandle) {
      res.status(400).json({ error: 'Name, WhatsApp number, and social handle are required.' });
      return;
    }
    const store = readStore();
    const application = {
      id: `aff-${crypto.randomUUID().slice(0, 8)}`,
      fullName,
      whatsappNumber,
      socialHandle,
      platform,
      audienceNote,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    store.affiliateApplications.unshift(application);
    writeStore(store);
    res.status(201).json({ application });
  });

  // Business Partner Inquiry
  app.post('/api/partners', (req, res) => {
    const organizationName = sanitizeStr(req.body?.organizationName, 120);
    const contactName = sanitizeStr(req.body?.contactName, 100);
    const emailOrPhone = sanitizeStr(req.body?.emailOrPhone, 100);
    const partnershipType = sanitizeStr(req.body?.partnershipType, 80) || 'Retail / Wholesale';
    const proposal = sanitizeStr(req.body?.proposal, 600);

    if (!organizationName || !contactName || !emailOrPhone || !proposal) {
      res.status(400).json({ error: 'Please complete all partner inquiry fields.' });
      return;
    }
    const store = readStore();
    const inquiry = {
      id: `prt-${crypto.randomUUID().slice(0, 8)}`,
      organizationName,
      contactName,
      emailOrPhone,
      partnershipType,
      proposal,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    store.partnerInquiries.unshift(inquiry);
    writeStore(store);
    res.status(201).json({ inquiry });
  });

  // Contact Message
  app.post('/api/contact', (req, res) => {
    const name = sanitizeStr(req.body?.name, 100);
    const contact = sanitizeStr(req.body?.contact, 120);
    const subject = sanitizeStr(req.body?.subject, 120) || 'General Inquiry';
    const message = sanitizeStr(req.body?.message, 800);

    if (!name || !contact || !message) {
      res.status(400).json({ error: 'Name, contact info, and message are required.' });
      return;
    }
    const store = readStore();
    const entry = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      name,
      contact,
      subject,
      message,
      createdAt: new Date().toISOString(),
    };
    store.contactMessages.unshift(entry);
    writeStore(store);
    res.status(201).json({ entry });
  });

  // =============================================
  // ADMIN DASHBOARD (Verified Google Auth Only)
  // =============================================

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      collections: store.collections,
      products: store.products,
      orders: store.orders,
      comments: store.comments,
      testimonials: store.testimonials,
      newsletterSubscribers: store.newsletterSubscribers,
      emailSubscribers: store.emailSubscribers,
      affiliateApplications: store.affiliateApplications,
      partnerInquiries: store.partnerInquiries,
      contactMessages: store.contactMessages,
      deviceNotifications: store.deviceNotifications,
    });
  });

  // Publish Device Notification Broadcast Anytime
  app.post('/api/admin/device-notifications', requireAdmin, (req: AdminRequest, res) => {
    const title = sanitizeStr(req.body?.title, 100);
    const body = sanitizeStr(req.body?.body, 260);
    const category = VALID_NOTIF_CATEGORIES.includes(req.body?.category)
      ? (req.body.category as DeviceNotification['category'])
      : 'announcement';
    const rawUrl = sanitizeStr(req.body?.url, 120);
    const url = rawUrl.startsWith('/#') || rawUrl === '/' ? rawUrl : '/#shop';

    if (title.length < 2 || body.length < 4) {
      res.status(400).json({ error: 'Notification title and message are required.' });
      return;
    }

    const store = readStore();
    const notification: DeviceNotification = {
      id: sanitizeStr(req.body?.id, 80) || `notif-${crypto.randomUUID().slice(0, 8)}`,
      title,
      body,
      category,
      url,
      sentBy: req.adminEmail,
      createdAt: new Date().toISOString(),
    };
    store.deviceNotifications.unshift(notification);
    store.deviceNotifications = store.deviceNotifications.slice(0, 50);
    writeStore(store);
    res.status(201).json({ notification });
  });

  app.delete('/api/admin/device-notifications/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    store.deviceNotifications = store.deviceNotifications.filter((n) => n.id !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Protected Image Upload
  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, or WEBP images are supported.' });
      return;
    }
    const extRaw = match[1].toLowerCase();
    const ext = extRaw === 'jpeg' ? 'jpg' : extRaw;
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be smaller than 4MB.' });
      return;
    }

    const isPng =
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    const isJpg =
      buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isWebp =
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';

    if (!isPng && !isJpg && !isWebp) {
      res.status(400).json({ error: 'Invalid image binary signature.' });
      return;
    }

    const uploadsDir = getUploadsDir();
    const filename = `tfs_${crypto.randomUUID().slice(0, 12)}.${ext}`;
    const dest = path.resolve(uploadsDir, filename);
    if (!dest.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(dest, buffer);
    res.status(201).json({ url: `/api/uploads/${filename}` });
  });

  // Protected Video Upload
  app.post(
    '/api/admin/upload-video',
    requireAdmin,
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: '25mb',
    }),
    (req, res) => {
      const buffer = req.body;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        res.status(400).json({ error: 'Empty video payload.' });
        return;
      }
      if (buffer.length > 25 * 1024 * 1024) {
        res.status(400).json({ error: 'Video must be smaller than 25MB.' });
        return;
      }

      const isFtyp =
        buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
      const isWebm =
        buffer.length >= 4 &&
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3;

      if (!isFtyp && !isWebm) {
        res.status(400).json({ error: 'Only valid MP4, MOV, or WEBM video files are supported.' });
        return;
      }

      let ext = 'mp4';
      if (isWebm) {
        ext = 'webm';
      } else if (buffer.subarray(8, 12).toString('ascii') === 'qt  ') {
        ext = 'mov';
      }

      const uploadsDir = getUploadsDir();
      const filename = `tfs_vid_${crypto.randomUUID().slice(0, 12)}.${ext}`;
      const dest = path.resolve(uploadsDir, filename);
      if (!dest.startsWith(uploadsDir + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      fs.writeFileSync(dest, buffer);
      res.status(201).json({ url: `/api/uploads/${filename}` });
    }
  );

  // Collection Management
  app.post('/api/admin/collections', requireAdmin, (req, res) => {
    const name = sanitizeStr(req.body?.name, 100);
    const basePrice = Number(req.body?.basePrice);
    const tagline = sanitizeStr(req.body?.tagline, 180);
    const description = sanitizeStr(req.body?.description, 800);
    const coverImage = sanitizeStr(req.body?.coverImage, 400);
    const rawVideos = Array.isArray(req.body?.videos) ? req.body.videos : [];
    const videos = rawVideos
      .map((u: unknown) => sanitizeStr(u, 400))
      .filter((u: string) => isSafeImagePath(u));
    const badge = (['New Arrivals', 'Best Seller', 'Low Stock'].includes(req.body?.badge)
      ? req.body.badge
      : null) as ProductBadge;
    const featured = Boolean(req.body?.featured);

    if (!name || !Number.isFinite(basePrice) || basePrice <= 0) {
      res.status(400).json({ error: 'Valid collection name and price are required.' });
      return;
    }
    if (!isSafeImagePath(coverImage)) {
      res.status(400).json({ error: 'Valid cover image URL or upload is required.' });
      return;
    }

    const store = readStore();
    const collection: Collection = {
      id: `col-${crypto.randomUUID().slice(0, 8)}`,
      slug: slugify(name) || `collection-${Date.now()}`,
      name,
      basePrice: Math.round(basePrice),
      tagline: tagline || 'Signature TFS Craftsmanship',
      description: description || tagline || name,
      coverImage,
      videos: videos.length > 0 ? videos : undefined,
      badge,
      featured,
      createdAt: new Date().toISOString(),
    };
    store.collections.push(collection);
    writeStore(store);
    res.status(201).json({ collection });
  });

  app.put('/api/admin/collections/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    const idx = store.collections.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    const existing = store.collections[idx];
    const name = sanitizeStr(req.body?.name, 100) || existing.name;
    const basePrice = Number(req.body?.basePrice);
    const coverImage = sanitizeStr(req.body?.coverImage, 400);
    const rawVideos = Array.isArray(req.body?.videos) ? req.body.videos : null;
    const validVideos = rawVideos
      ? rawVideos
          .map((u: unknown) => sanitizeStr(u, 400))
          .filter((u: string) => isSafeImagePath(u))
      : existing.videos || [];

    store.collections[idx] = {
      ...existing,
      name,
      slug: slugify(name) || existing.slug,
      basePrice: Number.isFinite(basePrice) && basePrice > 0 ? Math.round(basePrice) : existing.basePrice,
      tagline: sanitizeStr(req.body?.tagline, 180) || existing.tagline,
      description: sanitizeStr(req.body?.description, 800) || existing.description,
      coverImage: coverImage && isSafeImagePath(coverImage) ? coverImage : existing.coverImage,
      videos: validVideos.length > 0 ? validVideos : undefined,
      badge:
        req.body?.badge === null
          ? null
          : ['New Arrivals', 'Best Seller', 'Low Stock'].includes(req.body?.badge)
            ? req.body.badge
            : existing.badge,
      featured: typeof req.body?.featured === 'boolean' ? req.body.featured : existing.featured,
    };
    writeStore(store);
    res.json({ collection: store.collections[idx] });
  });

  app.delete('/api/admin/collections/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    const exists = store.collections.some((c) => c.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    store.collections = store.collections.filter((c) => c.id !== id);
    store.products = store.products.filter((p) => p.collectionId !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Product Management
  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const collectionId = sanitizeStr(req.body?.collectionId, 80);
    const name = sanitizeStr(req.body?.name, 120);
    const price = Number(req.body?.price);
    const colorway = sanitizeStr(req.body?.colorway, 80) || 'Signature';
    const stockCount = Math.max(0, Math.round(Number(req.body?.stockCount) || 15));
    const description = sanitizeStr(req.body?.description, 800);
    const fitNotes = sanitizeStr(req.body?.fitNotes, 300) || 'Unisex true-to-size cut.';
    const badge = (['New Arrivals', 'Best Seller', 'Low Stock'].includes(req.body?.badge)
      ? req.body.badge
      : null) as ProductBadge;
    const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
    const images = rawImages
      .map((u: unknown) => sanitizeStr(u, 400))
      .filter((u: string) => isSafeImagePath(u));
    const rawVideos = Array.isArray(req.body?.videos) ? req.body.videos : [];
    const videos = rawVideos
      .map((u: unknown) => sanitizeStr(u, 400))
      .filter((u: string) => isSafeImagePath(u));
    const rawSizes = Array.isArray(req.body?.sizes) ? req.body.sizes : ['S', 'M', 'L', 'XL'];
    const sizes = rawSizes
      .map((s: unknown) => sanitizeStr(s, 15))
      .filter((s: string) => s.length > 0);

    const store = readStore();
    if (!store.collections.some((c) => c.id === collectionId)) {
      res.status(400).json({ error: 'Select a valid collection.' });
      return;
    }
    if (!name || !Number.isFinite(price) || price <= 0 || images.length === 0) {
      res.status(400).json({ error: 'Product name, positive price, and at least one image are required.' });
      return;
    }

    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      collectionId,
      name,
      price: Math.round(price),
      images,
      videos: videos.length > 0 ? videos : undefined,
      sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
      colorway,
      stockCount,
      badge,
      description: description || name,
      fitNotes,
      reactions: { fire: 0, love: 0, drip: 0, clean: 0 },
      createdAt: new Date().toISOString(),
    };
    store.products.unshift(product);
    writeStore(store);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const existing = store.products[idx];
    const price = Number(req.body?.price);
    const rawImages = Array.isArray(req.body?.images) ? req.body.images : null;
    const validImages = rawImages
      ? rawImages
          .map((u: unknown) => sanitizeStr(u, 400))
          .filter((u: string) => isSafeImagePath(u))
      : existing.images;
    const rawVideos = Array.isArray(req.body?.videos) ? req.body.videos : null;
    const validVideos = rawVideos
      ? rawVideos
          .map((u: unknown) => sanitizeStr(u, 400))
          .filter((u: string) => isSafeImagePath(u))
      : existing.videos || [];
    const rawSizes = Array.isArray(req.body?.sizes) ? req.body.sizes : null;
    const validSizes = rawSizes
      ? rawSizes.map((s: unknown) => sanitizeStr(s, 15)).filter((s: string) => s.length > 0)
      : existing.sizes;
    const collectionId = sanitizeStr(req.body?.collectionId, 80);

    store.products[idx] = {
      ...existing,
      collectionId:
        collectionId && store.collections.some((c) => c.id === collectionId)
          ? collectionId
          : existing.collectionId,
      name: sanitizeStr(req.body?.name, 120) || existing.name,
      price: Number.isFinite(price) && price > 0 ? Math.round(price) : existing.price,
      images: validImages.length > 0 ? validImages : existing.images,
      videos: validVideos.length > 0 ? validVideos : undefined,
      sizes: validSizes.length > 0 ? validSizes : existing.sizes,
      colorway: sanitizeStr(req.body?.colorway, 80) || existing.colorway,
      stockCount:
        typeof req.body?.stockCount === 'number' && req.body.stockCount >= 0
          ? Math.round(req.body.stockCount)
          : existing.stockCount,
      badge:
        req.body?.badge === null
          ? null
          : ['New Arrivals', 'Best Seller', 'Low Stock'].includes(req.body?.badge)
            ? req.body.badge
            : existing.badge,
      description: sanitizeStr(req.body?.description, 800) || existing.description,
      fitNotes: sanitizeStr(req.body?.fitNotes, 300) || existing.fitNotes,
    };
    writeStore(store);
    res.json({ product: store.products[idx] });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    if (!store.products.some((p) => p.id === id)) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    store.products = store.products.filter((p) => p.id !== id);
    store.comments = store.comments.filter((c) => c.productId !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Order Management
  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    const order = store.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (VALID_PAYMENT_STATUSES.includes(req.body?.paymentStatus)) {
      order.paymentStatus = req.body.paymentStatus;
    }
    if (VALID_SHIPPING_STATUSES.includes(req.body?.shippingStatus)) {
      order.shippingStatus = req.body.shippingStatus;
    }
    writeStore(store);
    res.json({ order });
  });

  // Comment Moderation
  app.patch('/api/admin/comments/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const status = req.body?.status;
    if (status !== 'approved' && status !== 'hidden') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const store = readStore();
    const comment = store.comments.find((c) => c.id === id);
    if (!comment) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    comment.status = status;
    writeStore(store);
    res.json({ comment });
  });

  app.delete('/api/admin/comments/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    store.comments = store.comments.filter((c) => c.id !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Testimonial Moderation
  app.patch('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const status = req.body?.status;
    if (status !== 'approved' && status !== 'hidden') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const store = readStore();
    const testimonial = store.testimonials.find((t) => t.id === id);
    if (!testimonial) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    testimonial.status = status;
    writeStore(store);
    res.json({ testimonial });
  });

  app.delete('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const store = readStore();
    store.testimonials = store.testimonials.filter((t) => t.id !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Affiliate Status Update
  app.patch('/api/admin/affiliates/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const status = req.body?.status;
    if (!['pending', 'approved', 'declined'].includes(status)) {
      res.status(400).json({ error: 'Invalid affiliate status.' });
      return;
    }
    const store = readStore();
    const appItem = store.affiliateApplications.find((a) => a.id === id);
    if (!appItem) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    appItem.status = status;
    writeStore(store);
    res.json({ application: appItem });
  });

  // Partner Status Update
  app.patch('/api/admin/partners/:id', requireAdmin, (req, res) => {
    const id = sanitizeStr(req.params.id, 80);
    const status = req.body?.status;
    if (!['pending', 'reviewed'].includes(status)) {
      res.status(400).json({ error: 'Invalid partner status.' });
      return;
    }
    const store = readStore();
    const item = store.partnerInquiries.find((p) => p.id === id);
    if (!item) {
      res.status(404).json({ error: 'Partner inquiry not found.' });
      return;
    }
    item.status = status;
    writeStore(store);
    res.json({ inquiry: item });
  });

  // Sync Firestore Email Subscribers into Server Store
  app.post('/api/admin/email-subscribers/sync', requireAdmin, (req, res) => {
    const incoming = Array.isArray(req.body?.subscribers) ? req.body.subscribers : [];
    const store = readStore();
    let added = 0;

    for (const item of incoming) {
      const email = sanitizeStr(item?.email, 160).toLowerCase();
      if (!isValidEmail(email)) continue;
      const exists = store.emailSubscribers.some((s) => s.email.toLowerCase() === email);
      if (!exists) {
        store.emailSubscribers.unshift({
          id: sanitizeStr(item?.id, 80) || `esub-${crypto.randomUUID().slice(0, 8)}`,
          email,
          name: sanitizeStr(item?.name, 100) || undefined,
          uid: sanitizeStr(item?.uid, 128) || null,
          source: item?.source === 'google_signin' ? 'google_signin' : 'email_form',
          subscribed: item?.subscribed !== false,
          createdAt: sanitizeStr(item?.createdAt, 60) || new Date().toISOString(),
        });
        added += 1;
      }
    }
    if (added > 0) {
      writeStore(store);
    }
    res.json({ ok: true, added, emailSubscribers: store.emailSubscribers });
  });

  // Vite integration in dev vs static dist in production
  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const safeCode = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res
          .status(200)
          .setHeader('Content-Type', 'application/javascript; charset=utf-8')
          .send(safeCode);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Teni Fashion Styles server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
