import React, { useState, useEffect, useRef } from 'react';
import {
  Stamp,
  UploadCloud,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Eye,
  ShieldCheck,
  Trash2,
  Move,
  Image as ImageIcon,
  History,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { WatermarkSettings, WatermarkPosition, ProcessedWatermarkRecord } from '../../types';
import {
  DEFAULT_WATERMARK_SETTINGS,
  saveWatermarkSettings,
} from '../../services/firestoreDataService';
import { uploadMasterLogoToStorage } from '../../services/storageService';

interface AdminWatermarkSettingsProps {
  settings: WatermarkSettings;
  processedRecords: ProcessedWatermarkRecord[];
  onSettingsUpdated?: (updated: WatermarkSettings) => void;
  showToast: (msg: string) => void;
}

const SAMPLE_PREVIEW_IMAGES = [
  {
    id: 'sample-royal',
    label: '९:१६ वधू साज नमुना (9:16 Dark Velvet)',
    url: 'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?q=80&w=900&auto=format&fit=crop',
  },
  {
    id: 'sample-gold',
    label: '९:१६ सुवर्ण नमुना (9:16 Warm Studio)',
    url: 'https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?q=80&w=900&auto=format&fit=crop',
  },
];

const POSITION_OPTIONS: Array<{ value: WatermarkPosition; label: string; mr: string }> = [
  { value: 'bottom-right', label: 'Bottom Right', mr: 'तळाशी उजवीकडे' },
  { value: 'bottom-left', label: 'Bottom Left', mr: 'तळाशी डावीकडे' },
  { value: 'top-right', label: 'Top Right', mr: 'वर उजवीकडे' },
  { value: 'top-left', label: 'Top Left', mr: 'वर डावीकडे' },
  { value: 'custom', label: 'Custom Position', mr: 'स्वतःची पोझिशन' },
];

export const AdminWatermarkSettings: React.FC<AdminWatermarkSettingsProps> = ({
  settings,
  processedRecords,
  onSettingsUpdated,
  showToast,
}) => {
  const [draft, setDraft] = useState<WatermarkSettings>(settings || DEFAULT_WATERMARK_SETTINGS);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [sampleIdx, setSampleIdx] = useState(0);
  const [customPreviewImg, setCustomPreviewImg] = useState<string>('');
  const [isDraggingCustomPos, setIsDraggingCustomPos] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const previewTestInputRef = useRef<HTMLInputElement | null>(null);
  const livePreviewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleUploadMasterLogo = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('कृपया वैध PNG किंवा पारदर्शक (Transparent) लोगो फाईल निवडा.');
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
        logoName: res.name,
        logoWidth: res.width,
        logoHeight: res.height,
        enabled: true,
      };
      setDraft(updatedDraft);
      const saved = await saveWatermarkSettings(updatedDraft);
      if (onSettingsUpdated) onSettingsUpdated(saved);
      setSuccessMsg('अधिकृत ब्रँड लोगो कायमस्वरूपी सेव्ह झाला आहे!');
      showToast('ब्रँड लोगो कायमस्वरूपी सेव्ह झाला व डिफॉल्ट वॉटरमार्क म्हणून सेट झाला.');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.message || 'लोगो अपलोड करताना त्रुटी आली.');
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
      setErrorMsg('अंगभूत लोगो लोड करताना त्रुटी: ' + (err?.message || 'Error'));
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!window.confirm('तुम्हाला सध्याचा वॉटरमार्क लोगो काढायचा आहे का?')) return;
    const updated: WatermarkSettings = {
      ...draft,
      logoUrl: '',
      logoName: '',
      enabled: false,
    };
    setDraft(updated);
    const saved = await saveWatermarkSettings(updated);
    if (onSettingsUpdated) onSettingsUpdated(saved);
    showToast('वॉटरमार्क लोगो काढला आहे.');
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      setSuccessMsg('');
      const saved = await saveWatermarkSettings(draft);
      if (onSettingsUpdated) onSettingsUpdated(saved);
      setSuccessMsg('वॉटरमार्क सेटिंग्ज क्लाऊडवर कायमस्वरूपी सेव्ह झाल्या आहेत!');
      showToast('Logo & Watermark Settings सेव्ह झाल्या — सर्व नवीन अपलोड्सवर आपोआप लागू होतील.');
    } catch (err: any) {
      console.error(err);
      setErrorMsg('सेटिंग्ज सेव्ह करताना त्रुटी: ' + (err?.message || 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft((prev) => ({
      ...DEFAULT_WATERMARK_SETTINGS,
      logoUrl: prev.logoUrl,
      logoName: prev.logoName,
      logoWidth: prev.logoWidth,
      logoHeight: prev.logoHeight,
    }));
    showToast('डिफॉल्ट आकार, पोझिशन आणि पारदर्शकता लागू केली (सेव्ह दाबा).');
  };

  // Interactive Custom Position placement inside Live Preview
  const updateCustomPositionFromPointer = (clientX: number, clientY: number) => {
    if (!livePreviewRef.current) return;
    const rect = livePreviewRef.current.getBoundingClientRect();
    const xPct = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(5, Math.min(95, ((clientY - rect.top) / rect.height) * 100));
    setDraft((prev) => ({
      ...prev,
      position: 'custom',
      customX: Math.round(xPct),
      customY: Math.round(yPct),
    }));
  };

  // Compute CSS positioning for the 9:16 live preview overlay matching computeWatermarkPlacement()
  const getLiveOverlayStyle = (): React.CSSProperties => {
    const sizePct = Math.max(5, Math.min(45, draft.sizePercent));
    // Match referenceDim = min(w, h * 0.72) on a 9:16 frame (w/h = 9/16 = 0.5625 -> min(w, 0.72*h) = w)
    const widthStyle = `${sizePct}%`;
    const base: React.CSSProperties = {
      width: widthStyle,
      opacity: Math.max(0, Math.min(1, draft.opacity / 100)),
      position: 'absolute',
      pointerEvents: draft.position === 'custom' ? 'auto' : 'none',
    };

    switch (draft.position) {
      case 'bottom-right':
        return { ...base, right: `${draft.offsetX}%`, bottom: `${draft.offsetY}%` };
      case 'bottom-left':
        return { ...base, left: `${draft.offsetX}%`, bottom: `${draft.offsetY}%` };
      case 'top-right':
        return { ...base, right: `${draft.offsetX}%`, top: `${draft.offsetY}%` };
      case 'top-left':
        return { ...base, left: `${draft.offsetX}%`, top: `${draft.offsetY}%` };
      case 'custom':
        return {
          ...base,
          left: `${draft.customX}%`,
          top: `${draft.customY}%`,
          transform: 'translate(-50%, -50%)',
        };
    }
  };

  const activePreviewSrc = customPreviewImg || SAMPLE_PREVIEW_IMAGES[sampleIdx].url;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D5C9B8]">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#3C0015] flex items-center gap-2">
            <Stamp className="w-5 h-5 text-[#A37B30]" />
            Logo &amp; Watermark Settings (लोगो व वॉटरमार्क व्यवस्थापन)
          </h2>
          <p className="text-xs text-[#7A6B5D] mt-0.5">
            ब्रँड लोगो एकदाच अपलोड करा आणि आकार, स्थान व पारदर्शकता सेट करा — सर्व नवीन दागिन्यांच्या फोटोंवर आपोआप लागू होईल.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-2 rounded-xl border border-[#D5C9B8] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#5A4D41] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            डिफॉल्ट सेटिंग्ज
          </button>

          <button
            type="button"
            onClick={() => handleSaveSettings()}
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-[#3C0015] hover:bg-[#500018] text-[#E0C068] text-xs font-serif font-bold tracking-wider uppercase shadow flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            सेटिंग्ज सेव्ह करा
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main 2-Column Workspace: Left Controls + Right 9:16 Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN (7 cols): Permanent Logo Upload + Customisation + Detection Settings */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. PERMANENT LOGO UPLOAD CARD */}
          <div className="bg-white p-5 rounded-2xl border border-[#D5C9B8] shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5DFD5]">
              <h3 className="text-sm font-serif font-bold text-[#3C0015] flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-[#8B2131]" />
                १. अधिकृत ब्रँड लोगो अपलोड (Permanent Master Logo)
              </h3>
              {draft.logoUrl && (
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  कायमस्वरूपी सेव्ह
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

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Checkerboard Transparent Background Logo Preview */}
              <div
                className="w-36 h-36 rounded-2xl border-2 border-[#D7B95F]/60 flex items-center justify-center p-3 flex-shrink-0 relative overflow-hidden"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #EFECE6 25%, transparent 25%), linear-gradient(-45deg, #EFECE6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #EFECE6 75%), linear-gradient(-45deg, transparent 75%, #EFECE6 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: '#FFFFFF',
                }}
              >
                {uploadingLogo ? (
                  <div className="flex flex-col items-center gap-1.5 text-[#8B2131]">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span className="text-[10px] font-medium">अपलोड होत आहे...</span>
                  </div>
                ) : draft.logoUrl ? (
                  <img
                    src={draft.logoUrl}
                    alt="Official Watermark Logo"
                    className="max-w-full max-h-full object-contain drop-shadow-xs"
                  />
                ) : (
                  <div className="text-center text-[#7A6B5D] space-y-1">
                    <ImageIcon className="w-7 h-7 mx-auto opacity-50" />
                    <span className="text-[10px] block">लोगो अपलोड केलेला नाही</span>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2.5 text-center sm:text-left">
                <div>
                  <p className="text-xs font-bold text-[#29231F]">
                    {draft.logoName || (draft.logoUrl ? 'Wafgaonkar Laxmi Jewellers Master Logo' : 'अधिकृत PNG लोगो निवडा')}
                  </p>
                  <p className="text-[11px] text-[#7A6B5D] mt-0.5 leading-relaxed">
                    पारदर्शक पार्श्वभूमी असलेला PNG लोगो सर्वोत्तम दिसतो. एकदा अपलोड केल्यावर लॉगआउट किंवा रिफ्रेश नंतरही कायम राहतो.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="px-4 py-2 bg-[#3C0015] hover:bg-[#500018] text-[#E0C068] text-xs font-serif font-bold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    {draft.logoUrl ? 'लोगो बदला (Replace Logo)' : 'PNG लोगो अपलोड करा'}
                  </button>

                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={handleUseBuiltInEmblem}
                    className="px-3 py-2 bg-[#FAF0D8] hover:bg-[#F4E3BC] text-[#3C0015] border border-[#D7B95F]/60 text-xs font-serif font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#A37B30]" />
                    अधिकृत सुवर्ण चिन्ह वापरा
                  </button>

                  {draft.logoUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs rounded-xl flex items-center gap-1 cursor-pointer"
                      title="लोगो काढा"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. WATERMARK CUSTOMISATION CONTROLS */}
          <div className="bg-white p-5 rounded-2xl border border-[#D5C9B8] shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5DFD5]">
              <h3 className="text-sm font-serif font-bold text-[#3C0015] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#8B2131]" />
                २. वॉटरमार्क आकार, स्थान व पारदर्शकता (Customisation)
              </h3>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                  className="rounded text-[#3C0015] focus:ring-[#8B2131]"
                />
                <span className="text-xs font-semibold text-[#3C0015]">
                  ऑटो-वॉटरमार्क सुरू
                </span>
              </label>
            </div>

            {/* Position Selector Pills */}
            <div>
              <label className="block text-xs font-medium text-[#5A4D41] mb-2">
                लोगोची जागा निवडा (Logo Position):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {POSITION_OPTIONS.map((opt) => {
                  const active = draft.position === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraft({ ...draft, position: opt.value })}
                      className={`px-2.5 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                        active
                          ? 'bg-[#3C0015] text-[#E0C068] border-[#3C0015] font-bold shadow-xs'
                          : 'bg-[#FAF8F5] text-[#29231F] border-[#D5C9B8] hover:border-[#A37B30]'
                      }`}
                    >
                      <span className="block text-[11px] leading-tight">{opt.label}</span>
                      <span className={`block text-[9.5px] mt-0.5 ${active ? 'text-[#E8DCC4]' : 'text-[#7A6B5D]'}`}>
                        {opt.mr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size & Opacity Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5]">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#5A4D41]">लोगो आकार (Logo Size)</span>
                  <span className="font-mono font-bold text-[#3C0015]">{draft.sizePercent}%</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={45}
                  step={1}
                  value={draft.sizePercent}
                  onChange={(e) => setDraft({ ...draft, sizePercent: Number(e.target.value) })}
                  className="w-full accent-[#3C0015] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#7A6B5D] mt-0.5">
                  <span>लहान (6%)</span>
                  <span>संतुलित (18%)</span>
                  <span>मोठा (45%)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5]">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#5A4D41]">पारदर्शकता (Opacity)</span>
                  <span className="font-mono font-bold text-[#3C0015]">{draft.opacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={draft.opacity}
                  onChange={(e) => setDraft({ ...draft, opacity: Number(e.target.value) })}
                  className="w-full accent-[#3C0015] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#7A6B5D] mt-0.5">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>
            </div>

            {/* Horizontal & Vertical Adjustment */}
            {draft.position === 'custom' ? (
              <div className="p-3.5 rounded-xl bg-[#FAF0D8]/50 border border-[#D7B95F]/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#3C0015] flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5 text-[#A37B30]" />
                    कस्टम पोझिशन (Custom Horizontal &amp; Vertical)
                  </span>
                  <span className="text-[10px] text-[#7A6B5D]">
                    उजवीकडील प्रिव्ह्यूवर थेट क्लिक किंवा ड्रॅग करा
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#5A4D41]">क्षैतिज स्थान (Horizontal X)</span>
                      <span className="font-mono font-bold text-[#3C0015]">{draft.customX}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={draft.customX}
                      onChange={(e) => setDraft({ ...draft, customX: Number(e.target.value) })}
                      className="w-full accent-[#3C0015] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#5A4D41]">उभे स्थान (Vertical Y)</span>
                      <span className="font-mono font-bold text-[#3C0015]">{draft.customY}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={95}
                      value={draft.customY}
                      onChange={(e) => setDraft({ ...draft, customY: Number(e.target.value) })}
                      className="w-full accent-[#3C0015] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5]">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#5A4D41]">क्षैतिज अंतर (Horizontal Offset)</span>
                    <span className="font-mono font-bold text-[#3C0015]">{draft.offsetX}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={1}
                    value={draft.offsetX}
                    onChange={(e) => setDraft({ ...draft, offsetX: Number(e.target.value) })}
                    className="w-full accent-[#3C0015] cursor-pointer"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5]">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#5A4D41]">उभे अंतर (Vertical Offset)</span>
                    <span className="font-mono font-bold text-[#3C0015]">{draft.offsetY}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={1}
                    value={draft.offsetY}
                    onChange={(e) => setDraft({ ...draft, offsetY: Number(e.target.value) })}
                    className="w-full accent-[#3C0015] cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. INTELLIGENT DETECTION & SAFETY SETTINGS */}
          <div className="bg-white p-5 rounded-2xl border border-[#D5C9B8] shadow-xs space-y-3">
            <h3 className="text-sm font-serif font-bold text-[#3C0015] flex items-center gap-2 pb-2 border-b border-[#E5DFD5]">
              <ShieldCheck className="w-4 h-4 text-[#8B2131]" />
              ३. जुना वॉटरमार्क शोध व दागिने सुरक्षा (AI Detection &amp; Protection)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] cursor-pointer hover:bg-white transition-colors">
                <input
                  type="checkbox"
                  checked={draft.autoDetectExisting}
                  onChange={(e) => setDraft({ ...draft, autoDetectExisting: e.target.checked })}
                  className="mt-0.5 rounded text-[#3C0015]"
                />
                <div>
                  <span className="text-xs font-bold text-[#29231F] block">
                    जुना वॉटरमार्क स्कॅन करा
                  </span>
                  <span className="text-[10.5px] text-[#7A6B5D]">
                    नवीन फोटो अपलोड करताना जुना ब्रँड लोगो/मजकूर ओळखून काढण्याचा पर्याय दाखवेल.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] cursor-pointer hover:bg-white transition-colors">
                <input
                  type="checkbox"
                  checked={draft.preventDuplicateLogo}
                  onChange={(e) => setDraft({ ...draft, preventDuplicateLogo: e.target.checked })}
                  className="mt-0.5 rounded text-[#3C0015]"
                />
                <div>
                  <span className="text-xs font-bold text-[#29231F] block">
                    डुप्लिकेट लोगो टाळा
                  </span>
                  <span className="text-[10.5px] text-[#7A6B5D]">
                    फोटोवर आधीच अधिकृत WLJ लोगो असल्यास पुन्हा दुहेरी लोगो लावणार नाही.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] cursor-pointer hover:bg-white transition-colors">
                <input
                  type="checkbox"
                  checked={draft.protectJewellerySubject}
                  onChange={(e) => setDraft({ ...draft, protectJewellerySubject: e.target.checked })}
                  className="mt-0.5 rounded text-[#3C0015]"
                />
                <div>
                  <span className="text-xs font-bold text-[#29231F] block">
                    दागिने व हॉलमार्क संरक्षण
                  </span>
                  <span className="text-[10.5px] text-[#7A6B5D]">
                    दागिन्यांची नक्षी, मणी किंवा BIS हॉलमार्क चुकूनही काढले जाणार नाहीत.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E5DFD5] bg-[#FAF8F5] cursor-pointer hover:bg-white transition-colors">
                <input
                  type="checkbox"
                  checked={draft.preserveAspectRatio}
                  onChange={(e) => setDraft({ ...draft, preserveAspectRatio: e.target.checked })}
                  className="mt-0.5 rounded text-[#3C0015]"
                />
                <div>
                  <span className="text-xs font-bold text-[#29231F] block">
                    ९:१६ गुणोत्तर व मूळ गुणवत्ता जपा
                  </span>
                  <span className="text-[10.5px] text-[#7A6B5D]">
                    अपलोड केलेल्या फोटोचे ९:१६ प्रमाण आणि उच्च रिझोल्यूशन जतन राहील.
                  </span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): LIVE 9:16 INTERACTIVE PREVIEW */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-[#D5C9B8] shadow-xs space-y-4 sticky top-24">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5DFD5]">
              <h3 className="text-sm font-serif font-bold text-[#3C0015] flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#8B2131]" />
                लाईव्ह ९:१६ प्रिव्ह्यू (Live Preview)
              </h3>
              <div className="flex items-center gap-1.5">
                <input
                  ref={previewTestInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setCustomPreviewImg(URL.createObjectURL(f));
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => previewTestInputRef.current?.click()}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#FAF8F5] hover:bg-[#FAF0D8] border border-[#D5C9B8] text-[#3C0015] font-medium cursor-pointer"
                >
                  स्वतःचा फोटो तपासा
                </button>
              </div>
            </div>

            {/* Sample Switcher */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {SAMPLE_PREVIEW_IMAGES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setCustomPreviewImg('');
                    setSampleIdx(idx);
                  }}
                  className={`text-[10.5px] px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                    !customPreviewImg && sampleIdx === idx
                      ? 'bg-[#3C0015] text-[#E0C068] border-[#3C0015] font-bold'
                      : 'bg-[#FAF8F5] text-[#5A4D41] border-[#D5C9B8]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* 9:16 Aspect Ratio Frame */}
            <div className="flex justify-center">
              <div
                ref={livePreviewRef}
                onMouseDown={(e) => {
                  if (draft.position === 'custom') {
                    setIsDraggingCustomPos(true);
                    updateCustomPositionFromPointer(e.clientX, e.clientY);
                  }
                }}
                onMouseMove={(e) => {
                  if (isDraggingCustomPos && draft.position === 'custom') {
                    updateCustomPositionFromPointer(e.clientX, e.clientY);
                  }
                }}
                onMouseUp={() => setIsDraggingCustomPos(false)}
                onMouseLeave={() => setIsDraggingCustomPos(false)}
                className={`relative w-full max-w-[270px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-[#D7B95F]/60 shadow-lg bg-[#1F000B] select-none ${
                  draft.position === 'custom' ? 'cursor-crosshair' : ''
                }`}
              >
                <img
                  src={activePreviewSrc}
                  alt="9:16 Watermark Preview"
                  className="w-full h-full object-cover pointer-events-none"
                />

                {/* Watermark Overlay */}
                {draft.enabled && draft.logoUrl && (
                  <img
                    src={draft.logoUrl}
                    alt="Watermark Overlay"
                    style={getLiveOverlayStyle()}
                    className="object-contain select-none transition-all duration-150"
                    draggable={false}
                  />
                )}

                {!draft.logoUrl && (
                  <div className="absolute inset-x-4 bottom-4 p-2.5 rounded-xl bg-black/75 text-[#E0C068] text-[11px] text-center backdrop-blur-xs">
                    प्रिव्ह्यू पाहण्यासाठी डावीकडून ब्रँड लोगो अपलोड करा
                  </div>
                )}

                {!draft.enabled && draft.logoUrl && (
                  <div className="absolute top-2.5 inset-x-2.5 py-1 px-2 rounded-lg bg-amber-900/85 text-amber-100 text-[10px] text-center">
                    ऑटो-वॉटरमार्क सध्या बंद (Disabled) आहे
                  </div>
                )}

                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/65 text-white text-[9.5px] font-mono">
                  9:16 Preview
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5] text-[11px] text-[#5A4D41] flex items-center justify-between">
              <span>आकार: <b>{draft.sizePercent}%</b> • पारदर्शकता: <b>{draft.opacity}%</b></span>
              <span className="font-mono text-[#3C0015] font-bold">{draft.position}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. PROCESSED WATERMARK IMAGE REFERENCES LOG */}
      <div className="bg-white p-5 rounded-2xl border border-[#D5C9B8] shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[#E5DFD5]">
          <h3 className="text-sm font-serif font-bold text-[#3C0015] flex items-center gap-2">
            <History className="w-4 h-4 text-[#8B2131]" />
            प्रक्रिया केलेल्या फोटोंची नोंद (Processed Watermark References: {processedRecords.length})
          </h3>
          <span className="text-[11px] text-[#7A6B5D]">
            फायरबेस क्लाऊडवर सुरक्षितपणे जतन
          </span>
        </div>

        {processedRecords.length === 0 ? (
          <p className="text-xs text-[#7A6B5D] py-4 text-center">
            अद्याप कोणताही नवीन वॉटरमार्क केलेला फोटो सेव्ह केलेला नाही. नवीन दागिना जोडताना फोटो आपोआप येथे नोंदवले जातील.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {processedRecords.slice(0, 9).map((rec) => (
              <div
                key={rec.id}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD5]"
              >
                <img
                  src={rec.processedUrl}
                  alt={rec.originalName}
                  className="w-12 h-16 rounded-lg object-cover border border-[#D5C9B8] flex-shrink-0 bg-white"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#3C0015] truncate">{rec.originalName}</p>
                  <p className="text-[10px] text-[#7A6B5D] font-mono">
                    {rec.width}×{rec.height} ({rec.aspectRatioLabel}) • {rec.sizeKb} KB
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {rec.watermarkApplied && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                        WLJ Logo
                      </span>
                    )}
                    {rec.oldWatermarkRemoved && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                        Old Removed ({rec.removedRegionsCount})
                      </span>
                    )}
                    {rec.duplicateSkipped && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                        Duplicate Skipped
                      </span>
                    )}
                  </div>
                </div>
                <a
                  href={rec.processedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg hover:bg-white text-[#3C0015]"
                  title="फोटो उघडा"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
