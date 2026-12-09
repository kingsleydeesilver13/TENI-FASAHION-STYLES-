import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Heart,
  Instagram,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Play,
  Send,
  Share2,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AlertPermissionState } from '../hooks/useDeviceNotifications.ts';
import {
  registerEmailSubscriberInFirestore,
  submitTestimonialInFirestore,
  subscribeNewsletterInFirestore,
} from '../lib/firestoreStore.ts';
import { BRAND_INFO, buildWhatsAppUrl, formatNaira } from '../lib/format.ts';
import type { SeasonalTheme } from '../lib/seasonal.ts';
import { REAL_MEDIA } from '../lib/seedData.ts';
import type { Collection, Product, Testimonial } from '../types.ts';
import { DeviceAlertButton, PWAInstallButton } from './PWAControls.tsx';
import { SeasonalGreetingBanner, SeasonalHeroBackground } from './SeasonalBackdrop.tsx';
import { SmartImage } from './SmartImage.tsx';

interface HomeViewProps {
  collections: Collection[];
  products: Product[];
  testimonials: Testimonial[];
  wishlistIds: string[];
  seasonalTheme: SeasonalTheme;
  customerUser: { email: string; name?: string | null } | null;
  customerAuthLoading: boolean;
  deviceAlertState: {
    supported: boolean;
    permission: AlertPermissionState;
    enabled: boolean;
    enabling: boolean;
    onEnable: () => Promise<{ ok: boolean; message: string }>;
    onDisable: () => void;
  };
  onShowToast: (msg: string) => void;
  onCustomerGoogleSignIn: () => Promise<void>;
  onCustomerSignOut: () => Promise<void>;
  onToggleWishlist: (productId: string) => void;
  onOpenShop: () => void;
  onOpenCollection: (collectionId: string) => void;
  onOpenProduct: (productId: string) => void;
  onQuickAdd: (product: Product, size: string) => void;
  onShare: (title: string, subtitle: string, path: string) => void;
  onNavigatePage: (page: 'about' | 'contact' | 'affiliates' | 'partners') => void;
  onTestimonialAdded: (t: Testimonial) => void;
}

const FAQ_ITEMS = [
  {
    q: 'How do I order from Teni Fashion Styles?',
    a: 'Browse any collection, open the piece you love, pick your size, and tap Add to Cart. You can complete checkout directly on the website or tap the WhatsApp button to confirm with our Ibadan team on 08164201053.',
  },
  {
    q: 'How long does delivery take?',
    a: 'Pickups in Ibadan are ready within 2–4 hours. Doorstep deliveries within Ibadan arrive same-day or next-day. Nationwide deliveries outside Ibadan (Lagos, Abuja, Port Harcourt, Ogun, and beyond) arrive in 1–3 business days.',
  },
  {
    q: 'How do I pay for my order?',
    a: 'We accept Bank Transfer (account details appear immediately on your order confirmation), Pay on Delivery for verified Ibadan orders, and guided payment confirmation via WhatsApp.',
  },
  {
    q: 'Can I exchange or return an item?',
    a: 'Yes. Unworn items with original tags in clean condition can be exchanged for a different size or returned within 48 hours of delivery. Message us on WhatsApp (08164201053) with your order number.',
  },
];

export function HomeView({
  collections,
  products,
  testimonials,
  wishlistIds,
  seasonalTheme,
  customerUser,
  customerAuthLoading,
  deviceAlertState,
  onShowToast,
  onCustomerGoogleSignIn,
  onCustomerSignOut,
  onToggleWishlist,
  onOpenShop,
  onOpenCollection,
  onOpenProduct,
  onQuickAdd,
  onShare,
  onNavigatePage,
  onTestimonialAdded,
}: HomeViewProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [updatesChannel, setUpdatesChannel] = useState<'email' | 'whatsapp'>('email');
  const [emailInput, setEmailInput] = useState('');
  const [emailNameInput, setEmailNameInput] = useState('');
  const [emailMsg, setEmailMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingEmail, setSubmittingEmail] = useState(false);

  const [whatsappInput, setWhatsappInput] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingNews, setSubmittingNews] = useState(false);

  const [reviewName, setReviewName] = useState(customerUser?.name || '');
  const [reviewLocation, setReviewLocation] = useState('');
  const [reviewItem, setReviewItem] = useState(collections[0]?.name || 'Kampala Joggers Collection');
  const [reviewQuote, setReviewQuote] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewMsg, setReviewMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (customerUser?.name && !reviewName) {
      setReviewName(customerUser.name);
    }
  }, [customerUser?.name, reviewName]);

  const bestSellers = products
    .filter((p) => p.badge === 'Best Seller' || p.badge === 'New Arrivals')
    .slice(0, 4);

  const socialGallery = [
    {
      title: 'Plain Joggers Lineup',
      platform: 'Instagram · @Teni fashion styles',
      type: 'image' as const,
      src: REAL_MEDIA.plainJoggers,
      productId: products.find((p) => p.collectionId === 'col-plain-joggers')?.id || products[0]?.id,
    },
    {
      title: 'Kampala Atelier Drop',
      platform: 'TikTok · @Teni fashion styles',
      type: 'image' as const,
      src: REAL_MEDIA.kampalaJoggers,
      productId: products.find((p) => p.collectionId === 'col-kampala-joggers')?.id || products[0]?.id,
    },
    {
      title: 'Stripe Joggers Colourways',
      platform: 'Instagram · @Teni fashion styles',
      type: 'image' as const,
      src: REAL_MEDIA.stripeJoggers,
      productId: products.find((p) => p.collectionId === 'col-stripe-joggers')?.id || products[0]?.id,
    },
    {
      title: 'TFS Studio Lookbook Reel',
      platform: 'TikTok · @Teni fashion styles',
      type: 'video' as const,
      src: REAL_MEDIA.showcaseVideo,
      productId: products.find((p) => p.collectionId === 'col-kampala-joggers')?.id || products[0]?.id,
    },
  ];

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterMsg(null);
    setSubmittingNews(true);
    try {
      await subscribeNewsletterInFirestore(whatsappInput);
      setNewsletterMsg({
        type: 'ok',
        text: 'Welcome to TFS Updates! You will receive new drop alerts on WhatsApp.',
      });
      setWhatsappInput('');
    } catch (err) {
      setNewsletterMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to subscribe.',
      });
    } finally {
      setSubmittingNews(false);
    }
  };

  const handleEmailDropSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    setSubmittingEmail(true);
    try {
      await registerEmailSubscriberInFirestore({
        email: emailInput,
        name: emailNameInput,
        source: 'email_form',
      });
      setEmailMsg({
        type: 'ok',
        text: `Saved! ${emailInput.trim().toLowerCase()} has joined the TFS VIP Drop List for new arrivals & collections.`,
      });
      setEmailInput('');
      setEmailNameInput('');
    } catch (err) {
      setEmailMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save email subscription.',
      });
    } finally {
      setSubmittingEmail(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg(null);
    setSubmittingReview(true);
    try {
      const testimonial = await submitTestimonialInFirestore({
        customerName: reviewName,
        location: reviewLocation,
        itemPurchased: reviewItem,
        quote: reviewQuote,
        rating: reviewRating,
      });
      onTestimonialAdded(testimonial);
      if (!customerUser?.name) {
        setReviewName('');
      }
      setReviewLocation('');
      setReviewQuote('');
      setReviewRating(5);
      setReviewMsg({ type: 'ok', text: 'Thank you! Your review is now live.' });
    } catch (err) {
      setReviewMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not submit review.',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-20 pb-20">
      {/* HERO SECTION — Real TFS Studio Media + Calendar Seasonal Overlay + PWA Download */}
      <section
        className={`relative overflow-hidden border-b border-[#E4D3F8] dark:border-[#2E1F45] ${
          seasonalTheme.mode === 'december'
            ? 'bg-gradient-to-br from-[#F4DCFF] via-[#FAF6FD] to-[#E6F4EC] dark:from-[#0B0711] dark:via-[#140D21] dark:to-[#0F1B17]'
            : seasonalTheme.mode === 'new_year'
              ? 'bg-gradient-to-br from-[#FAF1D6] via-[#FAF5FF] to-[#EAD1FF] dark:from-[#120D08] dark:via-[#150C24] dark:to-[#211038]'
              : 'bg-gradient-to-br from-[#F3DBFF] via-[#FAF5FF] to-[#EAD1FF] dark:from-[#0B0711] dark:via-[#150C24] dark:to-[#1F0E36]'
        }`}
      >
        <SeasonalHeroBackground theme={seasonalTheme} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <div className="flex items-center gap-3.5 mb-6">
                <div className="w-14 h-14 rounded-full overflow-hidden border border-[#6D11B8]/30 dark:border-[#9D4EDD]/40 shadow-sm shrink-0 bg-[#F2DBFF]">
                  <SmartImage
                    src={BRAND_INFO.logoPath}
                    alt="Teni Fashion Styles (TFS) Monogram"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-xs tracking-wide text-[#5A4970] dark:text-[#C7B3E0]">
                  <span>Ibadan, Oyo State, Nigeria</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>
                    {seasonalTheme.mode === 'standard'
                      ? 'Unisex Street & Atelier Wear'
                      : seasonalTheme.badgeLabel}
                  </span>
                </div>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-semibold leading-[1.05] tracking-tight text-[#0D0814] dark:text-[#F7F1FF] max-w-xl">
                Look Good, Feel Confident Without Robbing a Bank.
              </h1>

              <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#3E2F54] dark:text-[#CFC0E3] max-w-xl">
                {BRAND_INFO.mission}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#0D0814] hover:bg-[#6D11B8] dark:bg-[#9D4EDD] dark:hover:bg-[#8232C9] text-white text-sm font-semibold transition-colors shadow-sm whitespace-nowrap"
                >
                  Explore All Collections
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href={buildWhatsAppUrl('Hi TFS, I want to order from your collection.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-[#6D11B8]/35 dark:border-[#9D4EDD]/40 bg-white/80 dark:bg-[#140D1E]/80 hover:border-[#6D11B8] text-[#0D0814] dark:text-[#F7F1FF] text-sm font-medium transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
                  Order on WhatsApp
                </a>
                <PWAInstallButton variant="hero" />
              </div>

              {/* Voluntary Customer Gmail & Device Alerts Row */}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5A4970] dark:text-[#C7B3E0]">
                {customerUser ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#550A94] dark:text-[#E4C2FF]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Signed in with Gmail ({customerUser.email}) · VIP Perks Active
                  </span>
                ) : (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#6D11B8] dark:text-[#C77DFF]" />
                    <span>Optional VIP Perks:</span>
                    <button
                      type="button"
                      disabled={customerAuthLoading}
                      onClick={() => void onCustomerGoogleSignIn()}
                      className="font-semibold text-[#6D11B8] dark:text-[#C77DFF] hover:underline disabled:opacity-60"
                    >
                      {customerAuthLoading ? 'Connecting Gmail...' : 'Sign in with Gmail'}
                    </button>
                    <span>or</span>
                    <a
                      href="#tfs-updates-club"
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById('tfs-updates-club')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:underline"
                    >
                      drop your email
                    </a>
                  </span>
                )}

                <DeviceAlertButton
                  supported={deviceAlertState.supported}
                  permission={deviceAlertState.permission}
                  enabled={deviceAlertState.enabled}
                  enabling={deviceAlertState.enabling}
                  onEnable={deviceAlertState.onEnable}
                  onDisable={deviceAlertState.onDisable}
                  onStatusMessage={onShowToast}
                  compact
                />
              </div>

              <div className="mt-8 pt-6 border-t border-[#6D11B8]/15 dark:border-[#9D4EDD]/20 grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <p className="font-display text-2xl font-semibold tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                    {collections.length}
                  </p>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                    Signature Collections
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                    ₦10k–₦14k
                  </p>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                    Accessible Luxury
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                    Nationwide
                  </p>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                    Pickup & Delivery
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Real TFS Studio Photography Collage (Zero AI Images) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#6D11B8]/20 dark:border-[#9D4EDD]/30 shadow-xl min-h-[360px] lg:min-h-[480px] bg-[#140D1E] grid grid-cols-3 gap-1"
            >
              <div className="relative h-full overflow-hidden">
                <SmartImage
                  src={REAL_MEDIA.kampalaJoggers}
                  alt="TFS Hand-Dyed Kampala Joggers"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="relative h-full overflow-hidden">
                <SmartImage
                  src={REAL_MEDIA.plainJoggers}
                  alt="TFS Signature Solid Plain Joggers"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="relative h-full overflow-hidden">
                <SmartImage
                  src={REAL_MEDIA.stripeJoggers}
                  alt="TFS Double-Stripe Track Joggers"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0814]/85 via-[#0D0814]/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-xs text-[#E4C2FF]">TFS Real Studio Rack</p>
                  <p className="font-display text-2xl font-semibold">
                    Joggers & Jorts Crafted for Both Men & Women
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="px-4 py-2 rounded-lg bg-white/95 text-[#0D0814] hover:bg-[#F3DBFF] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Shop Now
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CALENDAR-DRIVEN DECEMBER FESTIVE OR JAN 1-15 NEW YEAR WISHES & PRAYERS BANNER */}
      <SeasonalGreetingBanner theme={seasonalTheme} />

      {/* FEATURED COLLECTIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              Curated Wardrobe Staples
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
              Featured Collections
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenShop}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#6D11B8] dark:text-[#C77DFF] hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            View all collections & filters
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {collections.map((col, idx) => {
            const count = products.filter((p) => p.collectionId === col.id).length;
            return (
              <motion.article
                key={col.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                className="group flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div
                  onClick={() => onOpenCollection(col.id)}
                  className="relative aspect-[3/4] overflow-hidden bg-[#F3EAFF] dark:bg-[#1D132B] cursor-pointer"
                >
                  <SmartImage
                    src={col.coverImage}
                    alt={col.name}
                    fallbackTitle={col.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-80 pointer-events-none" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <p className="text-xs text-[#E4C2FF]">
                        {count} {count === 1 ? 'Style' : 'Variants'}
                        {col.badge ? ` · ${col.badge}` : ''}
                      </p>
                      <h3 className="font-display text-2xl font-semibold leading-tight mt-0.5">
                        {col.name}
                      </h3>
                    </div>
                    <span className="font-mono-tabular text-sm font-medium bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                      {formatNaira(col.basePrice)}
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] line-clamp-2">
                    {col.tagline}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E4D3F8] dark:border-[#2E1F45]">
                    <button
                      type="button"
                      onClick={() => onOpenCollection(col.id)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF] hover:underline"
                    >
                      Open Collection
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onShare(col.name, `${col.tagline} — ${formatNaira(col.basePrice)}`, `#collection/${col.id}`)
                      }
                      aria-label={`Share ${col.name}`}
                      className="p-2 rounded-lg text-[#5A4970] dark:text-[#B4A3CC] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* BEST SELLERS QUICK-SHOP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              Most Requested Pieces
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
              Best Sellers & New Arrivals
            </h2>
          </div>
          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">
            Tap any look to inspect details, reactions, and full open comment thread.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {bestSellers.map((prod) => {
            const col = collections.find((c) => c.id === prod.collectionId);
            const saved = wishlistIds.includes(prod.id);
            return (
              <div
                key={prod.id}
                className="group flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] transition-all"
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-[#F3EAFF] dark:bg-[#1D132B]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(prod.id)}
                    className="w-full h-full text-left block"
                  >
                    <SmartImage
                      src={prod.images[0] || ''}
                      alt={prod.name}
                      fallbackTitle={prod.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(prod.id)}
                    aria-label={saved ? `Remove ${prod.name} from wishlist` : `Save ${prod.name} to wishlist`}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 dark:bg-[#140D1E]/90 flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        saved
                          ? 'fill-[#6D11B8] text-[#6D11B8] dark:fill-[#C77DFF] dark:text-[#C77DFF]'
                          : 'text-[#0D0814] dark:text-[#F7F1FF]'
                      }`}
                    />
                  </button>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] truncate">
                      {col?.name}
                      {prod.badge ? ` · ${prod.badge}` : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(prod.id)}
                      className="text-left text-base font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:text-[#6D11B8] dark:hover:text-[#C77DFF] transition-colors mt-0.5 line-clamp-1"
                    >
                      {prod.name}
                    </button>
                    <p className="font-mono-tabular text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF] mt-1">
                      {formatNaira(prod.price)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAdd(prod, prod.sizes[1] || prod.sizes[0] || 'M')}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#FAF6FF] dark:bg-[#1D132B] hover:bg-[#6D11B8] hover:text-white dark:hover:bg-[#9D4EDD] border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Quick Add ({prod.sizes[1] || prod.sizes[0] || 'M'})
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ABOUT US & IBADAN STORY SPLIT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl overflow-hidden border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#F3EAFF] dark:bg-[#140D1E] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 min-h-[280px]">
            <SmartImage
              src={REAL_MEDIA.plainJoggers}
              alt="Teni Fashion Styles Tailoring Craftsmanship"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              About Teni Fashion Styles
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-2">
              Born in Ibadan, Styled for Everyday Confidence
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#3E2F54] dark:text-[#CFC0E3]">
              From hand-dyed Kampala batik joggers to crisp heavyweight plain fleece and custom-patched denim jorts, TFS blends Southwest Nigerian heritage with contemporary unisex silhouettes—giving men and women standout comfort at fair prices.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigatePage('about')}
                className="px-5 py-2.5 rounded-xl bg-[#0D0814] dark:bg-[#9D4EDD] text-white text-sm font-medium hover:bg-[#6D11B8] transition-colors"
              >
                Read Our Brand Story
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('affiliates')}
                className="px-5 py-2.5 rounded-xl border border-[#6D11B8]/30 dark:border-[#9D4EDD]/40 bg-white/80 dark:bg-[#1D132B] text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors"
              >
                Join TFS Affiliates
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('partners')}
                className="px-5 py-2.5 rounded-xl border border-[#6D11B8]/30 dark:border-[#9D4EDD]/40 bg-white/80 dark:bg-[#1D132B] text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors"
              >
                Business Partners
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* INSTAGRAM & TIKTOK GALLERY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              Seen on Instagram & TikTok
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
              @Teni fashion styles Lookbook
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC]">
            <span className="inline-flex items-center gap-1.5">
              <Instagram className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
              Instagram: Teni fashion styles
            </span>
            <span aria-hidden="true">·</span>
            <span>TikTok: Teni fashion styles</span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {socialGallery.map((post, i) => (
            <button
              key={i}
              type="button"
              onClick={() => post.productId && onOpenProduct(post.productId)}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#F3EAFF] dark:bg-[#1D132B] border border-[#E4D3F8] dark:border-[#2E1F45] text-left"
            >
              {post.type === 'video' ? (
                <>
                  <video
                    src={post.src}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </span>
                </>
              ) : (
                <SmartImage
                  src={post.src}
                  alt={post.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
              <div className="absolute bottom-3.5 left-3.5 right-3.5 text-white">
                <p className="text-[11px] text-[#E4C2FF]">{post.platform}</p>
                <p className="text-sm font-semibold mt-0.5">{post.title}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* TESTIMONIALS + LEAVE A REVIEW */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
                Verified Customer Reviews
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
                Loved Across Ibadan & Nationwide
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {testimonials.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[#6D11B8] dark:text-[#C77DFF] mb-2.5">
                      {Array.from({ length: t.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="text-sm leading-relaxed text-[#0D0814] dark:text-[#F7F1FF]">
                      "{t.quote}"
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#E4D3F8] dark:border-[#2E1F45]">
                    <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                      {t.customerName}
                    </p>
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                      {t.location} · {t.itemPurchased}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45]">
            <h3 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              Drop Your TFS Review
            </h3>
            <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-1 mb-4">
              Wore our joggers or jorts? Share how they fit and feel.
            </p>
            <form onSubmit={handleReviewSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                />
                <input
                  type="text"
                  placeholder="City (e.g. Ibadan, Lagos)"
                  value={reviewLocation}
                  onChange={(e) => setReviewLocation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={reviewItem}
                  onChange={(e) => setReviewItem(e.target.value)}
                  aria-label="Collection purchased"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                >
                  {collections.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  aria-label="Rating"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                >
                  <option value={5}>5 Stars — Loved It</option>
                  <option value={4}>4 Stars — Great Quality</option>
                  <option value={3}>3 Stars — Good</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                placeholder="Write your honest feedback..."
                value={reviewQuote}
                onChange={(e) => setReviewQuote(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
              />
              {reviewMsg && (
                <p
                  className={`text-xs ${
                    reviewMsg.type === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {reviewMsg.text}
                </p>
              )}
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                {submittingReview ? 'Posting Review...' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* FAQ + VIP DROP ALERTS + DEVICE NOTIFICATIONS + CONTACT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              Helpful Answers
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1 mb-6">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-[#E4D3F8] dark:divide-[#2E1F45] border-y border-[#E4D3F8] dark:border-[#2E1F45]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-base font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[#6D11B8] dark:text-[#C77DFF] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2.5 text-sm leading-relaxed text-[#5A4970] dark:text-[#B4A3CC]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* TFS VIP Drop Club + Voluntary Gmail Sign-In + Device Alerts */}
            <div
              id="tfs-updates-club"
              className="p-6 sm:p-7 rounded-2xl bg-gradient-to-br from-[#F3DBFF] to-[#E6C2FF] dark:from-[#1D1030] dark:to-[#2B1447] border border-[#6D11B8]/25 dark:border-[#9D4EDD]/35 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#550A94] dark:text-[#E4C2FF]">
                  TFS Drop Alerts · Optional
                </p>
                <div className="inline-flex rounded-lg bg-white/75 dark:bg-[#0B0711]/75 p-0.5 border border-[#6D11B8]/20">
                  <button
                    type="button"
                    onClick={() => setUpdatesChannel('email')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      updatesChannel === 'email'
                        ? 'bg-[#6D11B8] text-white'
                        : 'text-[#3E2F54] dark:text-[#CFC0E3]'
                    }`}
                  >
                    Gmail & Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpdatesChannel('whatsapp')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      updatesChannel === 'whatsapp'
                        ? 'bg-[#6D11B8] text-white'
                        : 'text-[#3E2F54] dark:text-[#CFC0E3]'
                    }`}
                  >
                    WhatsApp
                  </button>
                </div>
              </div>

              {updatesChannel === 'email' ? (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                      Join the TFS VIP Drop List
                    </h3>
                    <p className="text-sm text-[#3E2F54] dark:text-[#CFC0E3] mt-1">
                      Voluntarily sign in with Gmail for automatic form fill & VIP perks, drop your email, or turn on low-data device notifications when installed.
                    </p>
                  </div>

                  {customerUser ? (
                    <div className="p-4 rounded-xl bg-white/90 dark:bg-[#0B0711]/85 border border-[#6D11B8]/25 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          Signed in with Google · VIP Perks On
                        </p>
                        <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF] truncate mt-0.5">
                          {customerUser.name ? `${customerUser.name} · ` : ''}
                          {customerUser.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onCustomerSignOut()}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-semibold text-[#5A4970] dark:text-[#B4A3CC] hover:text-[#0D0814] dark:hover:text-white shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={customerAuthLoading}
                      onClick={() => void onCustomerGoogleSignIn()}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white dark:bg-[#0B0711] hover:bg-[#FAF6FF] border border-[#6D11B8]/30 text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF] shadow-sm transition-colors disabled:opacity-60"
                    >
                      <Mail className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
                      {customerAuthLoading ? 'Connecting Gmail...' : 'Sign in with Gmail'}
                    </button>
                  )}

                  {/* Low-Data Device Push Alerts */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <DeviceAlertButton
                      supported={deviceAlertState.supported}
                      permission={deviceAlertState.permission}
                      enabled={deviceAlertState.enabled}
                      enabling={deviceAlertState.enabling}
                      onEnable={deviceAlertState.onEnable}
                      onDisable={deviceAlertState.onDisable}
                      onStatusMessage={onShowToast}
                    />
                  </div>

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-[#6D11B8]/20 dark:border-[#9D4EDD]/25" />
                    <span className="shrink mx-3 text-[11px] font-medium text-[#5A4970] dark:text-[#B4A3CC]">
                      or drop any email address
                    </span>
                    <div className="flex-grow border-t border-[#6D11B8]/20 dark:border-[#9D4EDD]/25" />
                  </div>

                  <form onSubmit={handleEmailDropSubmit} className="space-y-2.5">
                    <input
                      type="text"
                      placeholder="Your Name (optional)"
                      value={emailNameInput}
                      onChange={(e) => setEmailNameInput(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                    />
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="email"
                        required
                        placeholder="Enter your Gmail or email..."
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                      />
                      <button
                        type="submit"
                        disabled={submittingEmail}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D0814] hover:bg-[#6D11B8] dark:bg-[#9D4EDD] dark:hover:bg-[#8232C9] text-white text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-60"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {submittingEmail ? 'Saving...' : 'Join List'}
                      </button>
                    </div>
                  </form>
                  {emailMsg && (
                    <p
                      className={`text-xs font-medium ${
                        emailMsg.type === 'ok'
                          ? 'text-[#390066] dark:text-[#E4C2FF]'
                          : 'text-red-700 dark:text-red-300'
                      }`}
                    >
                      {emailMsg.text}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <h3 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                    Join TFS Updates on WhatsApp
                  </h3>
                  <p className="text-sm text-[#3E2F54] dark:text-[#CFC0E3] mt-1.5">
                    Get first dibs when new Kampala prints, joggers, and jorts restock.
                  </p>
                  <form onSubmit={handleNewsletterSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="tel"
                      required
                      placeholder="Enter WhatsApp number (e.g. 0816...)"
                      value={whatsappInput}
                      onChange={(e) => setWhatsappInput(e.target.value)}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
                    />
                    <button
                      type="submit"
                      disabled={submittingNews}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D0814] hover:bg-[#6D11B8] dark:bg-[#9D4EDD] dark:hover:bg-[#8232C9] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Join
                    </button>
                  </form>
                  {newsletterMsg && (
                    <p
                      className={`mt-2.5 text-xs font-medium ${
                        newsletterMsg.type === 'ok'
                          ? 'text-[#390066] dark:text-[#E4C2FF]'
                          : 'text-red-700 dark:text-red-300'
                      }`}
                    >
                      {newsletterMsg.text}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* How To Contact Us Summary */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
              <h3 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                How To Contact Us
              </h3>
              <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                {BRAND_INFO.location}
              </p>
              <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">
                WhatsApp: {BRAND_INFO.whatsappDisplay} · Gmail: {BRAND_INFO.email}
              </p>
              <div className="pt-2 flex flex-wrap gap-2.5">
                <a
                  href={buildWhatsAppUrl('Hi TFS, I have a question about an order.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-xs font-semibold transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp Chat
                </a>
                <button
                  type="button"
                  onClick={() => onNavigatePage('contact')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] transition-colors"
                >
                  Full Contact Page
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
