import React, { useState, useMemo, useEffect } from 'react';
import { ArrowLeft, ArrowUpDown } from 'lucide-react';
import { ProductCard } from './ProductCard';
import { Product, Language, CategoryItem } from '../types';
import { MAIN_CATEGORIES, MainCategory } from './MainCategoryCircles';
import { doesProductMatchCategory, doesProductMatchSubcategory } from '../utils/categoryMatcher';

interface CatalogueViewProps {
  products: Product[];
  categories?: CategoryItem[];
  currentLang: Language;
  wishlistIds: string[];
  initialCategory?: string;
  onToggleWishlist: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onBackToHome: () => void;
}

export const CatalogueView: React.FC<CatalogueViewProps> = ({
  products,
  categories,
  currentLang,
  wishlistIds,
  initialCategory = 'all',
  onToggleWishlist,
  onSelectProduct,
  onBackToHome,
}) => {
  const isMr = currentLang === 'mr';

  const [selectedMainCatSlug, setSelectedMainCatSlug] = useState<string>(initialCategory);
  const [selectedSubCatSlug, setSelectedSubCatSlug] = useState<string>('all');
  const [selectedPurity, setSelectedPurity] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'weight-asc' | 'weight-desc'>('popular');

  // When initialCategory changes from outside
  useEffect(() => {
    setSelectedMainCatSlug(initialCategory);
    setSelectedSubCatSlug('all');
  }, [initialCategory]);

  // Merge dynamic Firestore categories with built-in defaults
  const displayCategories: MainCategory[] = useMemo(() => {
    if (categories && categories.length > 0) {
      return categories.map((cat) => {
        const defaultMatch = MAIN_CATEGORIES.find(
          (m) => m.slug === cat.slug || m.id === cat.id
        );
        const subs = (cat.subcategories || []).map((s) => ({
          id: s.id,
          marathiName: s.marathiName,
          name: s.name,
          image: s.image || defaultMatch?.image || '',
          slug: s.slug,
        }));
        return {
          id: cat.id || cat.slug,
          slug: cat.slug || cat.id,
          marathiName: cat.marathiName,
          name: cat.name,
          bgToken: defaultMatch?.bgToken || 'bg-[#FAF8F4] border-[#D7B95F]/40',
          image: cat.image || defaultMatch?.image || '',
          subcategories: subs.length > 0 ? subs : (defaultMatch?.subcategories || []),
        };
      });
    }
    return MAIN_CATEGORIES;
  }, [categories]);

  // Find the active main category object if any
  const currentMainCat = displayCategories.find(
    (c) => c.slug === selectedMainCatSlug || c.id === selectedMainCatSlug
  );

  // Available subcategories to show
  const subcategoriesToShow = currentMainCat ? currentMainCat.subcategories : [];

  // Filtered products list
  const filteredProducts = useMemo(() => {
    const activeSubObj = subcategoriesToShow.find((s) => s.slug === selectedSubCatSlug);

    return products.filter((p) => {
      // Purity filter
      if (selectedPurity !== 'all') {
        if (!p.purity || !p.purity.toLowerCase().includes(selectedPurity.toLowerCase())) {
          return false;
        }
      }

      // Subcategory filter
      if (!doesProductMatchSubcategory(p, selectedSubCatSlug, activeSubObj)) {
        return false;
      }

      // Main category filter
      if (!doesProductMatchCategory(p, selectedMainCatSlug, currentMainCat)) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      const weightA = parseFloat(a.weight) || 0;
      const weightB = parseFloat(b.weight) || 0;
      if (sortBy === 'weight-asc') return weightA - weightB;
      if (sortBy === 'weight-desc') return weightB - weightA;
      return 0; // 'popular' preserves curated default order
    });
  }, [products, selectedMainCatSlug, selectedSubCatSlug, selectedPurity, sortBy, currentMainCat, subcategoriesToShow]);

  const pageTitle = currentMainCat 
    ? (isMr ? currentMainCat.marathiName : currentMainCat.name)
    : (isMr ? 'सर्व दागिने' : 'All Jewellery');

  return (
    <div className="py-8 md:py-14 px-4 md:px-8 max-w-7xl mx-auto min-h-screen text-left">
      
      {/* Top Breadcrumb: मुख्यपृष्ठ / सोन्याचे दागिने */}
      <div className="flex items-center space-x-2 text-xs text-[#766A61] font-marathi-serif mb-6">
        <button
          onClick={onBackToHome}
          className="flex items-center space-x-1.5 text-[#3C0015] hover:text-[#500018] font-semibold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isMr ? 'मुख्यपृष्ठ' : 'Home'}</span>
        </button>
        <span className="text-[#D7B95F]/50">/</span>
        <span className="text-[#29231F] font-semibold">{pageTitle}</span>
        {selectedSubCatSlug !== 'all' && (
          <>
            <span className="text-[#D7B95F]/50">/</span>
            <span className="text-[#3C0015] font-semibold">
              {subcategoriesToShow.find((s) => s.slug === selectedSubCatSlug)
                ? (isMr 
                    ? subcategoriesToShow.find((s) => s.slug === selectedSubCatSlug)?.marathiName 
                    : subcategoriesToShow.find((s) => s.slug === selectedSubCatSlug)?.name)
                : selectedSubCatSlug}
            </span>
          </>
        )}
      </div>

      {/* Heading & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 pb-4 border-b border-[#D7B95F]/25 gap-4">
        <div>
          <h1 className="font-marathi-display text-3xl sm:text-4xl font-bold text-[#3C0015] tracking-tight">
            {pageTitle}
          </h1>
          <p className="font-marathi-serif text-xs sm:text-sm text-[#766A61] mt-1">
            {isMr
              ? `एकूण ${filteredProducts.length} अस्सल दागिने उपलब्ध • WhatsApp वर त्वरित दर व चौकशी`
              : `${filteredProducts.length} authentic pieces available • Enquire on WhatsApp for live rates`}
          </p>
        </div>

        {/* Purity & Sort selectors */}
        <div className="flex items-center flex-wrap gap-2 text-xs font-marathi-serif">
          {/* Purity filter pills */}
          <div className="flex items-center space-x-1 bg-[#FAF8F4] p-1 rounded-lg border border-[#D7B95F]/35">
            {[
              { id: 'all', labelMr: 'सर्व शुद्धता', labelEn: 'All Purity' },
              { id: '22K', labelMr: '२२ कॅरेट (916)', labelEn: '22K Hallmarked' },
              { id: '24K', labelMr: '२४ कॅरेट (999)', labelEn: '24K Pure' },
              { id: '18K', labelMr: '१८ कॅरेट', labelEn: '18K Diamond' },
              { id: 'Silver', labelMr: 'चांदी (92.5)', labelEn: '925 Silver' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedPurity(p.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                  selectedPurity === p.id
                    ? 'bg-[#3C0015] text-[#F3F0EA]'
                    : 'text-[#29231F] hover:bg-[#F3F0EA]'
                }`}
              >
                {isMr ? p.labelMr : p.labelEn}
              </button>
            ))}
          </div>

          {/* Sort selector */}
          <div className="flex items-center space-x-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#766A61]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-[#FAF8F4] border border-[#D7B95F]/35 text-[#29231F] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#3C0015] text-xs"
            >
              <option value="popular">{isMr ? 'निवडक / सर्व' : 'Curated'}</option>
              <option value="weight-asc">{isMr ? 'वजन: कमी ते जास्त' : 'Gross Wt: Low to High'}</option>
              <option value="weight-desc">{isMr ? 'वजन: जास्त ते कमी' : 'Gross Wt: High to Low'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* MAIN CATEGORIES TABS (If user wants to switch category) */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-3 mb-6 no-scrollbar">
        <button
          onClick={() => {
            setSelectedMainCatSlug('all');
            setSelectedSubCatSlug('all');
          }}
          className={`px-4 py-2 rounded-full text-xs font-marathi-serif whitespace-nowrap transition-colors flex-shrink-0 ${
            selectedMainCatSlug === 'all'
              ? 'bg-[#3C0015] text-[#F3F0EA] font-bold'
              : 'bg-[#FAF8F4] text-[#29231F] border border-[#D7B95F]/30 hover:border-[#3C0015]'
          }`}
        >
          {isMr ? 'सर्व दागिने' : 'All Jewellery'}
        </button>

        {displayCategories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => {
              setSelectedMainCatSlug(cat.slug);
              setSelectedSubCatSlug('all');
            }}
            className={`px-4 py-2 rounded-full text-xs font-marathi-serif whitespace-nowrap transition-colors flex-shrink-0 ${
              selectedMainCatSlug === cat.slug
                ? 'bg-[#3C0015] text-[#F3F0EA] font-bold'
                : 'bg-[#FAF8F4] text-[#29231F] border border-[#D7B95F]/30 hover:border-[#3C0015]'
            }`}
          >
            {isMr ? cat.marathiName : cat.name}
          </button>
        ))}
      </div>

      {/* SUBCATEGORY DESIGN: Simple visual tiles: Image + Name */}
      {subcategoriesToShow.length > 0 && (
        <div className="mb-10 p-5 rounded-2xl bg-[#FAF8F4] border border-[#D7B95F]/30">
          <div className="text-xs uppercase tracking-wider text-[#766A61] font-semibold mb-3 font-marathi-serif flex items-center justify-between">
            <span>{isMr ? 'उप-श्रेणी निवडा:' : 'Select Subcategory:'}</span>
            {selectedSubCatSlug !== 'all' && (
              <button
                onClick={() => setSelectedSubCatSlug('all')}
                className="text-xs text-[#3C0015] underline"
              >
                {isMr ? 'सर्व उप-दागिने पहा' : 'Reset subcategory'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {subcategoriesToShow.map((sub) => {
              const isSubActive = selectedSubCatSlug === sub.slug;
              return (
                <div
                  key={sub.id}
                  onClick={() => setSelectedSubCatSlug(sub.slug)}
                  className={`group rounded-xl p-2 border transition-all duration-300 cursor-pointer flex items-center space-x-2.5 ${
                    isSubActive
                      ? 'bg-[#3C0015] text-[#F3F0EA] border-[#3C0015] shadow-xs'
                      : 'bg-white hover:bg-[#F3F0EA] border-[#D7B95F]/25 text-[#29231F]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-[#F3F0EA]">
                    {sub.image ? (
                      <img
                        src={sub.image}
                        alt={sub.marathiName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-[#3C0015]">
                        {(sub.marathiName || sub.name || '').slice(0, 2)}
                      </div>
                    )}
                  </div>
                  <span className="font-marathi-serif text-xs font-semibold truncate">
                    {isMr ? sub.marathiName : sub.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PRODUCT GRID: Desktop: 4 products per row, Tablet: 3, Mobile: 2 */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              currentLang={currentLang}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onSelectProduct={onSelectProduct}
            />
          ))}
        </div>
      ) : (
        <div className="py-20 text-center bg-[#FAF8F4] rounded-2xl border border-[#D7B95F]/20">
          <p className="font-marathi-serif text-[#766A61] text-base mb-4">
            {isMr ? 'या श्रेणीमध्ये सध्या कोणतेही दागिने उपलब्ध नाहीत.' : 'No jewellery found in this category.'}
          </p>
          <button
            onClick={() => {
              setSelectedMainCatSlug('all');
              setSelectedSubCatSlug('all');
            }}
            className="px-6 py-2 rounded-full bg-[#3C0015] text-[#F3F0EA] text-xs font-marathi-serif font-bold"
          >
            {isMr ? 'सर्व दागिने पहा' : 'View All Jewellery'}
          </button>
        </div>
      )}

    </div>
  );
};
