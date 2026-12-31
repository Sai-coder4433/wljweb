import React, { useState } from 'react';
import { X, Save, Star, AlertCircle } from 'lucide-react';
import { Testimonial } from '../../types';

interface AdminTestimonialModalProps {
  testimonial?: Testimonial | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (testimonial: Testimonial) => Promise<void>;
}

export const AdminTestimonialModal: React.FC<AdminTestimonialModalProps> = ({
  testimonial,
  isOpen,
  onClose,
  onSave,
}) => {
  const isEditing = !!testimonial;

  const [formData, setFormData] = useState<Partial<Testimonial>>(() => {
    if (testimonial) return { ...testimonial };
    return {
      id: `testi-${Date.now()}`,
      nameMr: '',
      nameEn: '',
      locationMr: 'चाकण, पुणे',
      locationEn: 'Chakan, Pune',
      occasionMr: 'कौटुंबिक सुवर्ण खरेदी',
      occasionEn: 'Family Gold Purchase',
      reviewMr: '',
      reviewEn: '',
      rating: 5,
      date: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      active: true,
    };
  });

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!formData.nameEn?.trim() && !formData.nameMr?.trim()) || (!formData.reviewEn?.trim() && !formData.reviewMr?.trim())) {
      setErrorMsg('Please enter customer name and review text.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg('');
      const nameEn = formData.nameEn?.trim() || formData.nameMr?.trim() || '';
      const nameMr = formData.nameMr?.trim() || formData.nameEn?.trim() || '';
      const reviewEn = formData.reviewEn?.trim() || formData.reviewMr?.trim() || '';
      const reviewMr = formData.reviewMr?.trim() || formData.reviewEn?.trim() || '';
      await onSave({
        ...formData,
        nameEn,
        nameMr,
        reviewEn,
        reviewMr,
        locationEn: formData.locationEn?.trim() || formData.locationMr,
        locationMr: formData.locationMr?.trim() || formData.locationEn,
        occasionEn: formData.occasionEn?.trim() || formData.occasionMr,
        occasionMr: formData.occasionMr?.trim() || formData.occasionEn,
      } as Testimonial);
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Error saving testimonial');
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
              {isEditing ? 'Edit Testimonial' : 'Add Testimonial'}
            </h3>
            <p className="text-xs text-slate-300">Customer review shown on the homepage</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto bg-slate-50">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {errorMsg}
            </div>
          )}

          <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer Name (English) *
              </label>
              <input
                type="text"
                value={formData.nameEn || ''}
                onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                placeholder="e.g. Mrs. Kavita Shinde"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer Name (Marathi)
              </label>
              <input
                type="text"
                value={formData.nameMr || ''}
                onChange={(e) => setFormData({ ...formData, nameMr: e.target.value })}
                placeholder="e.g. सौ. कविता शिंदे"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Location (English)
              </label>
              <input
                type="text"
                value={formData.locationEn || ''}
                onChange={(e) => setFormData({ ...formData, locationEn: e.target.value })}
                placeholder="Chakan, Pune"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Location (Marathi)
              </label>
              <input
                type="text"
                value={formData.locationMr || ''}
                onChange={(e) => setFormData({ ...formData, locationMr: e.target.value })}
                placeholder="चाकण, पुणे"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Occasion
              </label>
              <input
                type="text"
                value={formData.occasionEn || ''}
                onChange={(e) =>
                  setFormData({ ...formData, occasionEn: e.target.value, occasionMr: e.target.value })
                }
                placeholder="e.g. Bridal Jewellery"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date
              </label>
              <input
                type="text"
                value={formData.date || ''}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                placeholder="e.g. March 2026"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rating: {formData.rating} / 5
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setFormData({ ...formData, rating: star })}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= (formData.rating || 5)
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Review (English) *
              </label>
              <textarea
                rows={3}
                value={formData.reviewEn || ''}
                onChange={(e) => setFormData({ ...formData, reviewEn: e.target.value })}
                placeholder="Customer review..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Review (Marathi)
              </label>
              <textarea
                rows={2}
                value={formData.reviewMr || ''}
                onChange={(e) => setFormData({ ...formData, reviewMr: e.target.value })}
                placeholder="ग्राहकाचा अभिप्राय..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.active ?? true}
                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                className="rounded"
              />
              <span className="text-xs font-medium text-slate-700">Show on Website</span>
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
              {saving ? 'Saving...' : 'Save Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
