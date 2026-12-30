import React, { useState } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { HeroSlide } from '../../types';
import { GalleryImagePicker } from './GalleryImagePicker';

interface AdminHeroModalProps {
  slide?: HeroSlide | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (slide: HeroSlide) => Promise<void>;
}

export const AdminHeroModal: React.FC<AdminHeroModalProps> = ({
  slide,
  isOpen,
  onClose,
  onSave,
}) => {
  if (!isOpen) return null;

  const isEditing = !!slide;

  const [formData, setFormData] = useState<Partial<HeroSlide>>(() => {
    if (slide) return { ...slide };
    return {
      id: `hero-${Date.now()}`,
      image: '',
      mobileImage: '',
      smallLabelMr: 'इ. स. १९५१ पासून विश्वासाची परंपरा',
      smallLabelEn: 'TRADITION OF TRUST • SINCE 1951',
      headlineMr: 'परंपरेचा राजेशाही साज,\nआजच्या चिरंतन सौंदर्यासाठी.',
      headlineEn: 'Heirloom Royal Artistry,\nFor Timeless Modern Grace.',
      subtextMr: 'शुद्ध २२ कॅरेट सोने, १००% सरकारी हॉलमार्क आणि सात दशकांची विश्वासार्ह कारागिरी.',
      subtextEn: 'Certified 22K pure gold, authentic BIS hallmark, and seven decades of family trust.',
      ctaMr: 'कॅटलॉग पहा',
      ctaEn: 'Explore Catalogue',
      targetCategory: 'all',
      order: 1,
      active: true,
    };
  });

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.image) {
      setErrorMsg('Please select a desktop banner image.');
      return;
    }
    if (!formData.headlineEn?.trim() && !formData.headlineMr?.trim()) {
      setErrorMsg('Please enter a banner headline.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg('');
      await onSave({
        ...formData,
        headlineEn: formData.headlineEn?.trim() || formData.headlineMr,
        headlineMr: formData.headlineMr?.trim() || formData.headlineEn,
        mobileImage: formData.mobileImage || formData.image,
      } as HeroSlide);
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Error saving banner');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white text-slate-900 w-full max-w-3xl rounded-xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              {isEditing ? 'Edit Hero Banner' : 'Add Hero Banner'}
            </h3>
            <p className="text-xs text-slate-300">Homepage top carousel banner</p>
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

          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 border-b pb-2 border-slate-100">
              1. Banner Images
            </h4>

            <GalleryImagePicker
              label="Desktop Banner Image"
              images={formData.image ? [formData.image] : []}
              onChange={(imgs) => setFormData({ ...formData, image: imgs[0] || '' })}
              multiple={false}
              hint="Wide landscape photo (16:9 or 21:9)"
              recommendedAspect="1920x900"
              folder="hero"
            />

            <GalleryImagePicker
              label="Mobile Banner Image (Optional)"
              images={formData.mobileImage ? [formData.mobileImage] : []}
              onChange={(imgs) => setFormData({ ...formData, mobileImage: imgs[0] || '' })}
              multiple={false}
              hint="Portrait or square photo for mobile"
              recommendedAspect="800x1000"
              folder="hero"
            />
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 border-b pb-2 border-slate-100">
              2. Headlines &amp; Text
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Small Label (English)
                </label>
                <input
                  type="text"
                  value={formData.smallLabelEn || ''}
                  onChange={(e) => setFormData({ ...formData, smallLabelEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Small Label (Marathi)
                </label>
                <input
                  type="text"
                  value={formData.smallLabelMr || ''}
                  onChange={(e) => setFormData({ ...formData, smallLabelMr: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Headline (English) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={formData.headlineEn || ''}
                  onChange={(e) => setFormData({ ...formData, headlineEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Headline (Marathi)
                </label>
                <textarea
                  rows={2}
                  value={formData.headlineMr || ''}
                  onChange={(e) => setFormData({ ...formData, headlineMr: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Subtext (English)
                </label>
                <textarea
                  rows={2}
                  value={formData.subtextEn || ''}
                  onChange={(e) => setFormData({ ...formData, subtextEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Subtext (Marathi)
                </label>
                <textarea
                  rows={2}
                  value={formData.subtextMr || ''}
                  onChange={(e) => setFormData({ ...formData, subtextMr: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700 border-b pb-2 border-slate-100">
              3. Button &amp; Order
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Button Text (English)
                </label>
                <input
                  type="text"
                  value={formData.ctaEn || ''}
                  onChange={(e) => setFormData({ ...formData, ctaEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Button Text (Marathi)
                </label>
                <input
                  type="text"
                  value={formData.ctaMr || ''}
                  onChange={(e) => setFormData({ ...formData, ctaMr: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Section
                </label>
                <select
                  value={formData.targetCategory || 'all'}
                  onChange={(e) => setFormData({ ...formData, targetCategory: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                >
                  <option value="all">All Catalogue</option>
                  <option value="gold">Gold Collection</option>
                  <option value="diamond">Diamond</option>
                  <option value="silver">Silver</option>
                  <option value="necklaces">Necklaces</option>
                  <option value="visit">Visit Stores</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Order
                </label>
                <input
                  type="number"
                  min={1}
                  value={formData.order ?? 1}
                  onChange={(e) => setFormData({ ...formData, order: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.active ?? true}
                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                className="rounded"
              />
              <span className="text-xs font-medium text-slate-700">Active on Homepage</span>
            </label>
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
              {saving ? 'Saving...' : 'Save Banner'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
