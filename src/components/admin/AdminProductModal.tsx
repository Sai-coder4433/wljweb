import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Save,
  AlertCircle,
  Sliders,
  Stamp,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import {
  Product,
  CategoryItem,
  WatermarkSettings,
  WatermarkPosition,
} from '../../types';
import {
  DEFAULT_WATERMARK_SETTINGS,
  saveWatermarkSettings,
} from '../../services/firestoreDataService';
import { GalleryImagePicker } from './GalleryImagePicker';
import { WatermarkReviewModal } from './WatermarkReviewModal';

interface AdminProductModalProps {
  product?: Product | null;
  categories?: CategoryItem[];
  watermarkSettings?: WatermarkSettings;
  onWatermarkSettingsUpdated?: (updated: WatermarkSettings) => void;
  onOpenLogoUpload?: () => void;
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: Product) => Promise<void>;
  onOpenAddCategory?: () => void;
}

const DEFAULT_CATEGORY_OPTIONS = [
  { slug: 'gold', name: 'Gold Jewellery', mr: 'सोन्याचे दागिने' },
  { slug: 'diamond', name: 'Diamond Jewellery', mr: 'हिऱ्यांचे दागिने' },
  { slug: 'silver', name: 'Silver Jewellery', mr: 'चांदीचे दागिने' },
  { slug: 'necklaces', name: 'Haar & Necklaces', mr: 'हार व नेकलेस' },
  { slug: 'earrings', name: 'Karnaphule & Jhumke', mr: 'कर्णफुले व झुमके' },
  { slug: 'bangles', name: 'Bangdya & Patlya', mr: 'बांगड्या व पाटल्या' },
  { slug: 'rings', name: 'Angathya & Rings', mr: 'अंगठ्या' },
  { slug: 'nath', name: 'Maharashtrian Nath', mr: 'अस्सल महाराष्ट्रीयन नथ' },
  { slug: 'mangalsutra', name: 'Mangalsutra', mr: 'मंगळसूत्र' },
  { slug: 'bracelets', name: 'Bracelets & Kadas', mr: 'कडा व ब्रॅसलेट' },
  { slug: 'pendants', name: 'Pendants', mr: 'पेंडंट' },
  { slug: 'chains', name: 'Chains', mr: 'सोन्याची चेन' },
];

const POSITION_OPTIONS: Array<{ value: WatermarkPosition; label: string }> = [
  { value: 'bottom-right', label: 'Bottom Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'top-left', label: 'Top Left' },
  { value: 'custom', label: 'Custom' },
];

export const AdminProductModal: React.FC<AdminProductModalProps> = ({
  product,
  categories,
  watermarkSettings,
  onWatermarkSettingsUpdated,
  onOpenLogoUpload,
  isOpen,
  onClose,
  onSave,
  onOpenAddCategory,
}) => {
  const categoryOptions = useMemo(() => {
    if (categories && categories.length > 0) {
      return categories.map((c) => ({
        id: c.id || c.slug,
        slug: c.slug || c.id,
        name: c.name,
        mr: c.marathiName,
      }));
    }
    return DEFAULT_CATEGORY_OPTIONS.map((c) => ({ ...c, id: c.slug }));
  }, [categories]);

  const buildInitialFormData = (): Partial<Product> => {
    if (product) {
      const matchedCat = categoryOptions.find(
        (c) =>
          c.slug.toLowerCase() === (product.category || '').toLowerCase() ||
          c.name.toLowerCase() === (product.category || '').toLowerCase() ||
          c.id.toLowerCase() === (product.category || '').toLowerCase()
      );
      return {
        ...product,
        category: matchedCat ? matchedCat.slug : product.category,
        marathiCategory: matchedCat ? matchedCat.mr : product.marathiCategory,
      };
    }

    const defaultCat =
      categoryOptions.find((c) => c.slug === 'gold') || categoryOptions[0];

    return {
      id: `prod-${Date.now()}`,
      name: '',
      marathiName: '',
      sku: `WLJ-${Math.floor(1000 + Math.random() * 9000)}`,
      category: defaultCat?.slug || 'gold',
      marathiCategory: defaultCat?.mr || 'सोन्याचे दागिने',
      subcategory: '',
      marathiSubcategory: '',
      collection: 'Royal Heritage',
      marathiCollection: 'शाही वारसा संग्रह',
      metal: 'Gold',
      marathiMetal: 'सोने',
      purity: '22K (916 BIS Hallmark)',
      weight: '15.00 gm',
      images: [],
      description: '',
      marathiDescription: '',
      inStock: true,
      stockCount: 5,
      featured: true,
      bestseller: false,
      newArrival: true,
      isBridal: false,
      gender: 'Women',
      marathiGender: 'महिला',
      specifications: [
        { label: 'Purity Certification', marathiLabel: 'शुद्धता प्रमाणपत्र', value: 'BIS 916 Hallmarked' },
        { label: 'Crafting Pedhi', marathiLabel: 'दालन पेढी', value: 'Chakan Showrooms' },
      ],
    };
  };

  const [formData, setFormData] = useState<Partial<Product>>(buildInitialFormData);
  const [localWatermark, setLocalWatermark] = useState<WatermarkSettings>(
    watermarkSettings || DEFAULT_WATERMARK_SETTINGS
  );
  const [showWatermarkControls, setShowWatermarkControls] = useState(true);
  const [isApplyingToExisting, setIsApplyingToExisting] = useState(false);
  const [savingWatermark, setSavingWatermark] = useState(false);
  const [wmSavedMsg, setWmSavedMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setFormData(buildInitialFormData());
      setLocalWatermark(watermarkSettings || DEFAULT_WATERMARK_SETTINGS);
      setErrorMsg('');
      setWmSavedMsg('');
    }
  }, [product, isOpen]);

  useEffect(() => {
    if (watermarkSettings) {
      setLocalWatermark(watermarkSettings);
    }
  }, [watermarkSettings]);

  if (!isOpen) return null;

  const isEditing = !!product;

  const handleCategorySelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = categoryOptions.find((c) => c.slug === e.target.value);
    if (selected) {
      setFormData((prev) => ({
        ...prev,
        category: selected.slug,
        marathiCategory: selected.mr,
      }));
    }
  };

  const handleImagesChange = (newImages: string[]) => {
    setFormData((prev) => ({
      ...prev,
      images: newImages,
    }));
  };

  const handleSaveWatermarkDefaults = async () => {
    try {
      setSavingWatermark(true);
      setWmSavedMsg('');
      const saved = await saveWatermarkSettings(localWatermark);
      if (onWatermarkSettingsUpdated) onWatermarkSettingsUpdated(saved);
      setWmSavedMsg('Watermark defaults saved for all uploads.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save watermark settings');
    } finally {
      setSavingWatermark(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim() || !formData.marathiName?.trim()) {
      setErrorMsg('Please enter both English and Marathi product names.');
      return;
    }
    if (!formData.images || formData.images.length === 0) {
      setErrorMsg('Please upload at least 1 product image.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg('');
      const firstImage = formData.images && formData.images.length > 0 ? formData.images[0] : '';
      await onSave({
        ...formData,
        image: firstImage,
      } as Product);
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Error saving product');
    } finally {
      setSaving(false);
    }
  };

  const getMiniPreviewStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      width: `${Math.max(8, Math.min(45, localWatermark.sizePercent))}%`,
      opacity: Math.max(0, Math.min(1, localWatermark.opacity / 100)),
      position: 'absolute',
      pointerEvents: 'none',
    };
    switch (localWatermark.position) {
      case 'bottom-right':
        return { ...base, right: `${localWatermark.offsetX}%`, bottom: `${localWatermark.offsetY}%` };
      case 'bottom-left':
        return { ...base, left: `${localWatermark.offsetX}%`, bottom: `${localWatermark.offsetY}%` };
      case 'top-right':
        return { ...base, right: `${localWatermark.offsetX}%`, top: `${localWatermark.offsetY}%` };
      case 'top-left':
        return { ...base, left: `${localWatermark.offsetX}%`, top: `${localWatermark.offsetY}%` };
      case 'custom':
        return {
          ...base,
          left: `${localWatermark.customX}%`,
          top: `${localWatermark.customY}%`,
          transform: 'translate(-50%, -50%)',
        };
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white text-slate-900 w-full max-w-4xl rounded-xl shadow-2xl border border-slate-200 overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              {isEditing ? 'Edit Product' : 'Add New Product'}
            </h3>
            <p className="text-xs text-slate-300">
              Changes sync live to your website
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto bg-slate-50">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {errorMsg}
            </div>
          )}

          {/* Section 1: Product Photos & Watermark Customisation */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <GalleryImagePicker
              label="Product Images"
              images={formData.images || []}
              onChange={handleImagesChange}
              multiple={true}
              maxImages={6}
              hint="Upload single or multiple images (PNG, JPG, WebP)"
              recommendedAspect="9:16 portrait or 1:1 square preserved"
              folder="products"
              watermarkSettings={localWatermark}
              enableWatermarkProcessing={true}
              onWatermarkSettingsSaved={(updated) => {
                setLocalWatermark(updated);
                if (onWatermarkSettingsUpdated) onWatermarkSettingsUpdated(updated);
              }}
            />

            {/* Inline Watermark Customisation Panel right inside Add Product */}
            <div className="border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowWatermarkControls(!showWatermarkControls)}
                  className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 cursor-pointer hover:text-slate-900"
                >
                  <Sliders className="w-3.5 h-3.5 text-slate-600" />
                  <span>Watermark Settings (Size, Position, Opacity &amp; Live Preview)</span>
                  {showWatermarkControls ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </button>

                <div className="flex items-center gap-2">
                  {(localWatermark.logoDataUrl || localWatermark.logoUrl) ? (
                    <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-50 border border-slate-200">
                      <img
                        src={localWatermark.logoDataUrl || localWatermark.logoUrl}
                        alt="Logo"
                        className="w-4 h-4 object-contain"
                      />
                      <span className="text-[11px] text-slate-600">
                        {localWatermark.position} • {localWatermark.sizePercent}% • {localWatermark.opacity}%
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      No brand logo uploaded yet
                    </span>
                  )}

                  {onOpenLogoUpload && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLogoUpload();
                      }}
                      className="text-[11px] text-slate-700 hover:text-slate-900 underline cursor-pointer font-medium"
                    >
                      {localWatermark.logoUrl ? 'Change Logo' : 'Upload Logo'}
                    </button>
                  )}
                </div>
              </div>

              {showWatermarkControls && (
                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Controls */}
                  <div className="md:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={localWatermark.enabled}
                          onChange={(e) =>
                            setLocalWatermark({ ...localWatermark, enabled: e.target.checked })
                          }
                          className="rounded"
                        />
                        Auto-apply watermark on upload
                      </label>

                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={localWatermark.autoDetectExisting}
                          onChange={(e) =>
                            setLocalWatermark({
                              ...localWatermark,
                              autoDetectExisting: e.target.checked,
                            })
                          }
                          className="rounded"
                        />
                        Detect old watermarks
                      </label>

                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={localWatermark.preventDuplicateLogo}
                          onChange={(e) =>
                            setLocalWatermark({
                              ...localWatermark,
                              preventDuplicateLogo: e.target.checked,
                            })
                          }
                          className="rounded"
                        />
                        Skip duplicate logo
                      </label>
                    </div>

                    {/* Position Pills */}
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Position
                      </label>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                        {POSITION_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setLocalWatermark({ ...localWatermark, position: opt.value })
                            }
                            className={`py-1.5 px-2 rounded-lg text-[11px] border cursor-pointer ${
                              localWatermark.position === opt.value
                                ? 'bg-slate-900 text-white border-slate-900 font-medium'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Size & Opacity */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                          <span>Logo Size</span>
                          <span className="font-mono font-semibold text-slate-900">
                            {localWatermark.sizePercent}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={45}
                          value={localWatermark.sizePercent}
                          onChange={(e) =>
                            setLocalWatermark({
                              ...localWatermark,
                              sizePercent: Number(e.target.value),
                            })
                          }
                          className="w-full accent-slate-900 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                          <span>Opacity</span>
                          <span className="font-mono font-semibold text-slate-900">
                            {localWatermark.opacity}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={localWatermark.opacity}
                          onChange={(e) =>
                            setLocalWatermark({
                              ...localWatermark,
                              opacity: Number(e.target.value),
                            })
                          }
                          className="w-full accent-slate-900 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Horizontal & Vertical */}
                    {localWatermark.position === 'custom' ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                            <span>Horizontal X</span>
                            <span className="font-mono font-semibold">{localWatermark.customX}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={95}
                            value={localWatermark.customX}
                            onChange={(e) =>
                              setLocalWatermark({
                                ...localWatermark,
                                customX: Number(e.target.value),
                              })
                            }
                            className="w-full accent-slate-900 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                            <span>Vertical Y</span>
                            <span className="font-mono font-semibold">{localWatermark.customY}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={95}
                            value={localWatermark.customY}
                            onChange={(e) =>
                              setLocalWatermark({
                                ...localWatermark,
                                customY: Number(e.target.value),
                              })
                            }
                            className="w-full accent-slate-900 cursor-pointer"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                            <span>Horizontal Margin</span>
                            <span className="font-mono font-semibold">{localWatermark.offsetX}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={25}
                            value={localWatermark.offsetX}
                            onChange={(e) =>
                              setLocalWatermark({
                                ...localWatermark,
                                offsetX: Number(e.target.value),
                              })
                            }
                            className="w-full accent-slate-900 cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                            <span>Vertical Margin</span>
                            <span className="font-mono font-semibold">{localWatermark.offsetY}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={25}
                            value={localWatermark.offsetY}
                            onChange={(e) =>
                              setLocalWatermark({
                                ...localWatermark,
                                offsetY: Number(e.target.value),
                              })
                            }
                            className="w-full accent-slate-900 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleSaveWatermarkDefaults}
                        disabled={savingWatermark}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {savingWatermark ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Save Watermark Defaults
                      </button>

                      {formData.images &&
                        formData.images.length > 0 &&
                        (localWatermark.logoDataUrl || localWatermark.logoUrl) && (
                          <button
                            type="button"
                            onClick={() => setIsApplyingToExisting(true)}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                          >
                            <Stamp className="w-3.5 h-3.5" />
                            Apply Watermark to Current Photo(s)
                          </button>
                        )}

                      {wmSavedMsg && (
                        <span className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {wmSavedMsg}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Live 9:16 Mini Preview */}
                  <div className="md:col-span-4 flex flex-col items-center justify-center">
                    <div className="relative w-32 aspect-[9/16] rounded-lg overflow-hidden border border-slate-300 bg-slate-900">
                      <img
                        src={
                          formData.images?.[0] ||
                          'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?q=80&w=600&auto=format&fit=crop'
                        }
                        alt="Watermark Preview"
                        className="w-full h-full object-cover"
                      />
                      {/* Dashed 4:5 Card Safe Zone Guide */}
                      <div
                        className="absolute inset-x-0 inset-y-[15%] border-y border-dashed border-white/40 pointer-events-none"
                        title="Area visible on 4:5 product cards"
                      />
                      {localWatermark.enabled && (localWatermark.logoDataUrl || localWatermark.logoUrl) && (
                        <img
                          src={localWatermark.logoDataUrl || localWatermark.logoUrl}
                          alt="Watermark"
                          style={getMiniPreviewStyle()}
                          className="object-contain"
                        />
                      )}
                      {!(localWatermark.logoDataUrl || localWatermark.logoUrl) && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center p-2 text-center">
                          <span className="text-[10px] text-white flex items-center gap-1">
                            <Stamp className="w-3 h-3" />
                            Upload logo first
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1 text-center">
                      9:16 Live Preview (dashed = 4:5 card view)
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Basic Details */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 border-b pb-2 border-slate-100">
              1. Basic Details
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Product Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Royal Peshwai Thushi"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Product Name (Marathi) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.marathiName || ''}
                  onChange={(e) => setFormData({ ...formData, marathiName: e.target.value })}
                  placeholder="e.g. राजेशाही पेशवाई ठुशी"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  SKU Code *
                </label>
                <input
                  type="text"
                  required
                  value={formData.sku || ''}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  placeholder="WLJ-1001"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Category *
                  </label>
                  {onOpenAddCategory && (
                    <button
                      type="button"
                      onClick={onOpenAddCategory}
                      className="text-xs text-slate-700 hover:underline font-medium cursor-pointer"
                    >
                      + New Category
                    </button>
                  )}
                </div>
                <select
                  value={formData.category}
                  onChange={handleCategorySelect}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat.id || cat.slug} value={cat.slug}>
                      {cat.name} ({cat.mr})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Subcategory
                </label>
                <input
                  type="text"
                  value={formData.marathiSubcategory || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      marathiSubcategory: e.target.value,
                      subcategory: e.target.value,
                    })
                  }
                  placeholder="e.g. Thushi, Kolhapuri Saaj"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />

                {(() => {
                  const currentCategoryObj = (categories || []).find(
                    (c) => c.slug === formData.category || c.id === formData.category
                  );
                  const currentSubcategories = currentCategoryObj?.subcategories || [];
                  if (currentSubcategories.length === 0) return null;

                  return (
                    <div className="mt-2">
                      <span className="text-[11px] text-slate-500 block mb-1">
                        Quick select subcategory:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {currentSubcategories.map((sub) => {
                          const isSelected =
                            formData.marathiSubcategory === sub.marathiName ||
                            formData.subcategory === sub.slug ||
                            formData.subcategory === sub.name;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() =>
                                setFormData({
                                  ...formData,
                                  marathiSubcategory: sub.marathiName,
                                  subcategory: sub.name || sub.marathiName,
                                })
                              }
                              className={`text-[11px] px-2 py-0.5 rounded border cursor-pointer ${
                                isSelected
                                  ? 'bg-slate-900 text-white border-slate-900 font-medium'
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {sub.name || sub.marathiName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Collection
                </label>
                <input
                  type="text"
                  value={formData.marathiCollection || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      marathiCollection: e.target.value,
                      collection: e.target.value,
                    })
                  }
                  placeholder="e.g. Royal Heritage"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Metal, Purity & Weight */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 border-b pb-2 border-slate-100">
              2. Metal, Purity &amp; Weight
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Metal
                </label>
                <select
                  value={formData.metal}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      metal: e.target.value as any,
                      marathiMetal:
                        e.target.value === 'Gold'
                          ? 'सोने'
                          : e.target.value === 'Diamond'
                          ? 'हिरे व सोने'
                          : 'चांदी',
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                >
                  <option value="Gold">Gold</option>
                  <option value="Diamond">Diamond</option>
                  <option value="Silver">Silver</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Purity
                </label>
                <input
                  type="text"
                  value={formData.purity || ''}
                  onChange={(e) => setFormData({ ...formData, purity: e.target.value })}
                  placeholder="22K (916 BIS Hallmark)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Weight
                </label>
                <input
                  type="text"
                  value={formData.weight || ''}
                  onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                  placeholder="e.g. 24.50 gm"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Badges & Stock Status */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 border-b pb-2 border-slate-100">
              3. Labels &amp; Stock Status
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer hover:bg-white">
                <input
                  type="checkbox"
                  checked={formData.inStock ?? true}
                  onChange={(e) => setFormData({ ...formData, inStock: e.target.checked })}
                  className="rounded"
                />
                <span className="text-xs font-medium text-slate-800">In Stock</span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer hover:bg-white">
                <input
                  type="checkbox"
                  checked={formData.featured ?? false}
                  onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                  className="rounded"
                />
                <span className="text-xs font-medium text-slate-800">Featured</span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer hover:bg-white">
                <input
                  type="checkbox"
                  checked={formData.bestseller ?? false}
                  onChange={(e) => setFormData({ ...formData, bestseller: e.target.checked })}
                  className="rounded"
                />
                <span className="text-xs font-medium text-slate-800">Bestseller</span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer hover:bg-white">
                <input
                  type="checkbox"
                  checked={formData.newArrival ?? false}
                  onChange={(e) => setFormData({ ...formData, newArrival: e.target.checked })}
                  className="rounded"
                />
                <span className="text-xs font-medium text-slate-800">New Arrival</span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer hover:bg-white">
                <input
                  type="checkbox"
                  checked={formData.isBridal ?? false}
                  onChange={(e) => setFormData({ ...formData, isBridal: e.target.checked })}
                  className="rounded"
                />
                <span className="text-xs font-medium text-slate-800">Bridal</span>
              </label>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>Saving...</>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Product
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Review & Apply Watermark to Existing Product Photos */}
      <WatermarkReviewModal
        isOpen={isApplyingToExisting}
        files={[]}
        existingUrls={formData.images || []}
        settings={localWatermark}
        folder="products"
        onSettingsSaved={(updated) => {
          setLocalWatermark(updated);
          if (onWatermarkSettingsUpdated) onWatermarkSettingsUpdated(updated);
        }}
        onCancel={() => setIsApplyingToExisting(false)}
        onComplete={(approvedUrls) => {
          if (approvedUrls.length > 0) {
            setFormData((prev) => ({
              ...prev,
              images: approvedUrls,
              image: approvedUrls[0],
            }));
            setWmSavedMsg('Watermark applied to product photo(s). Click Save Product to publish!');
          }
          setIsApplyingToExisting(false);
        }}
      />
    </div>
  );
};
