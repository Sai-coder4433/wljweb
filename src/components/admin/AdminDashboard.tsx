import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Gem,
  FolderPlus,
  Image as ImageIcon,
  MessageSquareQuote,
  TrendingUp,
  Plus,
  Search,
  ExternalLink,
  LogOut,
  Trash2,
  Edit,
  CheckCircle2,
  XCircle,
  ArrowRight,
  KeyRound,
  Settings,
  Camera,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Stamp,
  Star,
} from 'lucide-react';
import {
  Product,
  HeroSlide,
  Testimonial,
  DailyRates,
  CategoryItem,
  WatermarkSettings,
} from '../../types';
import {
  saveProduct,
  updateProductsOrder,
  deleteProduct,
  saveCategory,
  updateCategoriesOrder,
  deleteCategory,
  saveHeroSlide,
  deleteHeroSlide,
  saveTestimonial,
  deleteTestimonial,
  updateDailyRates,
  seedProductsBatch,
  seedHeroSlidesBatch,
  seedTestimonialsBatch,
  seedCategoriesBatch,
  getCachedWatermarkSettings,
  subscribeWatermarkSettings,
} from '../../services/firestoreDataService';
import { uploadImageToStorage } from '../../services/storageService';
import { PRODUCTS, CATEGORIES } from '../../data/jewelleryData';
import { doesProductMatchCategory } from '../../utils/categoryMatcher';
import { DEFAULT_HERO_SLIDES, DEFAULT_TESTIMONIALS, DEFAULT_RATES } from '../../data/initialData';
import { AdminProductModal } from './AdminProductModal';
import { AdminCategoryModal } from './AdminCategoryModal';
import { AdminHeroModal } from './AdminHeroModal';
import { AdminTestimonialModal } from './AdminTestimonialModal';
import { AdminRatesModal } from './AdminRatesModal';
import { AdminSettings } from './AdminSettings';
import { AdminWatermarkSettings } from './AdminWatermarkSettings';

interface AdminDashboardProps {
  products: Product[];
  categories: CategoryItem[];
  heroSlides: HeroSlide[];
  testimonials: Testimonial[];
  rates: DailyRates;
  onExitToStore: () => void;
  onLogout: () => void;
  firebaseConnected?: boolean;
}

type TabType =
  | 'overview'
  | 'products'
  | 'categories'
  | 'hero'
  | 'testimonials'
  | 'rates'
  | 'watermark'
  | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  categories = [],
  heroSlides,
  testimonials,
  rates,
  onExitToStore,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);

  const [isHeroModalOpen, setIsHeroModalOpen] = useState(false);
  const [editingHeroSlide, setEditingHeroSlide] = useState<HeroSlide | null>(null);

  const [isTestimonialModalOpen, setIsTestimonialModalOpen] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<Testimonial | null>(null);

  const [isRatesModalOpen, setIsRatesModalOpen] = useState(false);

  // Security / PIN change modal
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [pinChangeMsg, setPinChangeMsg] = useState('');

  // Filters & Search for Products
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');

  // Action toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isReordering, setIsReordering] = useState(false);

  // Drag-and-drop state for Products & Categories
  const [draggedProductId, setDraggedProductId] = useState<string | null>(null);
  const [dragOverProductId, setDragOverProductId] = useState<string | null>(null);
  const [draggedCategoryId, setDraggedCategoryId] = useState<string | null>(null);
  const [dragOverCategoryId, setDragOverCategoryId] = useState<string | null>(null);

  // Persistent Logo & Watermark Settings state
  const [watermarkSettings, setWatermarkSettings] = useState<WatermarkSettings>(() =>
    getCachedWatermarkSettings()
  );

  useEffect(() => {
    const unsubWatermark = subscribeWatermarkSettings(
      (ws) => setWatermarkSettings(ws),
      () => {}
    );
    return () => {
      unsubWatermark();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Filtered Products
  const filteredProducts = products.filter((prod) => {
    const matchesSearch =
      prod.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      prod.marathiName.toLowerCase().includes(productSearch.toLowerCase()) ||
      prod.sku.toLowerCase().includes(productSearch.toLowerCase()) ||
      prod.category.toLowerCase().includes(productSearch.toLowerCase());

    const matchesCategory =
      categoryFilter === 'all' ||
      doesProductMatchCategory(
        prod,
        categoryFilter,
        categories.find((c) => c.slug === categoryFilter || c.id === categoryFilter)
      );
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'in_stock' && (prod.inStock ?? true)) ||
      (stockFilter === 'out_of_stock' && prod.inStock === false);

    return matchesSearch && matchesCategory && matchesStock;
  });

  // Generic sequence reorder helper supporting both drag-and-drop and up/down buttons
  const persistMovedItem = async <T extends { id: string; order?: number }>(
    fullList: T[],
    subsetList: T[],
    fromId: string,
    toId: string,
    persistOrder: (ordered: T[]) => Promise<void>,
    toastLabel: string
  ) => {
    if (isReordering || fromId === toId) return;
    const fromSubIdx = subsetList.findIndex((x) => x.id === fromId);
    const toSubIdx = subsetList.findIndex((x) => x.id === toId);
    if (fromSubIdx === -1 || toSubIdx === -1) return;

    const slotPositions = subsetList
      .map((item) => fullList.findIndex((x) => x.id === item.id))
      .filter((pos) => pos !== -1)
      .sort((a, b) => a - b);

    if (slotPositions.length !== subsetList.length) return;

    const reorderedSubset = [...subsetList];
    const [moved] = reorderedSubset.splice(fromSubIdx, 1);
    reorderedSubset.splice(toSubIdx, 0, moved);

    const updatedFull = [...fullList];
    slotPositions.forEach((pos, idx) => {
      updatedFull[pos] = reorderedSubset[idx];
    });

    const normalized = updatedFull.map((item, idx) => ({ ...item, order: idx + 1 }));

    try {
      setIsReordering(true);
      await persistOrder(normalized);
      showToast(toastLabel);
    } catch (err: any) {
      console.error(err);
      showToast('Error updating order: ' + (err.message || 'Error'));
    } finally {
      setIsReordering(false);
    }
  };

  const handleMoveProduct = async (filteredIdx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? filteredIdx - 1 : filteredIdx + 1;
    if (targetIdx < 0 || targetIdx >= filteredProducts.length) return;
    const currentItem = filteredProducts[filteredIdx];
    const targetItem = filteredProducts[targetIdx];
    await persistMovedItem(
      products,
      filteredProducts,
      currentItem.id,
      targetItem.id,
      updateProductsOrder,
      `Order updated: ${currentItem.name || currentItem.marathiName}`
    );
  };

  const handleDropProduct = async (targetProductId: string) => {
    const sourceId = draggedProductId;
    setDraggedProductId(null);
    setDragOverProductId(null);
    if (!sourceId || sourceId === targetProductId) return;
    const sourceItem = filteredProducts.find((p) => p.id === sourceId);
    if (!sourceItem) return;
    await persistMovedItem(
      products,
      filteredProducts,
      sourceId,
      targetProductId,
      updateProductsOrder,
      `Order updated: ${sourceItem.name || sourceItem.marathiName}`
    );
  };

  const handleMoveCategory = async (idx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const currentCat = categories[idx];
    const targetCat = categories[targetIdx];
    await persistMovedItem(
      categories,
      categories,
      currentCat.id,
      targetCat.id,
      updateCategoriesOrder,
      `Category order updated: ${currentCat.name}`
    );
  };

  const handleDropCategory = async (targetCategoryId: string) => {
    const sourceId = draggedCategoryId;
    setDraggedCategoryId(null);
    setDragOverCategoryId(null);
    if (!sourceId || sourceId === targetCategoryId) return;
    const sourceCat = categories.find((c) => c.id === sourceId);
    if (!sourceCat) return;
    await persistMovedItem(
      categories,
      categories,
      sourceId,
      targetCategoryId,
      updateCategoriesOrder,
      `Category order updated: ${sourceCat.name}`
    );
  };

  // Product CRUD
  const handleSaveProduct = async (product: Product) => {
    const nextOrder =
      typeof product.order === 'number'
        ? product.order
        : products.reduce((max, p, i) => Math.max(max, Number(p.order ?? i + 1)), 0) + 1;
    await saveProduct({ ...product, order: nextOrder });

    // Auto-sync subcategory to category in Firestore if not already present
    const subName = (product.marathiSubcategory || product.subcategory || '').trim();
    if (subName && product.category) {
      const targetCategory = categories.find(
        (c) => c.slug === product.category || c.id === product.category
      );
      if (targetCategory) {
        const existingSubs = targetCategory.subcategories || [];
        const exists = existingSubs.some(
          (s) =>
            s.marathiName.toLowerCase() === subName.toLowerCase() ||
            s.name.toLowerCase() === subName.toLowerCase()
        );
        if (!exists) {
          const autoSlug =
            subName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, '') || `sub-${Date.now()}`;
          const newSubItem = {
            id: `sub-${Date.now()}`,
            name: subName,
            marathiName: subName,
            slug: autoSlug,
            image: '',
          };
          const updatedCategory: CategoryItem = {
            ...targetCategory,
            subcategories: [...existingSubs, newSubItem],
          };
          await saveCategory(updatedCategory);
        }
      }
    }

    showToast(`Product saved: ${product.name || product.marathiName}`);
  };

  const handleQuickAddSubcategory = async (categoryId: string, subName: string) => {
    const trimmed = subName.trim();
    if (!trimmed) return;
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;

    const existing = cat.subcategories || [];
    if (
      existing.some(
        (s) =>
          s.marathiName.toLowerCase() === trimmed.toLowerCase() ||
          s.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      showToast(`'${trimmed}' already exists in this category.`);
      return;
    }

    const autoSlug =
      trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') ||
      `sub-${Date.now()}`;
    const newSubItem = {
      id: `sub-${Date.now()}`,
      name: trimmed,
      marathiName: trimmed,
      slug: autoSlug,
      image: '',
    };

    const updatedCat: CategoryItem = {
      ...cat,
      subcategories: [...existing, newSubItem],
    };

    await saveCategory(updatedCat);
    showToast(`Subcategory added: ${trimmed}`);
  };

  const handleUploadSubcategoryPhoto = async (cat: CategoryItem, subId: string, file: File) => {
    try {
      showToast('Uploading subcategory image...');
      const res = await uploadImageToStorage(file, 'subcategories');
      const updatedSubs = (cat.subcategories || []).map((s) =>
        s.id === subId ? { ...s, image: res.url } : s
      );
      await saveCategory({ ...cat, subcategories: updatedSubs });
      showToast('Subcategory image saved.');
    } catch (err: any) {
      console.error(err);
      showToast('Upload error: ' + (err.message || 'Error'));
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (window.confirm(`Delete this product?\n${name}`)) {
      await deleteProduct(id);
      showToast(`Product deleted: ${name}`);
    }
  };

  const handleToggleStock = async (product: Product) => {
    const updated = { ...product, inStock: !product.inStock };
    await saveProduct(updated);
    showToast(`${product.name}: ${updated.inStock ? 'In Stock' : 'Out of Stock'}`);
  };

  // Category CRUD
  const handleSaveCategory = async (cat: CategoryItem) => {
    const nextOrder =
      typeof cat.order === 'number'
        ? cat.order
        : categories.reduce((max, c, i) => Math.max(max, Number(c.order ?? i + 1)), 0) + 1;
    await saveCategory({ ...cat, order: nextOrder });
    showToast(`Category saved: ${cat.name}`);
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (window.confirm(`Delete this category?\n${name}`)) {
      await deleteCategory(id);
      showToast(`Category deleted: ${name}`);
    }
  };

  // Hero CRUD
  const handleSaveHeroSlide = async (slide: HeroSlide) => {
    await saveHeroSlide(slide);
    showToast('Hero banner saved.');
  };

  const handleDeleteHeroSlide = async (id: string | number) => {
    if (window.confirm('Delete this hero banner?')) {
      await deleteHeroSlide(id);
      showToast('Hero banner deleted.');
    }
  };

  // Testimonial CRUD
  const handleSaveTestimonial = async (testi: Testimonial) => {
    await saveTestimonial(testi);
    showToast(`Review saved: ${testi.nameEn || testi.nameMr}`);
  };

  const handleDeleteTestimonial = async (id: string | number, name: string) => {
    if (window.confirm(`Delete this review?\n${name}`)) {
      await deleteTestimonial(id);
      showToast('Review deleted.');
    }
  };

  // Rates CRUD
  const handleSaveRates = async (updatedRates: DailyRates) => {
    await updateDailyRates(updatedRates);
    showToast('Gold and silver rates updated.');
  };

  // PIN Change Handler
  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      setPinChangeMsg('PIN must be at least 4 characters.');
      return;
    }
    localStorage.setItem('wlj_admin_custom_pin', newPin.trim());
    setPinChangeMsg('PIN updated.');
    setTimeout(() => {
      setIsPinModalOpen(false);
      setPinChangeMsg('');
      setNewPin('');
      showToast('New PIN saved.');
    }, 1000);
  };

  // Reseed all data
  const handleReseedAll = async () => {
    if (!window.confirm('Restore default products, categories, banners, and reviews to cloud?')) {
      return;
    }

    try {
      setIsSeeding(true);
      await seedProductsBatch(PRODUCTS);
      await seedCategoriesBatch(CATEGORIES);
      await seedHeroSlidesBatch(DEFAULT_HERO_SLIDES);
      await seedTestimonialsBatch(DEFAULT_TESTIMONIALS);
      await updateDailyRates(DEFAULT_RATES);
      showToast('Default data restored.');
    } catch (err: any) {
      console.error(err);
      showToast('Restore failed: ' + err.message);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Simple Top Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-sm sm:text-base text-slate-900">
              Wafgaonkar Laxmi Jewellers
            </span>
            <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
              Admin Panel
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              onClick={onExitToStore}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Website</span>
            </button>

            <button
              onClick={onLogout}
              title="Logout"
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex overflow-x-auto space-x-1 border-t border-slate-100 scrollbar-none">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'overview'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            Dashboard
          </button>

          <button
            onClick={() => setActiveTab('products')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'products'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Gem className="w-3.5 h-3.5" />
            Products ({products.length})
          </button>

          <button
            onClick={() => setActiveTab('categories')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'categories'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Categories ({categories.length})
          </button>

          <button
            onClick={() => setActiveTab('hero')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'hero'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Banners ({heroSlides.length})
          </button>

          <button
            onClick={() => setActiveTab('testimonials')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'testimonials'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquareQuote className="w-3.5 h-3.5" />
            Reviews ({testimonials.length})
          </button>

          <button
            onClick={() => setActiveTab('rates')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'rates'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Gold Rates
          </button>

          <button
            onClick={() => setActiveTab('watermark')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'watermark'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Stamp className="w-3.5 h-3.5" />
            Logo &amp; Watermark Settings
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'settings'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Settings
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 w-full flex-grow">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage products, categories, rates, and brand logo watermark.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingCategory(null);
                    setIsCategoryModalOpen(true);
                  }}
                  className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Category
                </button>

                <button
                  onClick={() => {
                    setEditingProduct(null);
                    setIsProductModalOpen(true);
                  }}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Product
                </button>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div
                onClick={() => setActiveTab('products')}
                className="bg-white p-4 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer"
              >
                <div className="text-xs text-slate-500">Products</div>
                <div className="mt-1 text-2xl font-semibold text-slate-900">{products.length}</div>
                <div className="mt-1 text-[11px] text-emerald-700">
                  {products.filter((p) => p.inStock ?? true).length} in stock
                </div>
              </div>

              <div
                onClick={() => setActiveTab('categories')}
                className="bg-white p-4 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer"
              >
                <div className="text-xs text-slate-500">Categories</div>
                <div className="mt-1 text-2xl font-semibold text-slate-900">{categories.length}</div>
                <div className="mt-1 text-[11px] text-slate-500">Active categories</div>
              </div>

              <div
                onClick={() => setActiveTab('hero')}
                className="bg-white p-4 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer"
              >
                <div className="text-xs text-slate-500">Banners</div>
                <div className="mt-1 text-2xl font-semibold text-slate-900">{heroSlides.length}</div>
                <div className="mt-1 text-[11px] text-slate-500">Homepage slides</div>
              </div>

              <div
                onClick={() => setActiveTab('testimonials')}
                className="bg-white p-4 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer"
              >
                <div className="text-xs text-slate-500">Reviews</div>
                <div className="mt-1 text-2xl font-semibold text-slate-900">{testimonials.length}</div>
                <div className="mt-1 text-[11px] text-slate-500">Customer reviews</div>
              </div>

              <div
                onClick={() => setIsRatesModalOpen(true)}
                className="bg-white p-4 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer"
              >
                <div className="text-xs text-slate-500">24K Gold (10g)</div>
                <div className="mt-1 text-xl font-semibold text-slate-900">
                  ₹{(rates.gold24K_10g || 76850).toLocaleString('en-IN')}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  22K: ₹{(rates.gold22K_10g || 70395).toLocaleString('en-IN')}
                </div>
              </div>

              <div
                onClick={() => setActiveTab('watermark')}
                className="bg-white p-4 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer"
              >
                <div className="text-xs text-slate-500">Brand Logo</div>
                <div className="mt-1 text-base font-semibold text-slate-900">
                  {watermarkSettings.logoUrl ? 'Uploaded' : 'Not Set'}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">Watermark Settings</div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-left flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-xs text-slate-900">+ Add Product</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Upload &amp; watermark photos</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryModalOpen(true);
                }}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-left flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-xs text-slate-900">+ Add Category</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Create &amp; organize</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => {
                  setEditingHeroSlide(null);
                  setIsHeroModalOpen(true);
                }}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-left flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-xs text-slate-900">+ Add Banner</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Homepage slider</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => setIsRatesModalOpen(true)}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-left flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-xs text-slate-900">Update Rates</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Gold &amp; Silver prices</div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => setActiveTab('watermark')}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-left flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-xs text-slate-900">Logo Upload</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {watermarkSettings.logoUrl ? 'Logo saved' : 'Upload PNG logo'}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Products ({filteredProducts.length}/{products.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Drag and drop rows or use arrows to change display order.
                </p>
              </div>

              <button
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Product
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search by name, SKU, or category..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div className="flex gap-2">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id || c.slug} value={c.slug}>
                      {c.name} ({c.marathiName})
                    </option>
                  ))}
                </select>

                <select
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value as any)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                >
                  <option value="all">All Stock</option>
                  <option value="in_stock">In Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>
            </div>

            {/* Products Table */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                    <tr>
                      <th className="px-3 py-3 text-center w-20">Order</th>
                      <th className="px-4 py-3">Photo</th>
                      <th className="px-4 py-3">Product Name</th>
                      <th className="px-4 py-3">SKU / Category</th>
                      <th className="px-4 py-3">Metal / Purity / Weight</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((p, idx) => {
                      const isDragging = draggedProductId === p.id;
                      const isDragOver = dragOverProductId === p.id && draggedProductId !== p.id;
                      return (
                        <tr
                          key={p.id}
                          draggable={!isReordering}
                          onDragStart={(e) => {
                            setDraggedProductId(p.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', p.id);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverProductId !== p.id) setDragOverProductId(p.id);
                          }}
                          onDragLeave={() => {
                            if (dragOverProductId === p.id) setDragOverProductId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropProduct(p.id);
                          }}
                          onDragEnd={() => {
                            setDraggedProductId(null);
                            setDragOverProductId(null);
                          }}
                          className={`transition-colors ${
                            isDragging
                              ? 'opacity-40 bg-slate-100'
                              : isDragOver
                              ? 'bg-slate-100 outline outline-2 outline-slate-900'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-2.5 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                title="Drag to reorder"
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing"
                              >
                                <GripVertical className="w-4 h-4" />
                              </span>
                              <div className="inline-flex flex-col items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleMoveProduct(idx, 'up')}
                                  disabled={idx === 0 || isReordering}
                                  title="Move Up"
                                  className="p-0.5 rounded border border-slate-200 bg-white hover:bg-slate-900 hover:text-white text-slate-700 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <span className="text-[10px] font-mono text-slate-500">#{idx + 1}</span>
                                <button
                                  type="button"
                                  onClick={() => handleMoveProduct(idx, 'down')}
                                  disabled={idx === filteredProducts.length - 1 || isReordering}
                                  title="Move Down"
                                  className="p-0.5 rounded border border-slate-200 bg-white hover:bg-slate-900 hover:text-white text-slate-700 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-2.5">
                            <div className="relative w-12 h-12 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 flex-shrink-0">
                              <img
                                src={
                                  p.images?.[0] ||
                                  'https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?q=80&w=200'
                                }
                                alt={p.name}
                                className="w-full h-full object-cover"
                              />
                              {(p.images?.length || 0) > 1 && (
                                <span className="absolute bottom-0 right-0 bg-slate-900 text-white text-[9px] px-1">
                                  +{p.images.length - 1}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-sm text-slate-900">{p.name}</div>
                            <div className="text-[11px] text-slate-500">{p.marathiName}</div>
                          </td>

                          <td className="px-4 py-2.5">
                            <span className="font-mono text-[11px] text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                              {p.sku}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-1">{p.category}</div>
                          </td>

                          <td className="px-4 py-2.5">
                            <div className="font-medium text-slate-800">{p.metal}</div>
                            <div className="text-[11px] text-slate-500">
                              {p.purity} • {p.weight}
                            </div>
                          </td>

                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => handleToggleStock(p)}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                                (p.inStock ?? true)
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-red-50 text-red-700 border border-red-200'
                              }`}
                            >
                              {(p.inStock ?? true) ? 'In Stock' : 'Out of Stock'}
                            </button>
                          </td>

                          <td className="px-4 py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingProduct(p);
                                  setIsProductModalOpen(true);
                                }}
                                title="Edit"
                                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteProduct(p.id, p.name || p.marathiName)}
                                title="Delete"
                                className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredProducts.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                          No products found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Categories ({categories.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Drag and drop cards or use arrows to reorder categories on the website.
                </p>
              </div>

              <button
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryModalOpen(true);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Category
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {categories.map((cat, idx) => {
                const count = products.filter((p) => doesProductMatchCategory(p, cat.slug, cat)).length;
                const subs = cat.subcategories || [];
                const isCatDragging = draggedCategoryId === cat.id;
                const isCatDragOver = dragOverCategoryId === cat.id && draggedCategoryId !== cat.id;

                return (
                  <div
                    key={cat.id}
                    data-cat-card="true"
                    draggable={!isReordering}
                    onDragStart={(e) => {
                      if ((document.activeElement as HTMLElement)?.tagName === 'INPUT') {
                        e.preventDefault();
                        return;
                      }
                      setDraggedCategoryId(cat.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', cat.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverCategoryId !== cat.id) setDragOverCategoryId(cat.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverCategoryId === cat.id) setDragOverCategoryId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropCategory(cat.id);
                    }}
                    onDragEnd={() => {
                      setDraggedCategoryId(null);
                      setDragOverCategoryId(null);
                    }}
                    className={`bg-white rounded-xl border transition-all flex flex-col p-4 justify-between ${
                      isCatDragging
                        ? 'opacity-40 scale-95 border-slate-400'
                        : isCatDragOver
                        ? 'border-slate-900 ring-2 ring-slate-900 bg-slate-50'
                        : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                        <div
                          className="flex items-center gap-1 cursor-grab active:cursor-grabbing text-slate-500"
                          title="Drag to reorder"
                        >
                          <GripVertical className="w-4 h-4" />
                          <span className="text-[11px] font-mono font-semibold text-slate-700">
                            #{idx + 1}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveCategory(idx, 'up')}
                            disabled={idx === 0 || isReordering}
                            className="p-1 rounded border border-slate-200 hover:bg-slate-900 hover:text-white text-slate-700 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveCategory(idx, 'down')}
                            disabled={idx === categories.length - 1 || isReordering}
                            className="p-1 rounded border border-slate-200 hover:bg-slate-900 hover:text-white text-slate-700 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="text-center">
                        <div className="w-16 h-16 mx-auto rounded-full overflow-hidden border border-slate-200 bg-slate-50">
                          <img
                            src={
                              cat.image ||
                              'https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?q=80&w=200'
                            }
                            alt={cat.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <h4 className="font-semibold text-sm text-slate-900 mt-2">{cat.name}</h4>
                        <p className="text-xs text-slate-500">{cat.marathiName}</p>
                        <div className="mt-2 flex items-center justify-center gap-1.5">
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                            {cat.slug}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                            {count} items
                          </span>
                        </div>
                      </div>

                      {/* Subcategories */}
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5">
                          <span className="font-medium">Subcategories</span>
                          <span>{subs.length}</span>
                        </div>
                        <div className="flex flex-wrap gap-1 min-h-[26px]">
                          {subs.slice(0, 6).map((sub) => (
                            <div
                              key={sub.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px]"
                            >
                              {sub.image ? (
                                <img
                                  src={sub.image}
                                  alt={sub.name}
                                  className="w-3.5 h-3.5 rounded-full object-cover"
                                />
                              ) : (
                                <label className="cursor-pointer text-slate-500 hover:text-slate-900">
                                  <Camera className="w-3 h-3" />
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      if (e.target.files?.[0]) {
                                        handleUploadSubcategoryPhoto(cat, sub.id, e.target.files[0]);
                                      }
                                    }}
                                  />
                                </label>
                              )}
                              <span>{sub.name || sub.marathiName}</span>
                            </div>
                          ))}
                          {subs.length > 6 && (
                            <span className="text-[10px] text-slate-500">+{subs.length - 6} more</span>
                          )}
                          {subs.length === 0 && (
                            <span className="text-[11px] text-slate-400">None</span>
                          )}
                        </div>
                      </div>

                      {/* Quick add subcategory */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const input = form.elements.namedItem('subName') as HTMLInputElement;
                          if (input && input.value) {
                            handleQuickAddSubcategory(cat.id, input.value);
                            input.value = '';
                          }
                        }}
                        className="mt-2 pt-2 border-t border-slate-100 flex gap-1"
                      >
                        <input
                          name="subName"
                          type="text"
                          placeholder="+ Add subcategory..."
                          onMouseDown={(e) => {
                            e.currentTarget
                              .closest('[data-cat-card]')
                              ?.setAttribute('draggable', 'false');
                          }}
                          onBlur={(e) => {
                            e.currentTarget
                              .closest('[data-cat-card]')
                              ?.setAttribute('draggable', 'true');
                          }}
                          className="flex-1 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-500"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 bg-slate-900 text-white text-[10px] font-medium rounded cursor-pointer"
                        >
                          Add
                        </button>
                      </form>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingCategory(cat);
                          setIsCategoryModalOpen(true);
                        }}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(cat.id, cat.name)}
                        className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: BANNERS */}
        {activeTab === 'hero' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Hero Banners ({heroSlides.length})
                </h2>
                <p className="text-xs text-slate-500">Manage homepage carousel slides.</p>
              </div>

              <button
                onClick={() => {
                  setEditingHeroSlide(null);
                  setIsHeroModalOpen(true);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Banner
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {heroSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-video bg-slate-100 overflow-hidden">
                    <img
                      src={slide.image}
                      alt={slide.headlineEn}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 bg-slate-900/80 text-white text-[10px] px-2 py-0.5 rounded">
                      Slide #{slide.order ?? idx + 1}
                    </span>
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-medium ${
                        (slide.active ?? true)
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-600 text-white'
                      }`}
                    >
                      {(slide.active ?? true) ? 'Active' : 'Hidden'}
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">
                        {slide.smallLabelEn}
                      </div>
                      <h3 className="font-semibold text-xs text-slate-900 mt-1 line-clamp-2">
                        {slide.headlineEn || slide.headlineMr}
                      </h3>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-[11px] text-slate-500">{slide.ctaEn}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingHeroSlide(slide);
                            setIsHeroModalOpen(true);
                          }}
                          className="p-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteHeroSlide(slide.id)}
                          className="p-1 rounded border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: REVIEWS */}
        {activeTab === 'testimonials' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Customer Reviews ({testimonials.length})
                </h2>
                <p className="text-xs text-slate-500">Manage customer testimonials on homepage.</p>
              </div>

              <button
                onClick={() => {
                  setEditingTestimonial(null);
                  setIsTestimonialModalOpen(true);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Review
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {testimonials.map((testi) => (
                <div
                  key={testi.id}
                  className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5 text-amber-400">
                        {[...Array(testi.rating || 5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-400">{testi.date}</span>
                    </div>
                    <p className="text-xs text-slate-700 line-clamp-3">
                      "{testi.reviewEn || testi.reviewMr}"
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-xs text-slate-900">
                        {testi.nameEn || testi.nameMr}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {testi.locationEn || testi.locationMr}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setEditingTestimonial(testi);
                          setIsTestimonialModalOpen(true);
                        }}
                        className="p-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          handleDeleteTestimonial(testi.id, testi.nameEn || testi.nameMr)
                        }
                        className="p-1 rounded border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: GOLD RATES */}
        {activeTab === 'rates' && (
          <div className="max-w-xl mx-auto space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Gold &amp; Silver Rates</h2>
              <p className="text-xs text-slate-500">
                Rates update immediately on the website live ticker bar.
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-500">24K Gold (10g)</span>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5">
                    ₹{(rates.gold24K_10g || 76850).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-500">22K Gold (10g)</span>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5">
                    ₹{(rates.gold22K_10g || 70395).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-500">18K Gold (10g)</span>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5">
                    ₹{(rates.gold18K_10g || 57638).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-500">Silver (1kg)</span>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5">
                    ₹{(rates.silver1kg || 94800).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setIsRatesModalOpen(true)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <TrendingUp className="w-4 h-4" />
                Update Rates
              </button>
            </div>
          </div>
        )}

        {/* TAB 7: LOGO & WATERMARK SETTINGS (ONLY LOGO UPLOAD) */}
        {activeTab === 'watermark' && (
          <AdminWatermarkSettings
            settings={watermarkSettings}
            onSettingsUpdated={(updated) => setWatermarkSettings(updated)}
            showToast={showToast}
          />
        )}

        {/* TAB 8: SYSTEM SETTINGS */}
        {activeTab === 'settings' && (
          <AdminSettings
            onReseedAll={handleReseedAll}
            isSeeding={isSeeding}
            showToast={showToast}
          />
        )}
      </main>

      {/* Modals */}
      <AdminProductModal
        isOpen={isProductModalOpen}
        product={editingProduct}
        categories={categories}
        watermarkSettings={watermarkSettings}
        onWatermarkSettingsUpdated={(updated) => setWatermarkSettings(updated)}
        onOpenLogoUpload={() => setActiveTab('watermark')}
        onClose={() => setIsProductModalOpen(false)}
        onSave={handleSaveProduct}
        onOpenAddCategory={() => {
          setIsProductModalOpen(false);
          setEditingCategory(null);
          setIsCategoryModalOpen(true);
        }}
      />

      <AdminCategoryModal
        isOpen={isCategoryModalOpen}
        category={editingCategory}
        onClose={() => setIsCategoryModalOpen(false)}
        onSave={handleSaveCategory}
      />

      <AdminHeroModal
        isOpen={isHeroModalOpen}
        slide={editingHeroSlide}
        onClose={() => setIsHeroModalOpen(false)}
        onSave={handleSaveHeroSlide}
      />

      <AdminTestimonialModal
        isOpen={isTestimonialModalOpen}
        testimonial={editingTestimonial}
        onClose={() => setIsTestimonialModalOpen(false)}
        onSave={handleSaveTestimonial}
      />

      <AdminRatesModal
        isOpen={isRatesModalOpen}
        rates={rates}
        onClose={() => setIsRatesModalOpen(false)}
        onSave={handleSaveRates}
      />

      {/* Change PIN Security Modal */}
      {isPinModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 w-full max-w-sm rounded-xl shadow-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                Change PIN
              </h3>
              <button
                onClick={() => setIsPinModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleChangePin} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New PIN
                </label>
                <input
                  type="password"
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Enter new PIN"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              {pinChangeMsg && (
                <p className="text-xs text-emerald-700 font-medium">{pinChangeMsg}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 rounded-lg border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                >
                  Save PIN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
