import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Check,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  MessageSquareQuote,
  Minus,
  PackagePlus,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { auth, googleProvider, isAllowedAdminEmail } from '../lib/firebase.ts';
import {
  type AdminOverviewData,
  deleteCollectionInFirestore,
  deleteCommentInFirestore,
  deleteDeviceNotificationInFirestore,
  deleteProductInFirestore,
  deleteTestimonialInFirestore,
  fetchAdminOverviewFromFirestore,
  moderateCommentInFirestore,
  moderateTestimonialInFirestore,
  publishDeviceNotificationInFirestore,
  saveCollectionInFirestore,
  saveProductInFirestore,
  seedInitialCatalogToFirestore,
  updateAffiliateStatusInFirestore,
  updateOrderStatusInFirestore,
  updatePartnerStatusInFirestore,
  updateProductStockInFirestore,
} from '../lib/firestoreStore.ts';
import { dispatchDeviceNotification } from '../hooks/useDeviceNotifications.ts';
import { DELIVERY_OPTIONS, formatDateShort, formatNaira } from '../lib/format.ts';
import type {
  DeviceNotification,
  EmailSubscriber,
  PaymentStatus,
  ProductBadge,
  ShippingStatus,
} from '../types.ts';
import { AssetUpload } from './AssetUpload.tsx';
import { SmartImage } from './SmartImage.tsx';

interface AdminDashboardViewProps {
  onCatalogMutated: () => void;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'collections'
  | 'orders'
  | 'comments'
  | 'reviews'
  | 'notifications'
  | 'inquiries';

interface AttentionItem {
  id: string;
  severity: 'high' | 'medium';
  title: string;
  detail: string;
  targetTab: AdminTab;
  actionLabel: string;
}

const SIZES_ALL = ['S', 'M', 'L', 'XL', 'XXL'];
const BADGES: { label: string; value: ProductBadge }[] = [
  { label: 'None', value: null },
  { label: 'New Arrivals', value: 'New Arrivals' },
  { label: 'Best Seller', value: 'Best Seller' },
  { label: 'Low Stock', value: 'Low Stock' },
];

const NOTIF_PRESETS: {
  label: string;
  category: DeviceNotification['category'];
  title: string;
  body: string;
  url: string;
}[] = [
  {
    label: 'New Arrival Drop',
    category: 'new_arrival',
    title: 'Fresh TFS Drop Just Landed',
    body: 'New handcrafted pieces are live in the catalog. Tap to explore limited Ibadan studio runs.',
    url: '/#shop',
  },
  {
    label: 'Restock Alert',
    category: 'restock',
    title: 'Back in Stock at Teni Fashion Styles',
    body: 'Popular sizes just got restocked! Grab your favourites before quantities run out again.',
    url: '/#shop',
  },
  {
    label: 'Store Promo',
    category: 'promo',
    title: 'Special Offer from Teni Fashion Styles',
    body: 'Enjoy fast Ibadan delivery and exclusive studio pricing on your next TFS order today.',
    url: '/#shop',
  },
  {
    label: 'Store Update',
    category: 'announcement',
    title: 'A Note from Teni Fashion Styles',
    body: 'Thank you for rocking with TFS! Check out what is trending in our lookbook this week.',
    url: '/#home',
  },
];

export function AdminDashboardView({ onCatalogMutated }: AdminDashboardViewProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [googleAuthorized, setGoogleAuthorized] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Attention Modal
  const [attentionOpen, setAttentionOpen] = useState(false);
  const hasShownAttentionRef = useRef(false);

  // Notify Users Modal & Form
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifCategory, setNotifCategory] =
    useState<DeviceNotification['category']>('new_arrival');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifUrl, setNotifUrl] = useState('/#shop');
  const [notifSending, setNotifSending] = useState(false);

  // Order Search & Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<string>('all');

  // Product Form State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pCollectionId, setPCollectionId] = useState('');
  const [pName, setPName] = useState('');
  const [pPrice, setPPrice] = useState('12000');
  const [pColorway, setPColorway] = useState('');
  const [pStock, setPStock] = useState('20');
  const [pBadge, setPBadge] = useState<ProductBadge>(null);
  const [pSizes, setPSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [pImages, setPImages] = useState<string[]>([]);
  const [pVideos, setPVideos] = useState<string[]>([]);
  const [pDescription, setPDescription] = useState('');
  const [pFitNotes, setPFitNotes] = useState('');

  // Collection Form State
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cPrice, setCPrice] = useState('12000');
  const [cTagline, setCTagline] = useState('');
  const [cDescription, setCDescription] = useState('');
  const [cCoverImage, setCCoverImage] = useState('');
  const [cVideos, setCVideos] = useState<string[]>([]);
  const [cBadge, setCBadge] = useState<ProductBadge>(null);
  const [cFeatured, setCFeatured] = useState(true);

  const flash = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(null), 4500);
  };

  const fetchOverview = useCallback(async () => {
    if (!firebaseUser || !googleAuthorized) return;
    const idToken = await firebaseUser.getIdToken();

    const [fsOverview, serverRes] = await Promise.all([
      fetchAdminOverviewFromFirestore(),
      fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${idToken}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    if (fsOverview.emailSubscribers.length > 0) {
      await fetch('/api/admin/email-subscribers/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ subscribers: fsOverview.emailSubscribers }),
      }).catch(() => null);
    }

    const mergedSubscribersMap = new Map<string, EmailSubscriber>();
    for (const s of [...(serverRes?.emailSubscribers || []), ...fsOverview.emailSubscribers]) {
      const key = s.email.toLowerCase();
      if (!mergedSubscribersMap.has(key)) {
        mergedSubscribersMap.set(key, s);
      }
    }

    const serverNotifs: DeviceNotification[] = Array.isArray(serverRes?.deviceNotifications)
      ? serverRes.deviceNotifications
      : [];
    const mergedNotifsMap = new Map<string, DeviceNotification>();
    for (const n of [...fsOverview.deviceNotifications, ...serverNotifs]) {
      if (!mergedNotifsMap.has(n.id)) {
        mergedNotifsMap.set(n.id, n);
      }
    }

    const combined: AdminOverviewData = {
      ...fsOverview,
      emailSubscribers: Array.from(mergedSubscribersMap.values()),
      deviceNotifications: Array.from(mergedNotifsMap.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
    };

    setData(combined);
    if (combined.collections.length > 0) {
      setPCollectionId((prev) => prev || combined.collections[0].id);
    }
  }, [firebaseUser, googleAuthorized]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        setGoogleAuthorized(false);
        setAuthChecking(false);
        hasShownAttentionRef.current = false;
        return;
      }
      try {
        const isAllowed = user.emailVerified && isAllowedAdminEmail(user.email);
        if (isAllowed) {
          await user.getIdToken(true);
          setGoogleAuthorized(true);
          try {
            const seeded = await seedInitialCatalogToFirestore();
            if (seeded) {
              flash('TFS catalog synchronized.');
            }
          } catch {
            // Non-blocking seed note
          }
        } else {
          setGoogleAuthorized(false);
        }
      } catch (err) {
        setGoogleAuthorized(false);
        setAuthError(
          err instanceof Error ? err.message : 'Could not verify administrator access.'
        );
      } finally {
        setAuthChecking(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (googleAuthorized) {
      fetchOverview().catch((err) => {
        flash(err instanceof Error ? err.message : 'Could not load dashboard.');
      });
    } else {
      setData(null);
    }
  }, [googleAuthorized, fetchOverview]);

  // Compute actionable items needing admin attention
  const attentionItems = useMemo<AttentionItem[]>(() => {
    if (!data) return [];
    const items: AttentionItem[] = [];

    const openOrders = data.orders.filter(
      (o) =>
        o.paymentStatus === 'Pending' ||
        o.paymentStatus === 'Awaiting Transfer' ||
        o.shippingStatus === 'Processing'
    );
    if (openOrders.length > 0) {
      items.push({
        id: 'open-orders',
        severity: 'high',
        title: `${openOrders.length} Order${openOrders.length > 1 ? 's' : ''} Pending Action`,
        detail: `${openOrders.map((o) => o.orderNumber).slice(0, 3).join(', ')}${openOrders.length > 3 ? '...' : ''} awaiting payment verification or dispatch.`,
        targetTab: 'orders',
        actionLabel: 'Review Orders',
      });
    }

    const lowStock = data.products.filter((p) => p.stockCount <= 7);
    if (lowStock.length > 0) {
      items.push({
        id: 'low-stock',
        severity: 'high',
        title: `${lowStock.length} Product${lowStock.length > 1 ? 's' : ''} Running Low on Stock`,
        detail: `${lowStock.map((p) => `${p.name} (${p.stockCount} left)`).slice(0, 2).join(', ')}${lowStock.length > 2 ? '...' : ''}.`,
        targetTab: 'products',
        actionLabel: 'Update Stock',
      });
    }

    const studioPlaceholderCollections = data.collections.filter((c) =>
      c.coverImage.startsWith('tfs://studio/')
    );
    if (studioPlaceholderCollections.length > 0) {
      items.push({
        id: 'collections-missing-photos',
        severity: 'medium',
        title: `${studioPlaceholderCollections.length} Collection${studioPlaceholderCollections.length > 1 ? 's' : ''} Need Real Photos`,
        detail: `${studioPlaceholderCollections.map((c) => c.name).join(', ')} currently use studio preview cards. Upload real shoot photos.`,
        targetTab: 'collections',
        actionLabel: 'Upload Photos',
      });
    }

    const studioPlaceholderProducts = data.products.filter((p) =>
      p.images.some((img) => img.startsWith('tfs://studio/'))
    );
    if (studioPlaceholderProducts.length > 0) {
      items.push({
        id: 'products-missing-photos',
        severity: 'medium',
        title: `${studioPlaceholderProducts.length} Product${studioPlaceholderProducts.length > 1 ? 's' : ''} Need Real Photos`,
        detail: `${studioPlaceholderProducts.map((p) => p.name).slice(0, 2).join(', ')}${studioPlaceholderProducts.length > 2 ? '...' : ''} awaiting studio photos.`,
        targetTab: 'products',
        actionLabel: 'Edit Products',
      });
    }

    const pendingAffiliates = data.affiliateApplications.filter((a) => a.status === 'pending');
    if (pendingAffiliates.length > 0) {
      items.push({
        id: 'pending-affiliates',
        severity: 'medium',
        title: `${pendingAffiliates.length} Pending Affiliate Application${pendingAffiliates.length > 1 ? 's' : ''}`,
        detail: `${pendingAffiliates.map((a) => a.fullName).slice(0, 2).join(', ')} waiting for approval.`,
        targetTab: 'inquiries',
        actionLabel: 'Review Leads',
      });
    }

    const pendingPartners = data.partnerInquiries.filter((p) => p.status === 'pending');
    if (pendingPartners.length > 0) {
      items.push({
        id: 'pending-partners',
        severity: 'medium',
        title: `${pendingPartners.length} Unreviewed Partner Inquir${pendingPartners.length > 1 ? 'ies' : 'y'}`,
        detail: `${pendingPartners.map((p) => p.organizationName).slice(0, 2).join(', ')} submitted a business proposal.`,
        targetTab: 'inquiries',
        actionLabel: 'View Proposals',
      });
    }

    const hiddenComments = data.comments.filter((c) => c.status === 'hidden');
    if (hiddenComments.length > 0) {
      items.push({
        id: 'hidden-comments',
        severity: 'medium',
        title: `${hiddenComments.length} Hidden Comment${hiddenComments.length > 1 ? 's' : ''}`,
        detail: 'Moderated product comments awaiting review.',
        targetTab: 'comments',
        actionLabel: 'Moderate Comments',
      });
    }

    return items;
  }, [data]);

  // Automatically pop up Needs Attention modal once on admin login
  useEffect(() => {
    if (googleAuthorized && data && !hasShownAttentionRef.current) {
      hasShownAttentionRef.current = true;
      if (attentionItems.length > 0) {
        setAttentionOpen(true);
      }
    }
  }, [googleAuthorized, data, attentionItems.length]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified || !isAllowedAdminEmail(cred.user.email)) {
        setAuthError(
          'This Google account does not have administrator access. Please switch to an authorized administrator account.'
        );
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setGoogleAuthorized(false);
    setData(null);
    setAttentionOpen(false);
    hasShownAttentionRef.current = false;
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleAuthorized || !firebaseUser) return;
    setNotifSending(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const created = await publishDeviceNotificationInFirestore({
        title: notifTitle,
        body: notifBody,
        category: notifCategory,
        url: notifUrl,
        sentBy: 'TFS Admin',
        idToken,
      });

      await dispatchDeviceNotification({
        id: created.id,
        title: created.title,
        body: created.body,
        url: created.url,
      }).catch(() => null);

      setNotifTitle('');
      setNotifBody('');
      setNotifyModalOpen(false);
      await fetchOverview();
      flash('Device notification pushed to customers!');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not publish notification.');
    } finally {
      setNotifSending(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (!googleAuthorized || !firebaseUser) return;
    try {
      const idToken = await firebaseUser.getIdToken();
      await deleteDeviceNotificationInFirestore(id, idToken);
      flash('Notification removed from feed.');
      await fetchOverview();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not delete notification.');
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPPrice('12000');
    setPColorway('');
    setPStock('20');
    setPBadge(null);
    setPSizes(['S', 'M', 'L', 'XL']);
    setPImages([]);
    setPVideos([]);
    setPDescription('');
    setPFitNotes('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleAuthorized) return;
    const isCreating = !editingProductId;

    try {
      await saveProductInFirestore(
        {
          collectionId: pCollectionId,
          name: pName,
          price: Number(pPrice),
          colorway: pColorway,
          stockCount: Number(pStock),
          badge: pBadge,
          sizes: pSizes,
          images: pImages,
          videos: pVideos,
          description: pDescription,
          fitNotes: pFitNotes,
        },
        editingProductId
      );

      flash(isCreating ? 'New product saved.' : 'Product updated.');
      resetProductForm();
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not save product.');
    }
  };

  const handleQuickStockChange = async (productId: string, nextCount: number) => {
    if (!googleAuthorized) return;
    try {
      await updateProductStockInFirestore(productId, Math.max(0, nextCount));
      flash(`Stock updated to ${Math.max(0, nextCount)}.`);
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not update stock.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!googleAuthorized) return;
    try {
      await deleteProductInFirestore(id);
      flash('Product deleted.');
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not delete product.');
    }
  };

  const resetCollectionForm = () => {
    setEditingCollectionId(null);
    setCName('');
    setCPrice('12000');
    setCTagline('');
    setCDescription('');
    setCCoverImage('');
    setCVideos([]);
    setCBadge(null);
    setCFeatured(true);
  };

  const handleSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleAuthorized) return;
    if (!cCoverImage.trim()) {
      flash('Please upload or set a collection cover picture.');
      return;
    }
    const isCreating = !editingCollectionId;

    try {
      await saveCollectionInFirestore(
        {
          name: cName,
          basePrice: Number(cPrice),
          tagline: cTagline,
          description: cDescription,
          coverImage: cCoverImage,
          videos: cVideos,
          badge: cBadge,
          featured: cFeatured,
        },
        editingCollectionId
      );

      flash(isCreating ? 'Collection created.' : 'Collection updated.');
      resetCollectionForm();
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not save collection.');
    }
  };

  const handleDeleteCollection = async (id: string) => {
    if (!googleAuthorized) return;
    try {
      await deleteCollectionInFirestore(id);
      flash('Collection removed.');
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not remove collection.');
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    patch: { paymentStatus?: PaymentStatus; shippingStatus?: ShippingStatus }
  ) => {
    if (!googleAuthorized) return;
    try {
      await updateOrderStatusInFirestore(orderId, patch);
      flash('Order status updated.');
      await fetchOverview();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not update order.');
    }
  };

  const handleModerateComment = async (id: string, status: 'approved' | 'hidden') => {
    if (!googleAuthorized) return;
    try {
      await moderateCommentInFirestore(id, status);
      flash(`Comment ${status}.`);
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not update comment.');
    }
  };

  const handleDeleteComment = async (id: string) => {
    if (!googleAuthorized) return;
    try {
      await deleteCommentInFirestore(id);
      flash('Comment deleted.');
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  };

  const handleModerateTestimonial = async (id: string, status: 'approved' | 'hidden') => {
    if (!googleAuthorized) return;
    try {
      await moderateTestimonialInFirestore(id, status);
      flash(`Customer review ${status}.`);
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not update review.');
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    if (!googleAuthorized) return;
    try {
      await deleteTestimonialInFirestore(id);
      flash('Customer review deleted.');
      await fetchOverview();
      onCatalogMutated();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not delete review.');
    }
  };

  const handleUpdateAffiliate = async (
    id: string,
    status: 'pending' | 'approved' | 'declined'
  ) => {
    if (!googleAuthorized) return;
    try {
      await updateAffiliateStatusInFirestore(id, status);
      flash(`Affiliate marked ${status}.`);
      await fetchOverview();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not update affiliate.');
    }
  };

  const handleUpdatePartner = async (id: string, status: 'pending' | 'reviewed') => {
    if (!googleAuthorized) return;
    try {
      await updatePartnerStatusInFirestore(id, status);
      flash(`Partner inquiry marked ${status}.`);
      await fetchOverview();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not update partner inquiry.');
    }
  };

  const handleExportOrdersCsv = () => {
    if (!data || data.orders.length === 0) return;
    const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Order Number',
      'Date',
      'Customer Name',
      'WhatsApp Phone',
      'Delivery Option',
      'Address',
      'Payment Method',
      'Payment Status',
      'Shipping Status',
      'Items',
      'Total (NGN)',
    ];
    const rows = data.orders.map((o) => [
      o.orderNumber,
      o.createdAt,
      o.customerName,
      o.whatsappPhone,
      DELIVERY_OPTIONS[o.deliveryOption].label,
      o.deliveryAddress,
      o.paymentMethod,
      o.paymentStatus,
      o.shippingStatus,
      o.items.map((i) => `${i.productName} (${i.size} x${i.quantity})`).join('; '),
      o.total,
    ]);
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tfs-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Orders CSV downloaded.');
  };

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderSearch.trim().toLowerCase();
    return data.orders.filter((ord) => {
      const matchesSearch =
        !q ||
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.whatsappPhone.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (orderFilter === 'all') return true;
      if (orderFilter === 'needs_attention') {
        return (
          ord.paymentStatus === 'Pending' ||
          ord.paymentStatus === 'Awaiting Transfer' ||
          ord.shippingStatus === 'Processing'
        );
      }
      return ord.paymentStatus === orderFilter || ord.shippingStatus === orderFilter;
    });
  }, [data, orderSearch, orderFilter]);

  // GOOGLE-ONLY NEUTRAL ADMIN SIGN-IN SCREEN
  if (authChecking) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center text-sm text-[#5A4970] dark:text-[#B4A3CC]">
        Verifying administrator session...
      </div>
    );
  }

  if (!googleAuthorized) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="p-8 rounded-3xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] shadow-lg space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F3EAFF] dark:bg-[#1D132B] flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
                TFS Management Portal
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                Admin Sign-In
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] leading-relaxed">
            Sign in with an authorized administrator Google account to manage TFS products, collections, orders, device drop notifications, and customer leads.
          </p>

          {authError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400 font-medium">
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={authLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              {authLoading ? 'Signing in...' : 'Sign in with Google'}
            </button>

            {firebaseUser && (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-2.5 px-4 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-semibold text-[#5A4970] dark:text-[#B4A3CC] hover:text-[#0D0814] dark:hover:text-white"
              >
                Switch Google Account ({firebaseUser.email})
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const totalRevenue = (data?.orders || []).reduce((sum, o) => sum + o.total, 0);
  const paidRevenue = (data?.orders || [])
    .filter((o) => o.paymentStatus === 'Paid')
    .reduce((sum, o) => sum + o.total, 0);
  const subscriberCount =
    (data?.emailSubscribers.length || 0) + (data?.newsletterSubscribers.length || 0);
  const topReacted = [...(data?.products || [])]
    .sort(
      (a, b) =>
        b.reactions.fire +
        b.reactions.love +
        b.reactions.drip +
        b.reactions.clean -
        (a.reactions.fire + a.reactions.love + a.reactions.drip + a.reactions.clean)
    )
    .slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4D3F8] dark:border-[#2E1F45] pb-5">
        <div>
          <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
            TFS Operations · {firebaseUser?.email}
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            Admin Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {actionMsg && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {actionMsg}
            </span>
          )}

          <button
            type="button"
            onClick={() => setAttentionOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
              attentionItems.length > 0
                ? 'border-amber-500/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                : 'border-[#E4D3F8] dark:border-[#2E1F45] text-[#5A4970] dark:text-[#B4A3CC]'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Needs Attention ({attentionItems.length})
          </button>

          <button
            type="button"
            onClick={() => setNotifyModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <BellRing className="w-3.5 h-3.5" />
            Notify Users
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* NAV TABS */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] overflow-x-auto">
        {(
          [
            ['overview', 'Overview'],
            ['products', `Products (${data?.products.length || 0})`],
            ['collections', `Collections (${data?.collections.length || 0})`],
            ['orders', `Orders (${data?.orders.length || 0})`],
            ['comments', `Comments (${data?.comments.length || 0})`],
            ['reviews', `Reviews (${data?.testimonials.length || 0})`],
            ['notifications', `Device Alerts (${data?.deviceNotifications.length || 0})`],
            ['inquiries', `Leads & Subscribers (${subscriberCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === key
                ? 'bg-[#6D11B8] text-white'
                : 'text-[#5A4970] dark:text-[#B4A3CC] hover:text-[#0D0814] dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="p-10 text-center text-sm text-[#5A4970] dark:text-[#B4A3CC]">
          Loading dashboard data...
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45]">
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">Total Orders Volume</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
                    {formatNaira(totalRevenue)}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                    Paid: {formatNaira(paidRevenue)}
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45]">
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">Active Catalog</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
                    {data.collections.length} / {data.products.length}
                  </p>
                  <p className="text-[11px] text-[#5A4970] dark:text-[#B4A3CC] mt-1">
                    Collections / Products
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45]">
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">Subscribers & Leads</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
                    {subscriberCount}
                  </p>
                  <p className="text-[11px] text-[#5A4970] dark:text-[#B4A3CC] mt-1">
                    {data.emailSubscribers.length} Email · {data.newsletterSubscribers.length} WhatsApp
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">Items Needing Attention</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-[#6D11B8] dark:text-[#C77DFF] mt-1">
                      {attentionItems.length}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttentionOpen(true)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#6D11B8] dark:text-[#C77DFF] hover:underline"
                  >
                    Open Checklist <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {(data.collections.length === 0 || data.products.length === 0) && (
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                      Starter Catalog Sync
                    </h2>
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                      Populate any missing starter TFS collections and products into your database.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (firebaseUser) {
                          await firebaseUser.getIdToken(true);
                        }
                        const seeded = await seedInitialCatalogToFirestore();
                        await fetchOverview();
                        onCatalogMutated();
                        flash(seeded ? 'Starter catalog synced.' : 'Catalog is already up to date.');
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Unable to sync starter catalog.');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Sync Starter Catalog
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Fulfillment Pipeline */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
                  <h2 className="font-display text-xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                    Order Fulfillment Pipeline
                  </h2>
                  {(['Processing', 'Packed in Ibadan', 'Dispatched', 'Delivered'] as const).map(
                    (stage) => {
                      const count = data.orders.filter((o) => o.shippingStatus === stage).length;
                      return (
                        <div
                          key={stage}
                          className="flex items-center justify-between py-2 border-b last:border-b-0 border-[#E4D3F8]/60 dark:border-[#2E1F45]"
                        >
                          <span className="text-xs text-[#3E2F54] dark:text-[#CFC0E3]">{stage}</span>
                          <span className="font-mono-tabular text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                            {count}
                          </span>
                        </div>
                      );
                    }
                  )}
                </div>

                {/* Low Stock Watchlist */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                      Low Stock Watchlist
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('products')}
                      className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF] hover:underline"
                    >
                      Manage
                    </button>
                  </div>
                  {data.products.filter((p) => p.stockCount <= 7).length === 0 ? (
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                      All catalog pieces have healthy inventory levels.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {data.products
                        .filter((p) => p.stockCount <= 7)
                        .slice(0, 5)
                        .map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 py-1.5 border-b last:border-b-0 border-[#E4D3F8]/60 dark:border-[#2E1F45]"
                          >
                            <span className="text-xs text-[#0D0814] dark:text-[#F7F1FF] truncate">
                              {p.name}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono-tabular text-xs font-semibold text-amber-700 dark:text-amber-300">
                                {p.stockCount} left
                              </span>
                              <button
                                type="button"
                                onClick={() => handleQuickStockChange(p.id, p.stockCount + 5)}
                                className="px-2 py-0.5 rounded-md bg-[#F3EAFF] dark:bg-[#1D132B] text-[11px] font-semibold text-[#6D11B8] dark:text-[#C77DFF]"
                              >
                                +5
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Top Reacted Pieces */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
                  <h2 className="font-display text-xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                    Top Crowd Reactions
                  </h2>
                  {topReacted.map((p) => {
                    const sum =
                      p.reactions.fire + p.reactions.love + p.reactions.drip + p.reactions.clean;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 py-1.5 border-b last:border-b-0 border-[#E4D3F8]/60 dark:border-[#2E1F45]"
                      >
                        <span className="text-xs text-[#0D0814] dark:text-[#F7F1FF] truncate">
                          {p.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#6D11B8] dark:text-[#C77DFF] shrink-0">
                          {sum} reactions
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PRODUCT MANAGEMENT */}
          {tab === 'products' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleSaveProduct}
                className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] flex items-center gap-2">
                    <PackagePlus className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
                    {editingProductId ? 'Edit Product' : 'Add Product / Variant'}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs text-[#6D11B8] dark:text-[#C77DFF] hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1">
                    Collection
                  </label>
                  <select
                    required
                    value={pCollectionId}
                    onChange={(e) => setPCollectionId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    {data.collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  required
                  placeholder="Product Name (e.g. Royal Violet Kampala Joggers)"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    required
                    min={500}
                    placeholder="Price (₦)"
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Stock Count"
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Colourway"
                    value={pColorway}
                    onChange={(e) => setPColorway(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                  />
                  <select
                    value={pBadge || ''}
                    onChange={(e) => setPBadge((e.target.value || null) as ProductBadge)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    {BADGES.map((b) => (
                      <option key={b.label} value={b.value || ''}>
                        Badge: {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1.5">
                    Available Sizes
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SIZES_ALL.map((sz) => {
                      const active = pSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setPSizes((prev) =>
                              prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                            active
                              ? 'bg-[#6D11B8] border-[#6D11B8] text-white'
                              : 'border-[#E4D3F8] dark:border-[#2E1F45] text-[#0D0814] dark:text-[#F7F1FF]'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <AssetUpload
                  images={pImages}
                  videos={pVideos}
                  onChangeImages={setPImages}
                  onChangeVideos={setPVideos}
                  onNotify={flash}
                />

                <textarea
                  rows={2}
                  placeholder="Product Description"
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />
                <input
                  type="text"
                  placeholder="Fit Notes (optional)"
                  value={pFitNotes}
                  onChange={(e) => setPFitNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
                >
                  {editingProductId ? 'Save Product Changes' : 'Add Product to Catalog'}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {data.products.map((prod) => {
                  const col = data.collections.find((c) => c.id === prod.collectionId);
                  const needsRealPhoto = prod.images.some((i) => i.startsWith('tfs://studio/'));
                  return (
                    <div
                      key={prod.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 bg-[#F3EAFF] dark:bg-[#1D132B]">
                          <SmartImage src={prod.images[0] || ''} alt={prod.name} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] truncate">
                            {col?.name} · {prod.images.length} pics
                            {prod.videos && prod.videos.length > 0 ? ` · ${prod.videos.length} video` : ''}
                            {needsRealPhoto ? ' · Needs real photo' : ''}
                          </p>
                          <h3 className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF] truncate">
                            {prod.name}
                          </h3>
                          <p className="font-mono-tabular text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
                            {formatNaira(prod.price)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        {/* Quick Stock Adjustment */}
                        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711]">
                          <button
                            type="button"
                            onClick={() => handleQuickStockChange(prod.id, prod.stockCount - 1)}
                            aria-label="Decrease stock"
                            className="p-1 rounded hover:bg-[#E4D3F8]/50 dark:hover:bg-[#2E1F45]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`font-mono-tabular text-xs font-semibold px-1.5 ${
                              prod.stockCount <= 7
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-[#0D0814] dark:text-[#F7F1FF]'
                            }`}
                          >
                            {prod.stockCount}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickStockChange(prod.id, prod.stockCount + 1)}
                            aria-label="Increase stock"
                            className="p-1 rounded hover:bg-[#E4D3F8]/50 dark:hover:bg-[#2E1F45]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingProductId(prod.id);
                            setPCollectionId(prod.collectionId);
                            setPName(prod.name);
                            setPPrice(String(prod.price));
                            setPColorway(prod.colorway);
                            setPStock(String(prod.stockCount));
                            setPBadge(prod.badge);
                            setPSizes(prod.sizes);
                            setPImages(prod.images);
                            setPVideos(prod.videos || []);
                            setPDescription(prod.description);
                            setPFitNotes(prod.fitNotes);
                          }}
                          aria-label={`Edit ${prod.name}`}
                          className="p-2 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] text-[#0D0814] dark:text-[#F7F1FF]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(prod.id)}
                          aria-label={`Delete ${prod.name}`}
                          className="p-2 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-red-500 text-red-600 dark:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* COLLECTION MANAGEMENT */}
          {tab === 'collections' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleSaveCollection}
                className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] flex items-center gap-2">
                    <FolderPlus className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
                    {editingCollectionId ? 'Edit Collection' : 'Create Collection'}
                  </h2>
                  {editingCollectionId && (
                    <button
                      type="button"
                      onClick={resetCollectionForm}
                      className="text-xs text-[#6D11B8] dark:text-[#C77DFF] hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  required
                  placeholder="Collection Name"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    required
                    min={500}
                    placeholder="Base Price (₦)"
                    value={cPrice}
                    onChange={(e) => setCPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                  />
                  <select
                    value={cBadge || ''}
                    onChange={(e) => setCBadge((e.target.value || null) as ProductBadge)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    {BADGES.map((b) => (
                      <option key={b.label} value={b.value || ''}>
                        Badge: {b.label}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Short Tagline"
                  value={cTagline}
                  onChange={(e) => setCTagline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />
                <textarea
                  rows={3}
                  placeholder="Collection Story / Description"
                  value={cDescription}
                  onChange={(e) => setCDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />
                <AssetUpload
                  mode="collection"
                  images={cCoverImage ? [cCoverImage] : []}
                  videos={cVideos}
                  onChangeImages={(imgs) => setCCoverImage(imgs[0] || '')}
                  onChangeVideos={setCVideos}
                  onNotify={flash}
                />
                <label className="flex items-center gap-2 text-xs text-[#0D0814] dark:text-[#F7F1FF]">
                  <input
                    type="checkbox"
                    checked={cFeatured}
                    onChange={(e) => setCFeatured(e.target.checked)}
                    className="accent-[#6D11B8]"
                  />
                  Feature on Home Page
                </label>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
                >
                  {editingCollectionId ? 'Save Collection Changes' : 'Create Collection'}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {data.collections.map((col) => {
                  const count = data.products.filter((p) => p.collectionId === col.id).length;
                  const needsRealPhoto = col.coverImage.startsWith('tfs://studio/');
                  return (
                    <div
                      key={col.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex items-center gap-4"
                    >
                      <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 bg-[#F3EAFF] dark:bg-[#1D132B]">
                        <SmartImage src={col.coverImage} alt={col.name} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                          {count} products
                          {col.videos && col.videos.length > 0 ? ` · ${col.videos.length} video` : ''}
                          {col.badge ? ` · ${col.badge}` : ''}
                          {needsRealPhoto ? ' · Needs real cover photo' : ''}
                        </p>
                        <h3 className="text-base font-semibold text-[#0D0814] dark:text-[#F7F1FF] truncate">
                          {col.name}
                        </h3>
                        <p className="font-mono-tabular text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
                          {formatNaira(col.basePrice)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCollectionId(col.id);
                            setCName(col.name);
                            setCPrice(String(col.basePrice));
                            setCTagline(col.tagline);
                            setCDescription(col.description);
                            setCCoverImage(col.coverImage);
                            setCVideos(col.videos || []);
                            setCBadge(col.badge);
                            setCFeatured(col.featured);
                          }}
                          aria-label={`Edit ${col.name}`}
                          className="p-2 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] text-[#0D0814] dark:text-[#F7F1FF]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCollection(col.id)}
                          aria-label={`Delete ${col.name}`}
                          className="p-2 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-red-500 text-red-600 dark:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ORDER MANAGEMENT */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A4970] dark:text-[#B4A3CC]" />
                    <input
                      type="text"
                      placeholder="Search order #, name, or WhatsApp..."
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-xs text-[#0D0814] dark:text-[#F7F1FF]"
                    />
                  </div>

                  <select
                    value={orderFilter}
                    onChange={(e) => setOrderFilter(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-xs font-medium text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    <option value="all">All Orders ({data.orders.length})</option>
                    <option value="needs_attention">Needs Action</option>
                    <option value="Processing">Processing</option>
                    <option value="Packed in Ibadan">Packed in Ibadan</option>
                    <option value="Dispatched">Dispatched</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Paid">Paid</option>
                    <option value="Awaiting Transfer">Awaiting Transfer</option>
                  </select>
                </div>

                {data.orders.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportOrdersCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Orders CSV
                  </button>
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">
                  {data.orders.length === 0
                    ? 'No orders yet.'
                    : 'No orders match the current filter.'}
                </p>
              ) : (
                filteredOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-mono-tabular text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
                          {ord.orderNumber} · {formatDateShort(ord.createdAt)}
                        </p>
                        <h3 className="text-base font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                          {ord.customerName} ({ord.whatsappPhone})
                        </h3>
                        <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                          {DELIVERY_OPTIONS[ord.deliveryOption].label} — {ord.deliveryAddress}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono-tabular text-lg font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                          {formatNaira(ord.total)}
                        </p>
                        <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                          Items:{' '}
                          {ord.items
                            .map((i) => `${i.productName} (${i.size}×${i.quantity})`)
                            .join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[#E4D3F8] dark:border-[#2E1F45]">
                      <label className="text-xs text-[#5A4970] dark:text-[#B4A3CC] flex items-center gap-2">
                        Payment:
                        <select
                          value={ord.paymentStatus}
                          onChange={(e) =>
                            handleUpdateOrder(ord.id, {
                              paymentStatus: e.target.value as PaymentStatus,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF]"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Awaiting Transfer">Awaiting Transfer</option>
                          <option value="Paid">Paid</option>
                          <option value="Refunded">Refunded</option>
                        </select>
                      </label>

                      <label className="text-xs text-[#5A4970] dark:text-[#B4A3CC] flex items-center gap-2">
                        Shipping:
                        <select
                          value={ord.shippingStatus}
                          onChange={(e) =>
                            handleUpdateOrder(ord.id, {
                              shippingStatus: e.target.value as ShippingStatus,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF]"
                        >
                          <option value="Processing">Processing</option>
                          <option value="Packed in Ibadan">Packed in Ibadan</option>
                          <option value="Dispatched">Dispatched</option>
                          <option value="Delivered">Delivered</option>
                        </select>
                      </label>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* COMMENT MODERATION */}
          {tab === 'comments' && (
            <div className="space-y-3">
              {data.comments.length === 0 ? (
                <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">No comments yet.</p>
              ) : (
                data.comments.map((cmt) => {
                  const prod = data.products.find((p) => p.id === cmt.productId);
                  return (
                    <div
                      key={cmt.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                          {prod?.name || cmt.productId} · Status: {cmt.status} ·{' '}
                          {formatDateShort(cmt.createdAt)}
                        </p>
                        <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                          {cmt.authorName}
                        </p>
                        <p className="text-sm text-[#3E2F54] dark:text-[#CFC0E3] mt-0.5">
                          {cmt.text}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleModerateComment(
                              cmt.id,
                              cmt.status === 'approved' ? 'hidden' : 'approved'
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-medium text-[#0D0814] dark:text-[#F7F1FF]"
                        >
                          {cmt.status === 'approved' ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Hide
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Approve
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(cmt.id)}
                          className="p-2 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-red-600 dark:text-red-400"
                          aria-label="Delete comment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* REVIEWS / TESTIMONIALS MODERATION */}
          {tab === 'reviews' && (
            <div className="space-y-3">
              {data.testimonials.length === 0 ? (
                <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">No customer reviews yet.</p>
              ) : (
                data.testimonials.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                        <MessageSquareQuote className="w-3.5 h-3.5 text-[#6D11B8] dark:text-[#C77DFF]" />
                        <span>
                          {rev.itemPurchased} · {rev.location} · {rev.rating}/5 stars · Status:{' '}
                          {rev.status}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                        {rev.customerName}
                      </p>
                      <p className="text-sm text-[#3E2F54] dark:text-[#CFC0E3]">{rev.quote}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleModerateTestimonial(
                            rev.id,
                            rev.status === 'approved' ? 'hidden' : 'approved'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-medium text-[#0D0814] dark:text-[#F7F1FF]"
                      >
                        {rev.status === 'approved' ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" /> Hide
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" /> Approve
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTestimonial(rev.id)}
                        className="p-2 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-red-600 dark:text-red-400"
                        aria-label="Delete review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* DEVICE NOTIFICATIONS BROADCAST & HISTORY */}
          {tab === 'notifications' && (
            <div className="space-y-5">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
                    Push Device Notifications Anytime
                  </h2>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-1">
                    Send lightweight background alerts directly to customers who installed the TFS app or enabled drop notifications.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifyModalOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-xs font-semibold shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Compose Notification
                </button>
              </div>

              {data.deviceNotifications.length === 0 ? (
                <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">
                  No device notifications sent yet. Click "Notify Users" to send your first alert.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.deviceNotifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
                          {n.category.replace('_', ' ').toUpperCase()} · {formatDateShort(n.createdAt)} · Target: {n.url}
                        </p>
                        <h3 className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                          {n.title}
                        </h3>
                        <p className="text-xs text-[#3E2F54] dark:text-[#CFC0E3]">{n.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotification(n.id)}
                        aria-label="Delete notification"
                        className="p-2 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-red-600 dark:text-red-400 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* INQUIRIES, EMAIL SUBSCRIBERS & WHATSAPP SUBSCRIBERS */}
          {tab === 'inquiries' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
                <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] flex items-center gap-2">
                  <Mail className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
                  Customer Email Subscribers ({data.emailSubscribers.length})
                </h2>
                {data.emailSubscribers.length === 0 ? (
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                    No customers have signed in with Google or dropped their email yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E4D3F8] dark:divide-[#2E1F45] max-h-80 overflow-y-auto">
                    {data.emailSubscribers.map((sub) => (
                      <div key={sub.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF] truncate">
                            {sub.email}
                          </p>
                          <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                            {sub.name ? `${sub.name} · ` : ''}
                            {sub.source === 'google_signin' ? 'Google Sign-In' : 'Email Form'}
                          </p>
                        </div>
                        <span className="text-xs text-[#5A4970] dark:text-[#B4A3CC] shrink-0">
                          {formatDateShort(sub.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
                <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                  WhatsApp Subscribers ({data.newsletterSubscribers.length})
                </h2>
                {data.newsletterSubscribers.length === 0 ? (
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                    No WhatsApp subscribers yet.
                  </p>
                ) : (
                  data.newsletterSubscribers.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex justify-between text-sm py-2 border-b border-[#E4D3F8] dark:border-[#2E1F45]"
                    >
                      <span className="font-mono-tabular font-medium text-[#0D0814] dark:text-[#F7F1FF]">
                        {sub.whatsappNumber}
                      </span>
                      <span className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                        {formatDateShort(sub.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
                <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                  Affiliate Applications ({data.affiliateApplications.length})
                </h2>
                {data.affiliateApplications.map((appItem) => (
                  <div
                    key={appItem.id}
                    className="p-3 rounded-xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-2"
                  >
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                        {appItem.fullName} ({appItem.socialHandle})
                      </span>
                      <span className="text-xs text-[#6D11B8] dark:text-[#C77DFF]">
                        {appItem.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                      WhatsApp: {appItem.whatsappNumber} · {appItem.platform}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleUpdateAffiliate(appItem.id, 'approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#6D11B8] text-white text-xs"
                      >
                        <Check className="w-3 h-3" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateAffiliate(appItem.id, 'declined')}
                        className="px-2.5 py-1 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-xs text-[#0D0814] dark:text-[#F7F1FF]"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-3">
                <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                  Business Partner & Contact Messages (
                  {data.partnerInquiries.length + data.contactMessages.length})
                </h2>
                {data.partnerInquiries.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                        [Partner · {p.status}] {p.organizationName} — {p.contactName} (
                        {p.emailOrPhone})
                      </p>
                      <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-1">
                        {p.proposal}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdatePartner(p.id, p.status === 'pending' ? 'reviewed' : 'pending')
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#6D11B8] text-white text-xs font-medium shrink-0 self-start sm:self-center"
                    >
                      {p.status === 'pending' ? 'Mark Reviewed' : 'Reopen'}
                    </button>
                  </div>
                ))}
                {data.contactMessages.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] text-sm"
                  >
                    <p className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                      [Contact] {m.name} ({m.contact}) — {m.subject}
                    </p>
                    <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-1">{m.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* STARTUP NEEDS ATTENTION MODAL */}
      {attentionOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attention-modal-title"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-[#E4D3F8] dark:border-[#2E1F45] flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-300" />
                </div>
                <div>
                  <h2
                    id="attention-modal-title"
                    className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    Places Needing Attention
                  </h2>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                    Priority store items detected for your review
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttentionOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-[#5A4970] dark:text-[#B4A3CC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3">
              {attentionItems.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#FAF6FF] dark:bg-[#0B0711] text-center space-y-2">
                  <Sparkles className="w-6 h-6 text-[#6D11B8] dark:text-[#C77DFF] mx-auto" />
                  <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                    Everything looks great!
                  </p>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                    No pending orders, low stock alerts, or unreviewed inquiries right now.
                  </p>
                </div>
              ) : (
                attentionItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">{item.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTab(item.targetTab);
                        setAttentionOpen(false);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-xs font-semibold shrink-0 self-start sm:self-center"
                    >
                      {item.actionLabel}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#E4D3F8] dark:border-[#2E1F45] flex items-center justify-end gap-3 bg-[#FAF6FF] dark:bg-[#0B0711]">
              <button
                type="button"
                onClick={() => setAttentionOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF]"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFY USERS DEVICE BROADCAST MODAL */}
      {notifyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notify-modal-title"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-[#E4D3F8] dark:border-[#2E1F45] flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F3EAFF] dark:bg-[#1D132B] flex items-center justify-center shrink-0">
                  <BellRing className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
                </div>
                <div>
                  <h2
                    id="notify-modal-title"
                    className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    Notify Users on Their Devices
                  </h2>
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                    Send anytime — whether for a new arrival or a quick store greeting
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotifyModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-[#5A4970] dark:text-[#B4A3CC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendNotification} className="p-6 space-y-4">
              <div>
                <p className="text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-2">
                  Quick Templates
                </p>
                <div className="flex flex-wrap gap-2">
                  {NOTIF_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setNotifCategory(preset.category);
                        setNotifTitle(preset.title);
                        setNotifBody(preset.body);
                        setNotifUrl(preset.url);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-medium text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1">
                    Category
                  </label>
                  <select
                    value={notifCategory}
                    onChange={(e) =>
                      setNotifCategory(e.target.value as DeviceNotification['category'])
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-xs text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    <option value="new_arrival">New Arrival</option>
                    <option value="restock">Restock Alert</option>
                    <option value="promo">Store Promo</option>
                    <option value="announcement">General Update</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1">
                    Open Page On Tap
                  </label>
                  <select
                    value={notifUrl}
                    onChange={(e) => setNotifUrl(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-xs text-[#0D0814] dark:text-[#F7F1FF]"
                  >
                    <option value="/#shop">Shop All Pieces</option>
                    <option value="/#home">Home Showcase</option>
                    {(data?.collections || []).map((c) => (
                      <option key={c.id} value={`/#collection/${c.id}`}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1">
                  Notification Title
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="e.g. Fresh Kampala Joggers Just Dropped!"
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5A4970] dark:text-[#B4A3CC] mb-1">
                  Message Body
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={4}
                  maxLength={260}
                  placeholder="Write the message users will see on their phone or desktop..."
                  value={notifBody}
                  onChange={(e) => setNotifBody(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setNotifyModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={notifSending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  {notifSending ? 'Sending...' : 'Push Notification Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
