import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  Heart,
  Instagram,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Shield,
  ShoppingBag,
  Sun,
  X,
} from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import {
  AboutPageView,
  AffiliatesPageView,
  ContactPageView,
  PartnersPageView,
} from './components/BrandPagesView.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CartPageView } from './components/CartPageView.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { CollectionView } from './components/CollectionView.tsx';
import { HomeView } from './components/HomeView.tsx';
import {
  DeviceAlertButton,
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAControls.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { ShareModal } from './components/ShareModal.tsx';
import { ShopView } from './components/ShopView.tsx';
import { SmartImage } from './components/SmartImage.tsx';
import { useDeviceNotifications } from './hooks/useDeviceNotifications.ts';
import { auth, googleProvider } from './lib/firebase.ts';
import {
  registerEmailSubscriberInFirestore,
  subscribePublicStore,
} from './lib/firestoreStore.ts';
import { BRAND_INFO, buildWhatsAppUrl } from './lib/format.ts';
import { getSeasonalTheme } from './lib/seasonal.ts';
import type {
  CartItem,
  Collection,
  Product,
  ProductComment,
  ReactionKey,
  StorePublicSnapshot,
  Testimonial,
} from './types.ts';

type RouteState =
  | { view: 'home' }
  | { view: 'shop'; wishlistOnly?: boolean }
  | { view: 'collection'; collectionId: string }
  | { view: 'product'; productId: string }
  | { view: 'cart' }
  | { view: 'checkout' }
  | { view: 'about' }
  | { view: 'contact' }
  | { view: 'affiliates' }
  | { view: 'partners' }
  | { view: 'admin' };

function parseHash(): RouteState {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === 'home') return { view: 'home' };
  if (hash === 'shop') return { view: 'shop' };
  if (hash === 'wishlist') return { view: 'shop', wishlistOnly: true };
  if (hash === 'cart') return { view: 'cart' };
  if (hash === 'checkout') return { view: 'checkout' };
  if (hash === 'about') return { view: 'about' };
  if (hash === 'contact') return { view: 'contact' };
  if (hash === 'affiliates') return { view: 'affiliates' };
  if (hash === 'partners') return { view: 'partners' };
  if (hash === 'admin') return { view: 'admin' };
  if (hash.startsWith('collection/')) {
    return { view: 'collection', collectionId: hash.slice('collection/'.length) };
  }
  if (hash.startsWith('product/')) {
    return { view: 'product', productId: hash.slice('product/'.length) };
  }
  return { view: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseHash());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tfs_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [comments, setComments] = useState<ProductComment[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);
  const [serverSnapshot, setServerSnapshot] = useState<StorePublicSnapshot | null>(null);
  const [firestoreSeeded, setFirestoreSeeded] = useState(false);

  const [customerUser, setCustomerUser] = useState<{
    email: string;
    name?: string | null;
  } | null>(null);
  const [customerAuthLoading, setCustomerAuthLoading] = useState(false);

  const seasonalTheme = getSeasonalTheme();
  const deviceNotifs = useDeviceNotifications();

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('tfs_cart');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('tfs_wishlist');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [shareTarget, setShareTarget] = useState<{
    title: string;
    subtitle: string;
    url: string;
  } | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('tfs_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('tfs_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage failures
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('tfs_wishlist', JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage failures
    }
  }, [wishlistIds]);

  const refreshServerSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/store');
      if (res.ok) {
        const json = (await res.json()) as StorePublicSnapshot;
        setServerSnapshot(json);
      }
    } catch {
      // Ignore offline fetch
    }
  }, []);

  useEffect(() => {
    void refreshServerSnapshot();
  }, [refreshServerSnapshot]);

  useEffect(() => {
    const unsubscribe = subscribePublicStore({
      onCollections: (next, isFromFirestore) => {
        setFirestoreSeeded(isFromFirestore);
        setCollections(next);
      },
      onProducts: (next, isFromFirestore) => {
        setFirestoreSeeded(isFromFirestore);
        setProducts(next);
      },
      onComments: (next) => setComments(next),
      onTestimonials: (next) => setTestimonials(next),
      onReady: () => setLoadingStore(false),
    });
    return () => unsubscribe();
  }, []);

  // Track voluntary customer Gmail sign-in
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user?.email) {
        setCustomerUser({ email: user.email, name: user.displayName });
      } else {
        setCustomerUser(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (hash: string) => {
    window.location.hash = hash;
    setMobileMenuOpen(false);
  };

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      showToastMsg(exists ? 'Removed from saved favourites' : 'Saved to your wishlist');
      return next;
    });
  };

  const handleAddToCart = (product: Product, size: string, quantity = 1) => {
    const col = collections.find((c) => c.id === product.collectionId);
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.productId === product.id && i.size === size
      );
      if (existingIdx !== -1) {
        const copy = [...prev];
        copy[existingIdx] = {
          ...copy[existingIdx],
          quantity: copy[existingIdx].quantity + quantity,
        };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          collectionId: product.collectionId,
          collectionName: col?.name || 'TFS Collection',
          productName: product.name,
          image: product.images[0] || col?.coverImage || '',
          size,
          price: product.price,
          quantity,
        },
      ];
    });
    setCartDrawerOpen(true);
    showToastMsg(`Added ${product.name} (${size}) to bag`);
  };

  const handleUpdateQty = (productId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === productId && i.size === size
            ? { ...i, quantity: i.quantity + delta }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string, size: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.size === size)));
  };

  const handleShare = (title: string, subtitle: string, hashPath: string) => {
    const cleanUrl = `${window.location.origin}${window.location.pathname}${hashPath}`;
    setShareTarget({ title, subtitle, url: cleanUrl });
  };

  const handleReactionsUpdated = (
    productId: string,
    reactions: Record<ReactionKey, number>
  ) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, reactions } : p))
    );
  };

  const handleCommentAdded = (comment: ProductComment) => {
    setComments((prev) => [comment, ...prev]);
  };

  const handleCustomerGoogleSignIn = async () => {
    setCustomerAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email) {
        const idToken = await cred.user.getIdToken();
        await registerEmailSubscriberInFirestore({
          email: cred.user.email,
          name: cred.user.displayName || undefined,
          uid: cred.user.uid,
          source: 'google_signin',
          idToken,
        });
        showToastMsg(`Signed in as ${cred.user.email} — TFS VIP Perks active`);
      }
    } catch {
      showToastMsg('Google sign-in was cancelled or failed');
    } finally {
      setCustomerAuthLoading(false);
    }
  };

  const handleCustomerSignOut = async () => {
    await signOut(auth);
    setCustomerUser(null);
    showToastMsg('Signed out');
  };

  const mergedCollections: Collection[] = (() => {
    if (!serverSnapshot) return collections;
    if (!firestoreSeeded) return serverSnapshot.collections;
    const map = new Map<string, Collection>();
    for (const c of collections) map.set(c.id, c);
    for (const sc of serverSnapshot.collections) {
      if (!map.has(sc.id)) map.set(sc.id, sc);
    }
    return Array.from(map.values());
  })();

  const mergedProducts: Product[] = (() => {
    if (!serverSnapshot) return products;
    if (!firestoreSeeded) return serverSnapshot.products;
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    for (const sp of serverSnapshot.products) {
      if (!map.has(sp.id)) map.set(sp.id, sp);
    }
    return Array.from(map.values());
  })();

  // Merge server comments too so pre-seed comments appear seamlessly
  const mergedComments: ProductComment[] = (() => {
    if (!serverSnapshot?.comments) return comments;
    const map = new Map<string, ProductComment>();
    for (const c of comments) map.set(c.id, c);
    for (const sc of serverSnapshot.comments) {
      if (!map.has(sc.id)) map.set(sc.id, sc);
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  })();

  const totalBagCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const activeCollection =
    route.view === 'collection'
      ? mergedCollections.find((c) => c.id === route.collectionId)
      : undefined;

  const activeProduct =
    route.view === 'product'
      ? mergedProducts.find((p) => p.id === route.productId)
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6FF] dark:bg-[#0B0711] text-[#0D0814] dark:text-[#F7F1FF] transition-colors duration-200">
      {/* DISMISSIBLE ANNOUNCEMENT BAR (<= 36px height) */}
      {showAnnouncement && (
        <div
          className={`text-white text-xs py-2 px-4 flex items-center justify-center relative ${
            seasonalTheme.mode === 'december'
              ? 'bg-gradient-to-r from-[#550A94] via-[#1B4D3E] to-[#550A94]'
              : seasonalTheme.mode === 'new_year'
                ? 'bg-gradient-to-r from-[#550A94] via-[#7A5410] to-[#550A94]'
                : 'bg-[#550A94] dark:bg-[#2A0E4A]'
          }`}
        >
          <button
            type="button"
            onClick={() => navigateTo('#shop')}
            className="font-medium hover:underline truncate max-w-[85%]"
          >
            {seasonalTheme.announcement}
          </button>
          <button
            type="button"
            onClick={() => setShowAnnouncement(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 opacity-80 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* STICKY HEADER — STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-40 bg-[#FAF6FF]/92 dark:bg-[#0B0711]/92 backdrop-blur-md border-b border-[#E4D3F8] dark:border-[#2E1F45]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Title + Logo Mark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('#home');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden border border-[#6D11B8]/30 dark:border-[#9D4EDD]/40 bg-[#F2DBFF] shrink-0">
              <SmartImage
                src={BRAND_INFO.logoPath}
                alt="TFS"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0D0814] dark:text-[#F7F1FF]">
              Teni Fashion Styles
            </span>
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A4970] dark:text-[#B4A3CC]">
            <button
              type="button"
              onClick={() => navigateTo('#home')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#6D11B8] dark:hover:text-[#C77DFF] ${
                route.view === 'home' ? 'text-[#6D11B8] dark:text-[#C77DFF] font-semibold' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigateTo('#shop')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#6D11B8] dark:hover:text-[#C77DFF] ${
                route.view === 'shop' || route.view === 'collection' || route.view === 'product'
                  ? 'text-[#6D11B8] dark:text-[#C77DFF] font-semibold'
                  : ''
              }`}
            >
              Collections
            </button>
            <button
              type="button"
              onClick={() => navigateTo('#about')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#6D11B8] dark:hover:text-[#C77DFF] ${
                route.view === 'about' ? 'text-[#6D11B8] dark:text-[#C77DFF] font-semibold' : ''
              }`}
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => navigateTo('#affiliates')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#6D11B8] dark:hover:text-[#C77DFF] ${
                route.view === 'affiliates' ? 'text-[#6D11B8] dark:text-[#C77DFF] font-semibold' : ''
              }`}
            >
              Affiliates
            </button>
            <button
              type="button"
              onClick={() => navigateTo('#contact')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#6D11B8] dark:hover:text-[#C77DFF] ${
                route.view === 'contact' ? 'text-[#6D11B8] dark:text-[#C77DFF] font-semibold' : ''
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action (Bag) + mobile menu toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] dark:bg-[#9D4EDD] dark:hover:bg-[#8232C9] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({totalBagCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] text-[#0D0814] dark:text-[#F7F1FF]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* MOBILE DRAWER MENU */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FFFFFF] dark:bg-[#140D1E] px-4 py-4 space-y-2">
            <PWAInstallButton variant="drawer" />
            {[
              ['#home', 'Home'],
              ['#shop', 'Shop All Collections'],
              ['#wishlist', `Saved Wishlist (${wishlistIds.length})`],
              ['#cart', `Cart (${totalBagCount})`],
              ['#about', 'About Us'],
              ['#affiliates', 'Affiliates'],
              ['#partners', 'Business Partners'],
              ['#contact', 'Contact Us'],
              ['#admin', 'Admin Portal'],
            ].map(([hash, label]) => (
              <button
                key={hash}
                type="button"
                onClick={() => navigateTo(hash)}
                className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B]"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                if (customerUser) {
                  void handleCustomerSignOut();
                } else {
                  void handleCustomerGoogleSignIn();
                }
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF] bg-[#F3EAFF] dark:bg-[#1D132B]"
            >
              <span>{customerUser ? `Gmail: ${customerUser.email}` : 'Sign in with Gmail (TFS VIP)'}</span>
              <span className="text-xs text-[#6D11B8] dark:text-[#C77DFF]">
                {customerUser ? 'Sign Out' : 'Optional'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-[#6D11B8] dark:text-[#C77DFF] bg-[#FAF6FF] dark:bg-[#0B0711]"
            >
              <span>Theme Mode</span>
              <span>{darkMode ? 'Switch to Lavender Light' : 'Switch to Obsidian Dark'}</span>
            </button>
          </div>
        )}
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1">
        {loadingStore ? (
          <div className="max-w-7xl mx-auto px-4 py-24 text-center text-sm text-[#5A4970] dark:text-[#B4A3CC]">
            Loading Teni Fashion Styles catalog...
          </div>
        ) : route.view === 'home' ? (
          <HomeView
            collections={mergedCollections}
            products={mergedProducts}
            testimonials={testimonials}
            wishlistIds={wishlistIds}
            seasonalTheme={seasonalTheme}
            customerUser={customerUser}
            customerAuthLoading={customerAuthLoading}
            deviceAlertState={{
              supported: deviceNotifs.supported,
              permission: deviceNotifs.permission,
              enabled: deviceNotifs.enabled,
              enabling: deviceNotifs.enabling,
              onEnable: deviceNotifs.enableAlerts,
              onDisable: deviceNotifs.disableAlerts,
            }}
            onShowToast={showToastMsg}
            onCustomerGoogleSignIn={handleCustomerGoogleSignIn}
            onCustomerSignOut={handleCustomerSignOut}
            onToggleWishlist={handleToggleWishlist}
            onOpenShop={() => navigateTo('#shop')}
            onOpenCollection={(id) => navigateTo(`#collection/${id}`)}
            onOpenProduct={(id) => navigateTo(`#product/${id}`)}
            onQuickAdd={(prod, size) => handleAddToCart(prod, size, 1)}
            onShare={handleShare}
            onNavigatePage={(page) => navigateTo(`#${page}`)}
            onTestimonialAdded={(t) => setTestimonials((prev) => [t, ...prev])}
          />
        ) : route.view === 'shop' ? (
          <ShopView
            collections={mergedCollections}
            products={mergedProducts}
            wishlistIds={wishlistIds}
            initialWishlistOnly={route.wishlistOnly}
            onToggleWishlist={handleToggleWishlist}
            onOpenCollection={(id) => navigateTo(`#collection/${id}`)}
            onOpenProduct={(id) => navigateTo(`#product/${id}`)}
            onShare={handleShare}
          />
        ) : route.view === 'collection' ? (
          activeCollection ? (
            <CollectionView
              collection={activeCollection}
              products={mergedProducts.filter((p) => p.collectionId === activeCollection.id)}
              wishlistIds={wishlistIds}
              onBack={() => navigateTo('#shop')}
              onOpenProduct={(id) => navigateTo(`#product/${id}`)}
              onToggleWishlist={handleToggleWishlist}
              onQuickAdd={(prod, size) => handleAddToCart(prod, size, 1)}
              onShare={handleShare}
            />
          ) : (
            <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
              <p className="font-display text-3xl font-semibold">Collection not found</p>
              <button
                type="button"
                onClick={() => navigateTo('#shop')}
                className="px-5 py-2.5 rounded-xl bg-[#6D11B8] text-white text-sm font-semibold"
              >
                Browse All Collections
              </button>
            </div>
          )
        ) : route.view === 'product' ? (
          activeProduct ? (
            <ProductDetailView
              product={activeProduct}
              collection={mergedCollections.find((c) => c.id === activeProduct.collectionId)}
              comments={mergedComments.filter((c) => c.productId === activeProduct.id)}
              isWishlisted={wishlistIds.includes(activeProduct.id)}
              customerUser={customerUser}
              onCustomerGoogleSignIn={handleCustomerGoogleSignIn}
              onBack={() => navigateTo(`#collection/${activeProduct.collectionId}`)}
              onToggleWishlist={handleToggleWishlist}
              onAddToCart={handleAddToCart}
              onShare={handleShare}
              onReactionsUpdated={handleReactionsUpdated}
              onCommentAdded={handleCommentAdded}
            />
          ) : (
            <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
              <p className="font-display text-3xl font-semibold">Product not found</p>
              <button
                type="button"
                onClick={() => navigateTo('#shop')}
                className="px-5 py-2.5 rounded-xl bg-[#6D11B8] text-white text-sm font-semibold"
              >
                Return to Shop
              </button>
            </div>
          )
        ) : route.view === 'cart' ? (
          <CartPageView
            items={cart}
            onUpdateQty={handleUpdateQty}
            onRemove={handleRemoveCartItem}
            onContinueShopping={() => navigateTo('#shop')}
            onCheckout={() => navigateTo('#checkout')}
          />
        ) : route.view === 'checkout' ? (
          <CheckoutView
            items={cart}
            products={mergedProducts}
            collections={mergedCollections}
            customerUser={customerUser}
            onBackToCart={() => navigateTo('#cart')}
            onOrderCompleted={() => setCart([])}
            onContinueShopping={() => navigateTo('#shop')}
          />
        ) : route.view === 'about' ? (
          <AboutPageView onOpenShop={() => navigateTo('#shop')} />
        ) : route.view === 'contact' ? (
          <ContactPageView />
        ) : route.view === 'affiliates' ? (
          <AffiliatesPageView />
        ) : route.view === 'partners' ? (
          <PartnersPageView />
        ) : (
          <AdminDashboardView
            onCatalogMutated={() => {
              void refreshServerSnapshot();
              showToastMsg('Catalog & store updates synced');
            }}
          />
        )}
      </main>

      {/* FOOTER WITH ALL CONTACTS, PWA DOWNLOAD, ALERTS, THEME & ADMIN CONTROLS */}
      <footer className="border-t border-[#E4D3F8] dark:border-[#2E1F45] bg-[#F3EAFF]/75 dark:bg-[#140D1E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full overflow-hidden border border-[#6D11B8]/30 bg-[#F2DBFF]">
                <SmartImage src={BRAND_INFO.logoPath} alt="TFS Logo" />
              </div>
              <div>
                <p className="font-display text-xl font-bold text-[#0D0814] dark:text-[#F7F1FF]">
                  Teni Fashion Styles
                </p>
                <p className="text-xs text-[#6D11B8] dark:text-[#C77DFF]">
                  {BRAND_INFO.slogan}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#5A4970] dark:text-[#B4A3CC]">
              Stylish, comfortable, and quality clothing for men and women—crafted with Ibadan pride.
            </p>
            <div className="pt-1 flex flex-col items-start gap-2">
              <PWAInstallButton variant="footer" />
              <DeviceAlertButton
                supported={deviceNotifs.supported}
                permission={deviceNotifs.permission}
                enabled={deviceNotifs.enabled}
                enabling={deviceNotifs.enabling}
                onEnable={deviceNotifs.enableAlerts}
                onDisable={deviceNotifs.disableAlerts}
                onStatusMessage={showToastMsg}
                compact
              />
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">Collections</p>
            <div className="flex flex-col items-start gap-1.5 text-xs text-[#5A4970] dark:text-[#B4A3CC]">
              {mergedCollections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigateTo(`#collection/${c.id}`)}
                  className="hover:text-[#6D11B8] dark:hover:text-[#C77DFF] transition-colors"
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">Brand & Utility</p>
            <div className="flex flex-col items-start gap-1.5 text-xs text-[#5A4970] dark:text-[#B4A3CC]">
              <button type="button" onClick={() => navigateTo('#about')} className="hover:text-[#6D11B8] dark:hover:text-[#C77DFF]">
                About Us
              </button>
              <button type="button" onClick={() => navigateTo('#wishlist')} className="hover:text-[#6D11B8] dark:hover:text-[#C77DFF] inline-flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" /> Saved Wishlist ({wishlistIds.length})
              </button>
              <button type="button" onClick={() => navigateTo('#affiliates')} className="hover:text-[#6D11B8] dark:hover:text-[#C77DFF]">
                Affiliates Program
              </button>
              <button type="button" onClick={() => navigateTo('#partners')} className="hover:text-[#6D11B8] dark:hover:text-[#C77DFF]">
                Business Partners
              </button>
              <button
                type="button"
                onClick={() => {
                  if (customerUser) {
                    void handleCustomerSignOut();
                  } else {
                    void handleCustomerGoogleSignIn();
                  }
                }}
                className="hover:text-[#6D11B8] dark:hover:text-[#C77DFF] inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                {customerUser ? `Signed in (${customerUser.email})` : 'Gmail VIP Sign-In'}
              </button>
              <button type="button" onClick={() => navigateTo('#admin')} className="hover:text-[#6D11B8] dark:hover:text-[#C77DFF] inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Admin Dashboard
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">Contacts & Socials</p>
            <div className="space-y-1.5 text-xs text-[#5A4970] dark:text-[#B4A3CC]">
              <p className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                {BRAND_INFO.location}
              </p>
              <p className="flex items-center gap-2">
                <MessageCircle className="w-3.5 h-3.5 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                WhatsApp: {BRAND_INFO.whatsappDisplay}
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                {BRAND_INFO.email}
              </p>
              <p className="flex items-center gap-2">
                <Instagram className="w-3.5 h-3.5 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                IG & TikTok: {BRAND_INFO.instagramHandle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="mt-2 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#0B0711] text-xs font-medium text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8]"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Lavender Light Theme' : 'Obsidian Dark Theme'}
            </button>
          </div>
        </div>
        <div className="border-t border-[#E4D3F8] dark:border-[#2E1F45] py-4 px-4 text-center text-xs text-[#5A4970] dark:text-[#B4A3CC]">
          © {new Date().getFullYear()} Teni Fashion Styles (TFS) · Ibadan, Oyo State, Nigeria.
        </div>
      </footer>

      {/* FLOATING BOTTOM-LEFT COMPACT THEME + WISHLIST SWITCH */}
      <div className="fixed bottom-5 left-4 z-40 hidden sm:flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          aria-label="Toggle Light/Dark theme"
          title={darkMode ? 'Switch to Lavender Light mode' : 'Switch to Obsidian Dark mode'}
          className="w-11 h-11 rounded-full bg-white/95 dark:bg-[#140D1E]/95 border border-[#E4D3F8] dark:border-[#2E1F45] shadow-lg flex items-center justify-center text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4 text-[#C77DFF]" /> : <Moon className="w-4 h-4 text-[#6D11B8]" />}
        </button>
        <button
          type="button"
          onClick={() => navigateTo('#wishlist')}
          aria-label="Open saved wishlist"
          title={`Saved Wishlist (${wishlistIds.length})`}
          className="w-11 h-11 rounded-full bg-white/95 dark:bg-[#140D1E]/95 border border-[#E4D3F8] dark:border-[#2E1F45] shadow-lg flex items-center justify-center text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors relative"
        >
          <Heart className={`w-4 h-4 ${wishlistIds.length > 0 ? 'fill-[#6D11B8] text-[#6D11B8] dark:fill-[#C77DFF] dark:text-[#C77DFF]' : ''}`} />
          {wishlistIds.length > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#6D11B8] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
              {wishlistIds.length}
            </span>
          )}
        </button>
      </div>

      {/* FLOATING WHATSAPP BUTTON */}
      <a
        href={buildWhatsAppUrl('Hi TFS, I want to order...')}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with TFS on WhatsApp"
        className="fixed bottom-5 right-4 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#6D11B8] hover:bg-[#550A94] text-white text-xs font-semibold shadow-xl transition-transform hover:scale-105"
      >
        <MessageCircle className="w-4 h-4" />
        <span className="hidden sm:inline">WhatsApp TFS</span>
      </a>

      {/* OFFLINE CONNECTIVITY INDICATOR */}
      <OfflineIndicator />

      {/* TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#0D0814] dark:bg-[#F7F1FF] text-white dark:text-[#0D0814] text-xs font-semibold shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* SLIDE-OVER CART DRAWER */}
      <CartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveCartItem}
        onOpenCartPage={() => navigateTo('#cart')}
        onCheckout={() => navigateTo('#checkout')}
      />

      {/* SHARE MODAL */}
      <ShareModal
        open={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        title={shareTarget?.title || ''}
        subtitle={shareTarget?.subtitle || ''}
        url={shareTarget?.url || ''}
      />
    </div>
  );
}
