import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Film,
  Heart,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  Send,
  Share2,
  ShoppingBag,
} from 'lucide-react';
import {
  addProductCommentInFirestore,
  reactToProductInFirestore,
} from '../lib/firestoreStore.ts';
import { buildWhatsAppUrl, formatDateShort, formatNaira } from '../lib/format.ts';
import type { Collection, Product, ProductComment, ReactionKey } from '../types.ts';
import { SmartImage } from './SmartImage.tsx';
import { VideoPlayer } from './VideoPlayer.tsx';

interface ProductDetailViewProps {
  product: Product;
  collection?: Collection;
  comments: ProductComment[];
  isWishlisted: boolean;
  customerUser?: { email: string; name?: string | null } | null;
  onCustomerGoogleSignIn?: () => Promise<void>;
  onBack: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, size: string, quantity: number) => void;
  onShare: (title: string, subtitle: string, path: string) => void;
  onReactionsUpdated: (productId: string, reactions: Record<ReactionKey, number>) => void;
  onCommentAdded: (comment: ProductComment) => void;
}

const REACTION_META: { key: ReactionKey; emoji: string; label: string }[] = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'love', emoji: '💜', label: 'Love' },
  { key: 'drip', emoji: '✨', label: 'Drip' },
  { key: 'clean', emoji: '👏', label: 'Clean' },
];

export function ProductDetailView({
  product,
  collection,
  comments,
  isWishlisted,
  customerUser,
  onCustomerGoogleSignIn,
  onBack,
  onToggleWishlist,
  onAddToCart,
  onShare,
  onReactionsUpdated,
  onCommentAdded,
}: ProductDetailViewProps) {
  const [activeMedia, setActiveMedia] = useState<{ type: 'image' | 'video'; index: number }>({
    type: 'image',
    index: 0,
  });
  const [selectedSize, setSelectedSize] = useState(product.sizes[1] || product.sizes[0] || 'M');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [authorName, setAuthorName] = useState(customerUser?.name || '');
  const [commentText, setCommentText] = useState('');
  const [commentReaction, setCommentReaction] = useState<ReactionKey>('fire');
  const [commentStatus, setCommentStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    setActiveMedia({ type: 'image', index: 0 });
    setSelectedSize(product.sizes[1] || product.sizes[0] || 'M');
    setQuantity(1);
  }, [product.id, product.sizes]);

  useEffect(() => {
    if (customerUser?.name && !authorName) {
      setAuthorName(customerUser.name);
    }
  }, [customerUser?.name, authorName]);

  const handleAdd = () => {
    onAddToCart(product, selectedSize, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleReact = async (reaction: ReactionKey) => {
    try {
      const updatedReactions = await reactToProductInFirestore(product, reaction);
      onReactionsUpdated(product.id, updatedReactions);
    } catch {
      // Errors handled via structured logger
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentStatus(null);
    setSubmittingComment(true);
    try {
      const result = await addProductCommentInFirestore({
        product,
        authorName,
        text: commentText,
        reaction: commentReaction,
      });
      onCommentAdded(result.comment);
      if (result.reactions) {
        onReactionsUpdated(product.id, result.reactions);
      }
      if (!customerUser?.name) {
        setAuthorName('');
      }
      setCommentText('');
      setCommentStatus({ type: 'ok', text: 'Your comment & reaction are live!' });
    } catch (err) {
      setCommentStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to post comment.',
      });
    } finally {
      setSubmittingComment(false);
    }
  };

  const videos = product.videos || [];
  const activeImage = product.images[activeMedia.index] || product.images[0] || '';
  const activeVideo = videos[activeMedia.index] || '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#5A4970] dark:text-[#B4A3CC] hover:text-[#6D11B8] dark:hover:text-[#C77DFF] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {collection?.name || 'Collection'}
      </button>

      {/* CONTIGUOUS PRODUCT GALLERY + PURCHASE MODULE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#F3EAFF] dark:bg-[#1D132B] border border-[#E4D3F8] dark:border-[#2E1F45]">
            {activeMedia.type === 'video' && activeVideo ? (
              <VideoPlayer
                src={activeVideo}
                title={`${product.name} · Video Clip ${activeMedia.index + 1}`}
                poster={product.images[0]}
              />
            ) : (
              <SmartImage
                src={activeImage}
                alt={product.name}
                fallbackTitle={product.name}
                className="w-full h-full object-cover"
              />
            )}
          </div>

          {(product.images.length > 1 || videos.length > 0) && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveMedia({ type: 'image', index: i })}
                  className={`w-20 h-24 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                    activeMedia.type === 'image' && activeMedia.index === i
                      ? 'border-[#6D11B8] dark:border-[#C77DFF]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <SmartImage src={img} alt={`${product.name} angle ${i + 1}`} />
                </button>
              ))}

              {videos.map((vid, i) => (
                <button
                  key={`${vid}-${i}`}
                  type="button"
                  onClick={() => setActiveMedia({ type: 'video', index: i })}
                  className={`relative w-20 h-24 rounded-xl overflow-hidden shrink-0 border-2 transition-all bg-[#0B0711] ${
                    activeMedia.type === 'video' && activeMedia.index === i
                      ? 'border-[#6D11B8] dark:border-[#C77DFF]'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  <video
                    src={vid}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover opacity-75"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-white">
                    <Film className="w-5 h-5 mb-1" />
                    <span className="text-[10px] font-semibold">Clip {i + 1}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* STICKY PURCHASE MODULE */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-6">
          <div>
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              {collection?.name || 'TFS Collection'}
              {product.badge ? ` · ${product.badge}` : ''}
              {product.stockCount <= 7 ? ` · Only ${product.stockCount} left` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
              {product.name}
            </h1>
            <div className="flex items-center justify-between mt-3">
              <p className="font-mono-tabular text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                {formatNaira(product.price)}
              </p>
              <span className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                Colourway: {product.colorway}
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#3E2F54] dark:text-[#CFC0E3]">
            {product.description}
          </p>

          {/* SIZE SELECTOR */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                Select Size
              </span>
              <span className="text-[#5A4970] dark:text-[#B4A3CC]">Unisex Fit</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`min-w-[48px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                    selectedSize === size
                      ? 'bg-[#6D11B8] border-[#6D11B8] text-white'
                      : 'bg-[#FAF6FF] dark:bg-[#0B0711] border-[#E4D3F8] dark:border-[#2E1F45] text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* QUANTITY & ADD TO CART */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-3 text-[#0D0814] dark:text-[#F7F1FF] hover:text-[#6D11B8]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-semibold tabular-nums text-[#0D0814] dark:text-[#F7F1FF]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="p-3 text-[#0D0814] dark:text-[#F7F1FF] hover:text-[#6D11B8]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors shadow-sm"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    Added to Bag
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    Add to Cart · {formatNaira(product.price * quantity)}
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <a
                href={buildWhatsAppUrl(
                  `Hi TFS, I want to order ${product.name} (Size ${selectedSize}, Qty ${quantity}) — ${formatNaira(
                    product.price * quantity
                  )}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
                Order on WhatsApp
              </a>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label="Save to wishlist"
                  className="flex-1 inline-flex items-center justify-center py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] transition-colors"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isWishlisted
                        ? 'fill-[#6D11B8] text-[#6D11B8] dark:fill-[#C77DFF] dark:text-[#C77DFF]'
                        : 'text-[#0D0814] dark:text-[#F7F1FF]'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onShare(
                      product.name,
                      `${collection?.name || 'TFS'} — ${formatNaira(product.price)}`,
                      `#product/${product.id}`
                    )
                  }
                  aria-label="Share product"
                  className="flex-1 inline-flex items-center justify-center py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] transition-colors"
                >
                  <Share2 className="w-4 h-4 text-[#0D0814] dark:text-[#F7F1FF]" />
                </button>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E4D3F8] dark:border-[#2E1F45] text-xs text-[#5A4970] dark:text-[#B4A3CC] space-y-1.5">
            <p>
              <span className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">Fit Notes:</span>{' '}
              {product.fitNotes}
            </p>
            <p>
              <span className="font-semibold text-[#0D0814] dark:text-[#F7F1FF]">Dispatch:</span>{' '}
              Ibadan pickup (₦0) · Ibadan doorstep (₦1,500) · Nationwide (₦4,000)
            </p>
          </div>
        </div>
      </div>

      {/* REACTIONS & COMMENTS SECTION BELOW — OPEN TO ALL SHOPPERS */}
      <section className="pt-10 border-t border-[#E4D3F8] dark:border-[#2E1F45] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
              Open Community Discussions
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
              Reactions & Customer Comments ({comments.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {REACTION_META.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => handleReact(r.key)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] text-sm transition-colors"
              >
                <span>{r.emoji}</span>
                <span className="font-medium text-[#0D0814] dark:text-[#F7F1FF]">{r.label}</span>
                <span className="font-mono-tabular text-xs text-[#6D11B8] dark:text-[#C77DFF]">
                  {product.reactions?.[r.key] || 0}
                </span>
              </button>
            ))}
          </div>

          <div className="space-y-3.5">
            {comments.length === 0 ? (
              <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] py-6">
                Be the first to react or leave a comment on this piece.
              </p>
            ) : (
              comments.map((cmt) => {
                const emoji = REACTION_META.find((r) => r.key === cmt.reaction)?.emoji;
                return (
                  <div
                    key={cmt.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                        {cmt.authorName} {emoji ? <span className="ml-1">{emoji}</span> : null}
                      </span>
                      <span className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                        {formatDateShort(cmt.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-[#3E2F54] dark:text-[#CFC0E3] mt-1.5 leading-relaxed">
                      {cmt.text}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                Leave a Comment
              </h3>
              <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-1">
                Open to everyone — share your thoughts on fit, fabric, or ask a question.
              </p>
            </div>

            {!customerUser && onCustomerGoogleSignIn && (
              <button
                type="button"
                onClick={() => void onCustomerGoogleSignIn()}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF] hover:border-[#6D11B8] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                Optional: Sign in with Gmail to auto-fill & unlock VIP perks
              </button>
            )}

            <form onSubmit={handleCommentSubmit} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Your Name"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
              />
              <div className="flex items-center gap-2">
                {REACTION_META.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setCommentReaction(r.key)}
                    className={`flex-1 py-2 rounded-xl border text-xs font-medium transition-colors ${
                      commentReaction === r.key
                        ? 'bg-[#6D11B8] border-[#6D11B8] text-white'
                        : 'bg-[#FAF6FF] dark:bg-[#0B0711] border-[#E4D3F8] dark:border-[#2E1F45] text-[#0D0814] dark:text-[#F7F1FF]'
                    }`}
                  >
                    {r.emoji} {r.label}
                  </button>
                ))}
              </div>
              <textarea
                required
                rows={3}
                placeholder="Your comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
              />
              {commentStatus && (
                <p
                  className={`text-xs ${
                    commentStatus.type === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {commentStatus.text}
                </p>
              )}
              <button
                type="submit"
                disabled={submittingComment}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                <Send className="w-4 h-4" />
                {submittingComment ? 'Posting...' : 'Post Comment'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
