import { useMemo, useState } from 'react';
import { ArrowRight, Heart, Search, Share2, SlidersHorizontal, X } from 'lucide-react';
import { formatNaira } from '../lib/format.ts';
import type { Collection, Product } from '../types.ts';
import { SmartImage } from './SmartImage.tsx';

interface ShopViewProps {
  collections: Collection[];
  products: Product[];
  wishlistIds: string[];
  initialWishlistOnly?: boolean;
  onToggleWishlist: (productId: string) => void;
  onOpenCollection: (collectionId: string) => void;
  onOpenProduct: (productId: string) => void;
  onShare: (title: string, subtitle: string, path: string) => void;
}

const ALL_SIZES = ['All', 'S', 'M', 'L', 'XL', 'XXL'];

export function ShopView({
  collections,
  products,
  wishlistIds,
  initialWishlistOnly = false,
  onToggleWishlist,
  onOpenCollection,
  onOpenProduct,
  onShare,
}: ShopViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [wishlistOnly, setWishlistOnly] = useState(initialWishlistOnly);

  const filteredCollections = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = collections.filter((col) => {
      if (selectedCollection !== 'all' && col.id !== selectedCollection) return false;
      const colProducts = products.filter((p) => p.collectionId === col.id);
      if (wishlistOnly && !colProducts.some((p) => wishlistIds.includes(p.id))) return false;
      if (selectedSize !== 'All' && !colProducts.some((p) => p.sizes.includes(selectedSize))) {
        return false;
      }
      if (!q) return true;
      return (
        col.name.toLowerCase().includes(q) ||
        col.tagline.toLowerCase().includes(q) ||
        colProducts.some(
          (p) =>
            p.name.toLowerCase().includes(q) || p.colorway.toLowerCase().includes(q)
        )
      );
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.basePrice - b.basePrice);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    return list;
  }, [collections, products, search, selectedCollection, selectedSize, sortBy, wishlistOnly, wishlistIds]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedCollection !== 'all' && p.collectionId !== selectedCollection) return false;
      if (selectedSize !== 'All' && !p.sizes.includes(selectedSize)) return false;
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      if (!q) return true;
      const col = collections.find((c) => c.id === p.collectionId);
      return (
        p.name.toLowerCase().includes(q) ||
        p.colorway.toLowerCase().includes(q) ||
        (col?.name.toLowerCase().includes(q) ?? false)
      );
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, collections, search, selectedCollection, selectedSize, sortBy, wishlistOnly, wishlistIds]);

  const clearFilters = () => {
    setSearch('');
    setSelectedCollection('all');
    setSelectedSize('All');
    setSortBy('featured');
    setWishlistOnly(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4D3F8] dark:border-[#2E1F45] pb-6">
        <div>
          <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
            TFS Catalog
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
            All Collections & Pieces
          </h1>
          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] mt-2">
            Search by collection name (e.g. Kampala, Jorts, Stripe), filter by size or price, and save favourites.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWishlistOnly((v) => !v)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors whitespace-nowrap self-start md:self-auto ${
            wishlistOnly
              ? 'bg-[#6D11B8] border-[#6D11B8] text-white'
              : 'bg-white dark:bg-[#140D1E] border-[#E4D3F8] dark:border-[#2E1F45] text-[#0D0814] dark:text-[#F7F1FF] hover:border-[#6D11B8]'
          }`}
        >
          <Heart className={`w-4 h-4 ${wishlistOnly ? 'fill-white' : ''}`} />
          Saved Wishlist ({wishlistIds.length})
        </button>
      </div>

      {/* SEARCH & FILTER BAR */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-[#5A4970] dark:text-[#B4A3CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search collections e.g. Kampala, Jorts..."
            aria-label="Search collections and products"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value)}
            aria-label="Filter by collection"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
          >
            <option value="all">All Collections ({collections.length})</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3 flex items-center gap-1 p-1 rounded-xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45] overflow-x-auto">
          {ALL_SIZES.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSelectedSize(sz)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedSize === sz
                  ? 'bg-[#6D11B8] text-white'
                  : 'text-[#5A4970] dark:text-[#B4A3CC] hover:text-[#0D0814] dark:hover:text-white'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>

        <div className="md:col-span-2 flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#5A4970] dark:text-[#B4A3CC] shrink-0 hidden lg:block" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort by price"
            className="w-full px-3 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* COLLECTIONS CARDS */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            Collections ({filteredCollections.length})
          </h2>
          {(search || selectedCollection !== 'all' || selectedSize !== 'All' || wishlistOnly) && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              Reset filters
            </button>
          )}
        </div>

        {filteredCollections.length === 0 ? (
          <div className="p-10 rounded-2xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-center">
            <p className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              No matching collections found
            </p>
            <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] mt-1">
              Try clearing your search or size filter to browse all TFS drops.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredCollections.map((col) => {
              const count = products.filter((p) => p.collectionId === col.id).length;
              return (
                <article
                  key={col.id}
                  className="group flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] transition-all hover:-translate-y-0.5 hover:shadow-lg"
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
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                      <div>
                        <p className="text-xs text-[#E4C2FF]">
                          {count} {count === 1 ? 'Picture' : 'Pictures & Variants'}
                          {col.badge ? ` · ${col.badge}` : ''}
                        </p>
                        <h3 className="font-display text-2xl font-semibold leading-tight mt-0.5">
                          {col.name}
                        </h3>
                      </div>
                      <span className="font-mono-tabular text-sm font-medium bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                        {formatNaira(col.basePrice)}
                      </span>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC]">
                      {col.tagline}
                    </p>
                    <div className="flex items-center justify-between pt-3 border-t border-[#E4D3F8] dark:border-[#2E1F45]">
                      <button
                        type="button"
                        onClick={() => onOpenCollection(col.id)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF] hover:underline"
                      >
                        Explore Pictures
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onShare(col.name, `${col.tagline} — ${formatNaira(col.basePrice)}`, `#collection/${col.id}`)
                        }
                        aria-label={`Share ${col.name}`}
                        className="p-2 rounded-lg text-[#5A4970] dark:text-[#B4A3CC] hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B]"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ALL MATCHING VARIANTS / PICTURES */}
      <section className="space-y-6 pt-4 border-t border-[#E4D3F8] dark:border-[#2E1F45]">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
          Individual Pieces & Colourways ({filteredProducts.length})
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredProducts.map((prod) => {
            const col = collections.find((c) => c.id === prod.collectionId);
            const saved = wishlistIds.includes(prod.id);
            return (
              <div
                key={prod.id}
                className="group rounded-2xl overflow-hidden bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] hover:border-[#6D11B8] dark:hover:border-[#9D4EDD] transition-all flex flex-col"
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-[#F3EAFF] dark:bg-[#1D132B]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(prod.id)}
                    className="w-full h-full block text-left"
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
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 dark:bg-[#140D1E]/90 flex items-center justify-center shadow-sm"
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
                <div className="p-4 space-y-1.5">
                  <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] truncate">
                    {col?.name}
                    {prod.badge ? ` · ${prod.badge}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenProduct(prod.id)}
                    className="text-left text-base font-semibold text-[#0D0814] dark:text-[#F7F1FF] hover:text-[#6D11B8] dark:hover:text-[#C77DFF] transition-colors line-clamp-1"
                  >
                    {prod.name}
                  </button>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono-tabular text-sm font-semibold text-[#6D11B8] dark:text-[#C77DFF]">
                      {formatNaira(prod.price)}
                    </span>
                    <span className="text-xs text-[#5A4970] dark:text-[#B4A3CC]">
                      {prod.sizes.join(' / ')}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
