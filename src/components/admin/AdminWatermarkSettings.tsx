import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Image as ImageIcon,
  Loader2,
  Stamp,
} from 'lucide-react';
import { WatermarkSettings } from '../../types';
import {
  DEFAULT_WATERMARK_SETTINGS,
  saveWatermarkSettings,
} from '../../services/firestoreDataService';
import { uploadMasterLogoToStorage } from '../../services/storageService';

interface AdminWatermarkSettingsProps {
  settings: WatermarkSettings;
  onSettingsUpdated?: (updated: WatermarkSettings) => void;
  showToast: (msg: string) => void;
}

export const AdminWatermarkSettings: React.FC<AdminWatermarkSettingsProps> = ({
  settings,
  onSettingsUpdated,
  showToast,
}) => {
  const [draft, setDraft] = useState<WatermarkSettings>(settings || DEFAULT_WATERMARK_SETTINGS);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleUploadMasterLogo = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid PNG, WebP, or SVG logo file.');
      return;
    }

    try {
      setUploadingLogo(true);
      setErrorMsg('');
      setSuccessMsg('');
      const res = await uploadMasterLogoToStorage(file);

      const updatedDraft: WatermarkSettings = {
        ...draft,
        logoUrl: res.url,
        logoDataUrl: res.compactDataUrl || '',
        logoName: res.name,
        logoWidth: res.width,
        logoHeight: res.height,
        enabled: true,
      };
      setDraft(updatedDraft);
      const saved = await saveWatermarkSettings(updatedDraft);
      if (onSettingsUpdated) onSettingsUpdated(saved);
      setSuccessMsg('Official brand logo saved permanently.');
      showToast('Brand logo saved and set as default watermark.');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.message || 'Failed to upload brand logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleUseBuiltInEmblem = async () => {
    try {
      setUploadingLogo(true);
      setErrorMsg('');
      const response = await fetch('/polished_gold_knot_emblem_cropped.png');
      const blob = await response.blob();
      const file = new File([blob], 'wlj_official_emblem.png', { type: 'image/png' });
      await handleUploadMasterLogo(file);
    } catch (err: any) {
      setErrorMsg('Could not load built-in emblem: ' + (err?.message || 'Error'));
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!window.confirm('Remove the saved brand watermark logo?')) return;
    try {
      const updated: WatermarkSettings = {
        ...draft,
        logoUrl: '',
        logoDataUrl: '',
        logoName: '',
        enabled: false,
      };
      setDraft(updated);
      const saved = await saveWatermarkSettings(updated);
      if (onSettingsUpdated) onSettingsUpdated(saved);
      setSuccessMsg('');
      showToast('Watermark logo removed.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to remove logo.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <Stamp className="w-5 h-5 text-slate-700" />
          Logo &amp; Watermark Settings
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Upload your official transparent PNG brand logo once. Size, position, opacity, old watermark removal, and preview are configured directly when uploading product photos.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <span className="text-sm font-semibold text-slate-900">Official Brand Logo</span>
          {draft.logoUrl && (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
              Saved Permanently
            </span>
          )}
        </div>

        <input
          ref={logoInputRef}
          type="file"
          accept="image/png,image/webp,image/svg+xml,image/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleUploadMasterLogo(e.target.files[0]);
            }
            e.target.value = '';
          }}
        />

        <div className="flex flex-col sm:flex-row items-center gap-5">
          {/* Transparent checkerboard logo preview */}
          <div
            className="w-36 h-36 rounded-xl border border-slate-200 flex items-center justify-center p-3 flex-shrink-0 overflow-hidden"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
              backgroundColor: '#ffffff',
            }}
          >
            {uploadingLogo ? (
              <div className="flex flex-col items-center gap-1.5 text-slate-600">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="text-[11px]">Uploading...</span>
              </div>
            ) : draft.logoUrl ? (
              <img
                src={draft.logoUrl}
                alt="Official Brand Logo"
                className="max-w-full max-h-full object-contain"
              />
            ) : (
              <div className="text-center text-slate-400 space-y-1">
                <ImageIcon className="w-7 h-7 mx-auto" />
                <span className="text-[11px] block">No logo uploaded</span>
              </div>
            )}
          </div>

          <div className="flex-1 space-y-3 text-center sm:text-left">
            <div>
              <p className="text-sm font-medium text-slate-900">
                {draft.logoName || (draft.logoUrl ? 'Official Brand Logo' : 'Upload PNG Logo')}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                PNG with transparent background is preferred. Once uploaded, it stays saved across logout, refresh, and future sessions.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <UploadCloud className="w-4 h-4" />
                {draft.logoUrl ? 'Replace Logo' : 'Upload PNG Logo'}
              </button>

              <button
                type="button"
                disabled={uploadingLogo}
                onClick={handleUseBuiltInEmblem}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg cursor-pointer disabled:opacity-50"
              >
                Use Default Brand Emblem
              </button>

              {draft.logoUrl && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
