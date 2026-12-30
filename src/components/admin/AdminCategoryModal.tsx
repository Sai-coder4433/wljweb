import React, { useState, useEffect } from 'react';
import {
  X,
  Save,
  AlertCircle,
  Tag,
  Plus,
  Trash2,
  Camera,
  Loader2,
  Check,
} from 'lucide-react';
import { CategoryItem, SubcategoryItem } from '../../types';
import { GalleryImagePicker } from './GalleryImagePicker';
import { uploadImageToStorage } from '../../services/storageService';

interface AdminCategoryModalProps {
  category?: CategoryItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (category: CategoryItem) => Promise<void>;
}

export const AdminCategoryModal: React.FC<AdminCategoryModalProps> = ({
  category,
  isOpen,
  onClose,
  onSave,
}) => {
  const isEditing = !!category;

  const [formData, setFormData] = useState<Partial<CategoryItem>>(() => {
    if (category) {
      return {
        ...category,
        subcategories: Array.isArray(category.subcategories) ? category.subcategories : [],
      };
    }
    return {
      id: `cat-${Date.now()}`,
      name: '',
      marathiName: '',
      slug: '',
      image: '',
      metalType: 'Gold',
      itemCount: 0,
      featured: true,
      subcategories: [],
    };
  });

  const [newSubcategoryName, setNewSubcategoryName] = useState('');
  const [newSubcategoryImage, setNewSubcategoryImage] = useState('');
  const [isUploadingNewSub, setIsUploadingNewSub] = useState(false);
  const [uploadingSubId, setUploadingSubId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (category) {
      setFormData({
        ...category,
        subcategories: Array.isArray(category.subcategories) ? [...category.subcategories] : [],
      });
    } else {
      setFormData({
        id: `cat-${Date.now()}`,
        name: '',
        marathiName: '',
        slug: '',
        image: '',
        metalType: 'Gold',
        itemCount: 0,
        featured: true,
        subcategories: [],
      });
    }
    setNewSubcategoryName('');
    setNewSubcategoryImage('');
    setErrorMsg('');
  }, [category, isOpen]);

  if (!isOpen) return null;

  const handleUploadNewSubcategoryImage = async (file: File) => {
    try {
      setIsUploadingNewSub(true);
      setErrorMsg('');
      const res = await uploadImageToStorage(file, 'subcategories');
      setNewSubcategoryImage(res.url);
    } catch (err: any) {
      setErrorMsg('Failed to upload subcategory image: ' + (err.message || 'Error'));
    } finally {
      setIsUploadingNewSub(false);
    }
  };

  const handleUploadExistingSubcategoryImage = async (subId: string, file: File) => {
    try {
      setUploadingSubId(subId);
      setErrorMsg('');
      const res = await uploadImageToStorage(file, 'subcategories');
      setFormData((prev) => ({
        ...prev,
        subcategories: (prev.subcategories || []).map((s) =>
          s.id === subId ? { ...s, image: res.url } : s
        ),
      }));
    } catch (err: any) {
      setErrorMsg('Failed to upload subcategory image: ' + (err.message || 'Error'));
    } finally {
      setUploadingSubId(null);
    }
  };

  const handleAddSubcategory = (customName?: string) => {
    const val = (customName || newSubcategoryName).trim();
    if (!val) {
      setErrorMsg('Please enter a subcategory name.');
      return;
    }

    const currentSubs = Array.isArray(formData.subcategories) ? [...formData.subcategories] : [];
    if (
      currentSubs.some(
        (s) =>
          s.marathiName.toLowerCase() === val.toLowerCase() ||
          s.name.toLowerCase() === val.toLowerCase()
      )
    ) {
      setErrorMsg(`'${val}' already exists in this category.`);
      setNewSubcategoryName('');
      return;
    }

    const autoSubSlug =
      val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `sub-${Date.now()}`;

    const newSub: SubcategoryItem = {
      id: `sub-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      name: val,
      marathiName: val,
      slug: autoSubSlug,
      image: newSubcategoryImage || '',
    };

    setFormData((prev) => ({
      ...prev,
      subcategories: [...(prev.subcategories || []), newSub],
    }));
    setNewSubcategoryName('');
    setNewSubcategoryImage('');
    setErrorMsg('');
  };

  const handleRemoveSubcategory = (subId: string) => {
    setFormData((prev) => ({
      ...prev,
      subcategories: (prev.subcategories || []).filter((s) => s.id !== subId),
    }));
  };

  const handleNameChange = (val: string) => {
    setFormData((prev) => {
      const slugVal =
        prev.slug && isEditing
          ? prev.slug
          : val
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/(^-|-$)/g, '');
      return {
        ...prev,
        name: val,
        slug: slugVal,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameVal = formData.name?.trim() || formData.marathiName?.trim();
    const marathiVal = formData.marathiName?.trim() || formData.name?.trim();

    if (!nameVal && !marathiVal) {
      setErrorMsg('Please enter a category name.');
      return;
    }

    const autoSlug = (
      formData.slug?.trim() ||
      nameVal
        ?.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') ||
      `cat-${Date.now()}`
    ).toLowerCase();

    try {
      setSaving(true);
      setErrorMsg('');
      const finalCategory: CategoryItem = {
        id: formData.id || `cat-${Date.now()}`,
        name: nameVal || 'Jewellery Category',
        marathiName: marathiVal || nameVal || 'Jewellery Category',
        slug: autoSlug,
        image:
          formData.image ||
          'https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?q=80&w=800&auto=format&fit=crop',
        metalType: formData.metalType || 'Gold',
        itemCount: Number(formData.itemCount ?? 0),
        featured: formData.featured ?? true,
        subcategories: formData.subcategories || [],
      };
      await onSave(finalCategory);
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Error saving category');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white text-slate-900 w-full max-w-2xl rounded-xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              {isEditing ? 'Edit Category' : 'Add New Category'}
            </h3>
            <p className="text-xs text-slate-300">
              Updates homepage circles and catalogue filters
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto bg-slate-50">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {errorMsg}
            </div>
          )}

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <GalleryImagePicker
              label="Category Image"
              images={formData.image ? [formData.image] : []}
              onChange={(imgs) => setFormData({ ...formData, image: imgs[0] || '' })}
              multiple={false}
              hint="Square photo for category circle"
              recommendedAspect="1:1 square"
              folder="categories"
              showCirclePreview={true}
            />
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Category Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Mangalsutra"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Category Name (Marathi) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.marathiName || ''}
                  onChange={(e) => setFormData({ ...formData, marathiName: e.target.value })}
                  placeholder="e.g. मंगळसूत्र"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Slug *
                </label>
                <input
                  type="text"
                  required
                  value={formData.slug || ''}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="e.g. mangalsutra"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Metal Type
                </label>
                <select
                  value={formData.metalType || 'Gold'}
                  onChange={(e) => setFormData({ ...formData, metalType: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                >
                  <option value="Gold">Gold</option>
                  <option value="Diamond">Diamond</option>
                  <option value="Gold & Diamond">Gold &amp; Diamond</option>
                  <option value="Silver">Silver</option>
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.featured ?? true}
                onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                className="rounded"
              />
              <span className="text-xs font-medium text-slate-700">Show on Homepage</span>
            </label>
          </div>

          {/* Subcategories */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-slate-600" />
                Subcategories ({formData.subcategories?.length || 0})
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newSubcategoryName}
                onChange={(e) => setNewSubcategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubcategory();
                  }
                }}
                placeholder="Type subcategory name (e.g. Thushi)..."
                className="flex-grow px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />

              {newSubcategoryImage ? (
                <div className="relative w-8 h-8 rounded-full overflow-hidden border border-slate-300 flex-shrink-0 group">
                  <img src={newSubcategoryImage} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setNewSubcategoryImage('')}
                    className="absolute inset-0 bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <label className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs flex items-center gap-1 cursor-pointer flex-shrink-0">
                  {isUploadingNewSub ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span className="text-[11px]">Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={isUploadingNewSub}
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleUploadNewSubcategoryImage(e.target.files[0]);
                    }}
                  />
                </label>
              )}

              <button
                type="button"
                onClick={() => handleAddSubcategory()}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer flex-shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {newSubcategoryImage && (
              <div className="flex items-center gap-1 text-[11px] text-emerald-700">
                <Check className="w-3.5 h-3.5" />
                Photo ready. Click Add to save subcategory.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pt-1">
              {(formData.subcategories || []).map((sub) => {
                const isUploadingThis = uploadingSubId === sub.id;
                return (
                  <div
                    key={sub.id}
                    className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <label className="w-8 h-8 rounded-full overflow-hidden border border-slate-300 bg-white flex items-center justify-center cursor-pointer flex-shrink-0">
                        {isUploadingThis ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                        ) : sub.image ? (
                          <img src={sub.image} alt={sub.name} className="w-full h-full object-cover" />
                        ) : (
                          <Camera className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={isUploadingThis}
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleUploadExistingSubcategoryImage(sub.id, e.target.files[0]);
                            }
                          }}
                        />
                      </label>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-800 truncate">
                          {sub.name || sub.marathiName}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">{sub.slug}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveSubcategory(sub.id)}
                      className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}

              {(!formData.subcategories || formData.subcategories.length === 0) && (
                <div className="col-span-full text-xs text-slate-400 py-3 text-center border border-dashed border-slate-200 rounded-lg">
                  No subcategories added yet.
                </div>
              )}
            </div>
          </div>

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
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
