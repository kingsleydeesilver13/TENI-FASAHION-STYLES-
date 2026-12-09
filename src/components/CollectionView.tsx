import { useEffect, useState } from 'react';
import { ArrowLeft, Film, Heart, Image as ImageIcon, Share2, ShoppingBag } from 'lucide-react';
import { formatNaira } from '../lib/format.ts';
import type { Collection, Product } from '../types.ts';
import { SmartImage } from './SmartImage.tsx';
import { VideoPlayer } from './VideoPlayer.tsx';

interface CollectionViewProps {
  collection: Collection;
  products: Product[];
  wishlistIds: string[];
  onBack: () => void;
  onOpenProduct: (productId: string) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: Product, size: string) => void;
  onShare: (title: string, subtitle: string, path: string) => void;
}

export function CollectionView({
  collection,
  products,
  wishlistIds,
  onBack,
  onOpenProduct,
  onToggleWishlist,
  onQuickAdd,
  onShare,
}: CollectionViewProps) {
  const [activeVideoIdx, setActiveVideoIdx] = useState<number | null>(null);
  const collectionVideos = collection.videos || [];

  useEffect(() => {
    setActiveVideoIdx(null);
  }, [collection.id]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#5A4970] dark:text-[#B4A3CC] hover:text-[#6D11B8] dark:hover:text-[#C77DFF] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Collections
      </button>

      <div className="rounded-3xl overflow-hidden border border-[#E4D3F8] dark:border-[#2E1F45] bg-gradient-to-br from-[#F3DBFF]/60 to-white dark:from-[#1B102B] dark:to-[#140D1E] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-4 space-y-3">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#F3EAFF] dark:bg-[#1D132B] border border-[#E4D3F8] dark:border-[#2E1F45]">
            {activeVideoIdx !== null && collectionVideos[activeVideoIdx] ? (
              <VideoPlayer
                src={collectionVideos[activeVideoIdx]}
                title={`${collection.name} · Lookbook Clip ${activeVideoIdx + 1}`}
                poster={collection.coverImage}
              />
            ) : (
              <SmartImage
                src={collection.coverImage}
                alt={collection.name}
                fallbackTitle={collection.name}
              />
            )}
          </div>
          {collectionVideos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveVideoIdx(null)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  activeVideoIdx === null
                    ? 'bg-[#6D11B8] border-[#6D11B8] text-white'
                    : 'bg-white dark:bg-[#140D1E] border-[#E4D3F8] dark:border-[#2E1F45] text-[#0D0814] dark:text-[#F7F1FF]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Cover Photo
              </button>
              {collectionVideos.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveVideoIdx(i)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    activeVideoIdx === i
                      ? 'bg-[#6D11B8] border-[#6D11B8] text-white'
                      : 'bg-white dark:bg-[#140D1E] border-[#E4D3F8] dark:border-[#2E1F45] text-[#0D0814] dark:text-[#F7F1FF]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Video {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="lg:col-span-8 space-y-4">
          <div className="text-xs text-[#6D11B8] dark:text-[#C77DFF] font-medium">
            TFS Collection
            {collection.badge ? ` · ${collection.badge}` : ''}
            {` · ${products.length} Styles Available`}
            {collectionVideos.length > 0 ? ` · ${collectionVideos.length} Video${collectionVideos.length > 1 ? 's' : ''}` : ''}
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            {collection.name}
          </h1>
          <p className="font-mono-tabular text-2xl font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
            {formatNaira(collection.basePrice)}
          </p>
          <p className="text-base leading-relaxed text-[#3E2F54] dark:text-[#CFC0E3] max-w-2xl">
            {collection.description}
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                onShare(
                  collection.name,
                  `${collection.tagline} — ${formatNaira(collection.basePrice)}`,
                  `#collection/${collection.id}`
                )
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#1D132B] text-sm font-medium text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8] transition-colors"
            >
              <Share2 className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF]" />
              Share Collection
            </button>
          </div>
        </div>
      </div>

      {/* ALL PICTURES / VARIANTS IN THIS COLLECTION */}
      <div className="space-y-6">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
          Pictures & Variants Inside {collection.name}
        </h2>

        {products.length === 0 ? (
          <div className="p-10 rounded-2xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-center text-sm text-[#5A4970] dark:text-[#B4A3CC]">
            New pieces are being added to this collection soon.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {products.map((prod) => {
              const saved = wishlistIds.includes(prod.id);
              return (
                <article
                  key={prod.id}
                  className="group rounded-2xl overflow-hidden bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] transition-all flex flex-col"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#F3EAFF] dark:bg-[#1D132B]">
                    <button
                      type="button"
                      onClick={() => onOpenProduct(prod.id)}
                      className="w-full h-full block"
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
                      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                      className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/90 dark:bg-[#140D1E]/90 flex items-center justify-center shadow-sm"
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

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                        {prod.colorway}
                        {prod.badge ? ` · ${prod.badge}` : ''}
                        {prod.images.length > 1 ? ` · ${prod.images.length} photos` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(prod.id)}
                        className="text-left font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:text-[#6D11B8] dark:hover:text-[#C77DFF] transition-colors mt-1"
                      >
                        {prod.name}
                      </button>
                      <p className="font-mono-tabular text-base font-semibold text-[#6D11B8] dark:text-[#C77DFF] mt-1">
                        {formatNaira(prod.price)}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#E4D3F8] dark:border-[#2E1F45]">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(prod.id)}
                        className="py-2.5 px-3 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] transition-colors"
                      >
                        View Picture
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAdd(prod, prod.sizes[1] || prod.sizes[0] || 'M')}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-xs font-semibold transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Add ({prod.sizes[1] || prod.sizes[0] || 'M'})
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
