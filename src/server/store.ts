import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AffiliateApplication,
  Collection,
  ContactMessage,
  DeviceNotification,
  EmailSubscriber,
  NewsletterSubscriber,
  Order,
  PartnerInquiry,
  Product,
  ProductComment,
  Testimonial,
} from '../types.ts';

export interface StoreData {
  collections: Collection[];
  products: Product[];
  comments: ProductComment[];
  orders: Order[];
  testimonials: Testimonial[];
  newsletterSubscribers: NewsletterSubscriber[];
  emailSubscribers: EmailSubscriber[];
  affiliateApplications: AffiliateApplication[];
  partnerInquiries: PartnerInquiry[];
  contactMessages: ContactMessage[];
  deviceNotifications: DeviceNotification[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

export function getUploadsDir(): string {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  return UPLOADS_DIR;
}

const PLAIN_REAL_IMG = '/assets/aistudio/WhatsApp_Image_2026-11-23_at_10.20.33_72e52c40.jpeg';
const KAMPALA_REAL_IMG = '/assets/aistudio/WhatsApp_Image_2026-11-23_at_10.14.35_05aaac0c.jpeg';
const STRIPE_REAL_IMG = '/assets/aistudio/WhatsApp_Image_2026-11-23_at_10.25.15_0410b966.jpeg';
const SHOWCASE_VIDEO = '/assets/aistudio/WhatsApp_Video_2026-11-23_at_17.00.51_3b81a05d.mp4';

function replaceLegacyAiPath(url: string, fallback = 'tfs://studio/plain-jorts'): string {
  if (!url || !url.startsWith('/src/assets/images/')) return url;
  if (url.includes('plain_joggers') || url.includes('plum_joggers')) return PLAIN_REAL_IMG;
  if (url.includes('kampala')) return KAMPALA_REAL_IMG;
  if (url.includes('stripe')) return STRIPE_REAL_IMG;
  if (url.includes('indigo_jorts')) return 'tfs://studio/plain-jorts-indigo';
  if (url.includes('sticker_jorts')) return 'tfs://studio/sticker-jorts';
  if (url.includes('plain_jorts')) return 'tfs://studio/plain-jorts';
  return fallback;
}

function createInitialData(): StoreData {
  const now = '2026-11-18T10:00:00.000Z';

  const collections: Collection[] = [
    {
      id: 'col-plain-joggers',
      slug: 'plain-joggers',
      name: 'Plain Joggers Collection',
      basePrice: 12000,
      tagline: 'Heavyweight brushed fleece in 8 signature solid colourways',
      description:
        'Clean, versatile unisex joggers crafted for everyday confidence. Available across Navy, Charcoal Grey, Sky Blue, Blush Pink, Emerald Green, Lilac Purple, Jet Black, and Deep Plum.',
      coverImage: PLAIN_REAL_IMG,
      videos: [SHOWCASE_VIDEO],
      badge: 'Best Seller',
      featured: true,
      createdAt: now,
    },
    {
      id: 'col-kampala-joggers',
      slug: 'kampala-joggers',
      name: 'Kampala Joggers Collection',
      basePrice: 14000,
      tagline: 'Artisanal hand-dyed Yoruba batik meets contemporary street tailoring',
      description:
        'Each pair in our Kampala Joggers Collection is individually hand-dyed in rich lilac, teal, rose-peach, royal plum, and slate indigo—making every piece subtly one of a kind while keeping an effortless unisex drape.',
      coverImage: KAMPALA_REAL_IMG,
      videos: [SHOWCASE_VIDEO],
      badge: 'Best Seller',
      featured: true,
      createdAt: now,
    },
    {
      id: 'col-stripe-joggers',
      slug: 'stripe-joggers',
      name: 'Stripe Joggers Collection',
      basePrice: 14000,
      tagline: 'Crisp double white side-seam striping across 8 bold colourways',
      description:
        'Tailored contrast double-stripe joggers elevate classic comfort into statement dressing. Built to pair effortlessly with crisp tees, oversized shirts, or structured jackets.',
      coverImage: STRIPE_REAL_IMG,
      badge: 'New Arrivals',
      featured: true,
      createdAt: now,
    },
    {
      id: 'col-plain-jorts',
      slug: 'plain-jorts',
      name: 'Plain Jorts Collection',
      basePrice: 10000,
      tagline: 'Wide-cut knee-skimming denim & twill shorts with clean topstitching',
      description:
        'Designed for Nigerian weather and effortless street presence. Mid-to-heavyweight washed cotton denim jorts with structured patch pockets, roomy leg opening, and durable brass hardware.',
      coverImage: 'tfs://studio/plain-jorts',
      badge: 'New Arrivals',
      featured: true,
      createdAt: now,
    },
    {
      id: 'col-sticker-jorts',
      slug: 'sticker-jorts',
      name: 'Sticker Jorts Collection',
      basePrice: 12000,
      tagline: 'Embroidered street-art emblem & graphic patch denim jorts',
      description:
        'Bold woven patches, amethyst-accented motifs, and vintage indigo washes come together in our signature Sticker Jorts. Statement craftsmanship without the luxury markup.',
      coverImage: 'tfs://studio/sticker-jorts',
      badge: 'Low Stock',
      featured: true,
      createdAt: now,
    },
  ];

  const products: Product[] = [
    {
      id: 'prod-plain-obsidian',
      collectionId: 'col-plain-joggers',
      name: 'Signature Solid Plain Joggers (8 Colourways)',
      price: 12000,
      images: [PLAIN_REAL_IMG],
      videos: [SHOWCASE_VIDEO],
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colorway: 'Navy / Grey / Sky / Pink / Emerald / Lilac / Black / Plum',
      stockCount: 28,
      badge: 'Best Seller',
      description:
        'Our flagship plain joggers feature an elasticated smocked waist, deep side pockets, and crisp breathable cotton fleece across 8 standout shades.',
      fitNotes: 'Unisex relaxed-tapered fit. Specify your preferred colour in checkout notes or WhatsApp.',
      reactions: { fire: 42, love: 38, drip: 29, clean: 31 },
      createdAt: now,
    },
    {
      id: 'prod-plain-plum-slate',
      collectionId: 'col-plain-joggers',
      name: 'Royal Plum & Slate Duo Plain Joggers',
      price: 12000,
      images: [PLAIN_REAL_IMG],
      sizes: ['S', 'M', 'L', 'XL'],
      colorway: 'Royal Plum / Charcoal Slate',
      stockCount: 16,
      badge: 'New Arrivals',
      description:
        'Inspired directly by the TFS monogram palette, these tonal plum and charcoal plain joggers bring understated luxury to daily rotation.',
      fitNotes: 'Mid-rise elastic waistband with reinforced interior drawcord.',
      reactions: { fire: 24, love: 33, drip: 19, clean: 22 },
      createdAt: now,
    },
    {
      id: 'prod-kampala-amethyst',
      collectionId: 'col-kampala-joggers',
      name: 'Hand-Dyed Kampala Joggers Lineup',
      price: 14000,
      images: [KAMPALA_REAL_IMG],
      videos: [SHOWCASE_VIDEO],
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colorway: 'Ice Lilac / Teal / Peach Pink / Royal Plum / Slate Blue',
      stockCount: 14,
      badge: 'Best Seller',
      description:
        'Authentic hand-dyed Kampala artistry blended with modern streetwear tailoring. Rich colourfast pigments locked in through a three-stage wash.',
      fitNotes: 'Relaxed street cut with drawstring waist; pairs cleanly with monochrome tees.',
      reactions: { fire: 61, love: 54, drip: 47, clean: 36 },
      createdAt: now,
    },
    {
      id: 'prod-kampala-plum-dusk',
      collectionId: 'col-kampala-joggers',
      name: 'Dusk Violet Heritage Kampala Joggers',
      price: 14000,
      images: [KAMPALA_REAL_IMG],
      sizes: ['M', 'L', 'XL'],
      colorway: 'Deep Plum & Midnight',
      stockCount: 5,
      badge: 'Low Stock',
      description:
        'Small-batch Kampala dye pattern in moody evening plum and charcoal tones. Limited artisan run crafted in Southwest Nigeria.',
      fitNotes: 'Breathable cotton-rich weave ideal for warm evenings and studio days.',
      reactions: { fire: 28, love: 31, drip: 25, clean: 18 },
      createdAt: now,
    },
    {
      id: 'prod-stripe-lilac-noir',
      collectionId: 'col-stripe-joggers',
      name: 'Double-Stripe Track Joggers (8 Colourways)',
      price: 14000,
      images: [STRIPE_REAL_IMG],
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colorway: 'Navy / Grey / Sky / Pink / Emerald / Lilac / Black / Plum',
      stockCount: 19,
      badge: 'New Arrivals',
      description:
        'Crisp dual white side stripes down tailored heavyweight fabric in Navy, Grey, Sky Blue, Pink, Emerald, Lilac, Black, and Deep Plum.',
      fitNotes: 'Structured athletic-luxury fit with deep pockets and elasticated waist.',
      reactions: { fire: 35, love: 29, drip: 39, clean: 40 },
      createdAt: now,
    },
    {
      id: 'prod-stripe-obsidian-tailored',
      collectionId: 'col-stripe-joggers',
      name: 'Atelier Crease Stripe Track Joggers',
      price: 14000,
      images: [STRIPE_REAL_IMG],
      sizes: ['S', 'M', 'L', 'XL'],
      colorway: 'Noir / Lilac Ribbon Stripe',
      stockCount: 12,
      badge: null,
      description:
        'Minimalist tailored track joggers featuring subtle contrast side piping and clean ankle stack for effortless sneaker pairing.',
      fitNotes: 'True to size with generous stretch recovery.',
      reactions: { fire: 19, love: 22, drip: 21, clean: 25 },
      createdAt: now,
    },
    {
      id: 'prod-plain-jorts-charcoal',
      collectionId: 'col-plain-jorts',
      name: 'Washed Charcoal Utility Plain Jorts',
      price: 10000,
      images: ['tfs://studio/plain-jorts'],
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colorway: 'Washed Charcoal',
      stockCount: 32,
      badge: 'Best Seller',
      description:
        'Clean wide-leg knee-length charcoal denim jorts with oversized front utility pockets and reinforced contrast stitching.',
      fitNotes: 'Boxy knee-skimming cut for men and women. Check waist guide for exact fit.',
      reactions: { fire: 48, love: 39, drip: 34, clean: 44 },
      createdAt: now,
    },
    {
      id: 'prod-plain-jorts-indigo',
      collectionId: 'col-plain-jorts',
      name: 'Two-Tone Indigo Panel Plain Jorts',
      price: 10000,
      images: ['tfs://studio/plain-jorts-indigo'],
      sizes: ['S', 'M', 'L', 'XL'],
      colorway: 'Vintage Indigo / Slate Gusset',
      stockCount: 21,
      badge: 'New Arrivals',
      description:
        'Clean raw-edge hem denim jorts featuring subtle tonal slate side gussets for expanded movement and standout silhouette.',
      fitNotes: 'Relaxed hip and thigh room with structured belt loops.',
      reactions: { fire: 31, love: 27, drip: 28, clean: 30 },
      createdAt: now,
    },
    {
      id: 'prod-sticker-jorts-amethyst',
      collectionId: 'col-sticker-jorts',
      name: 'Amethyst Emblem Sticker Jorts',
      price: 12000,
      images: ['tfs://studio/sticker-jorts'],
      sizes: ['S', 'M', 'L', 'XL'],
      colorway: 'Vintage Indigo / Violet Patches',
      stockCount: 6,
      badge: 'Low Stock',
      description:
        'Hand-placed woven embroidered patches in signature TFS purple and monochrome graphics across heavy enzyme-washed indigo denim.',
      fitNotes: 'Statement wide-leg cut; cold wash inside-out to keep embroidery crisp.',
      reactions: { fire: 55, love: 49, drip: 63, clean: 32 },
      createdAt: now,
    },
    {
      id: 'prod-sticker-jorts-monochrome',
      collectionId: 'col-sticker-jorts',
      name: 'Street Symphony Graphic Sticker Jorts',
      price: 12000,
      images: ['tfs://studio/sticker-jorts-graphic'],
      sizes: ['M', 'L', 'XL', 'XXL'],
      colorway: 'Deep Indigo Wash',
      stockCount: 9,
      badge: 'New Arrivals',
      description:
        'Layered street-art typography badges and distressed hem detailing built for festivals, shoots, and weekend statements.',
      fitNotes: 'Unisex streetwear block; looks sharp with boxy tees and crew socks.',
      reactions: { fire: 37, love: 30, drip: 44, clean: 26 },
      createdAt: now,
    },
  ];

  const comments: ProductComment[] = [
    {
      id: 'cmt-1',
      productId: 'prod-kampala-amethyst',
      authorName: 'Damilola O. (Bodija, Ibadan)',
      text: 'The purple tie-dye pattern is unreal in person. Fabric feels heavy and super soft—worth every naira.',
      reaction: 'fire',
      status: 'approved',
      createdAt: '2026-11-19T14:20:00.000Z',
    },
    {
      id: 'cmt-2',
      productId: 'prod-plain-obsidian',
      authorName: 'Tobi Adeyemi',
      text: 'Picked up two pairs in Ibadan and the fitting is clean. No shrinking after washing either.',
      reaction: 'clean',
      status: 'approved',
      createdAt: '2026-11-20T09:15:00.000Z',
    },
    {
      id: 'cmt-3',
      productId: 'prod-sticker-jorts-amethyst',
      authorName: 'Favour K. (Lekki, Lagos)',
      text: 'Delivered to Lagos in 48 hours! Everybody at the hangout asked where I got the sticker jorts.',
      reaction: 'drip',
      status: 'approved',
      createdAt: '2026-11-21T16:40:00.000Z',
    },
  ];

  const testimonials: Testimonial[] = [
    {
      id: 'test-1',
      customerName: 'Adebayo Oluwaseun',
      location: 'Akobo, Ibadan',
      itemPurchased: 'Kampala Joggers Collection',
      quote:
        'TFS nailed the balance between luxury finishing and honest pricing. Same-day delivery in Ibadan was smooth and my joggers fit straight out of the bag.',
      rating: 5,
      status: 'approved',
      createdAt: '2026-11-15T12:00:00.000Z',
    },
    {
      id: 'test-2',
      customerName: 'Zainab Balogun',
      location: 'UI Campus, Ibadan',
      itemPurchased: 'Plain Jorts Collection',
      quote:
        'Finally found wide-leg jorts that sit right at the waist and hit just at the knee. Clean stitching and zero loose threads.',
      rating: 5,
      status: 'approved',
      createdAt: '2026-11-17T15:30:00.000Z',
    },
    {
      id: 'test-3',
      customerName: 'Chinedu Eze',
      location: 'Wuse II, Abuja',
      itemPurchased: 'Stripe Joggers & Sticker Jorts',
      quote:
        'Ordered via the site and confirmed on WhatsApp. Package arrived in Abuja well-sealed with luxury energy from start to finish.',
      rating: 5,
      status: 'approved',
      createdAt: '2026-11-20T18:10:00.000Z',
    },
  ];

  const orders: Order[] = [
    {
      id: 'ord-sample-1',
      orderNumber: 'TFS-1042',
      customerName: 'Mayowa Ogunleye',
      whatsappPhone: '08034567890',
      deliveryAddress: '14 Ring Road, Challenge, Ibadan, Oyo State',
      deliveryOption: 'delivery_ibadan',
      deliveryFee: 1500,
      paymentMethod: 'bank_transfer',
      items: [
        {
          productId: 'prod-kampala-amethyst',
          productName: 'Hand-Dyed Kampala Joggers Lineup',
          collectionName: 'Kampala Joggers Collection',
          image: KAMPALA_REAL_IMG,
          size: 'L',
          quantity: 1,
          unitPrice: 14000,
        },
      ],
      subtotal: 14000,
      total: 15500,
      paymentStatus: 'Paid',
      shippingStatus: 'Delivered',
      createdAt: '2026-11-18T11:30:00.000Z',
    },
  ];

  const deviceNotifications: DeviceNotification[] = [
    {
      id: 'notif-welcome-1',
      title: 'Welcome to Teni Fashion Styles',
      body: 'Explore fresh Plain, Kampala & Stripe Joggers crafted in Ibadan from ₦10,000.',
      category: 'announcement',
      url: '/#shop',
      createdAt: now,
    },
  ];

  return {
    collections,
    products,
    comments,
    orders,
    testimonials,
    newsletterSubscribers: [],
    emailSubscribers: [],
    affiliateApplications: [],
    partnerInquiries: [],
    contactMessages: [],
    deviceNotifications,
  };
}

let cachedStore: StoreData | null = null;

export function readStore(): StoreData {
  if (cachedStore) return cachedStore;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  getUploadsDir();
  if (!fs.existsSync(STORE_FILE)) {
    const initial = createInitialData();
    writeStore(initial);
    cachedStore = initial;
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const defaults = createInitialData();
    const cleanedCollections = (parsed.collections || defaults.collections).map((c) => ({
      ...c,
      coverImage: replaceLegacyAiPath(c.coverImage),
    }));
    const cleanedProducts = (parsed.products || defaults.products).map((p) => {
      const nextImgs = Array.from(
        new Set(p.images.map((img) => replaceLegacyAiPath(img)).filter(Boolean))
      );
      return {
        ...p,
        images: nextImgs.length > 0 ? nextImgs : ['tfs://studio/plain-jorts'],
      };
    });
    const normalized: StoreData = {
      ...defaults,
      ...parsed,
      collections: cleanedCollections,
      products: cleanedProducts,
      emailSubscribers: Array.isArray(parsed.emailSubscribers) ? parsed.emailSubscribers : [],
      deviceNotifications: Array.isArray(parsed.deviceNotifications)
        ? parsed.deviceNotifications
        : defaults.deviceNotifications,
    };
    cachedStore = normalized;
    return normalized;
  } catch {
    const fallback = createInitialData();
    writeStore(fallback);
    cachedStore = fallback;
    return fallback;
  }
}

export function writeStore(next: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${STORE_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
  cachedStore = next;
}
