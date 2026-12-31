import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Sliders,
  Layers,
  Loader2,
  CheckCircle2,
  Eraser,
  Trash2,
  ArrowLeftRight,
  Save,
  Stamp,
  Move,
} from 'lucide-react';
import { WatermarkSettings, WatermarkPosition } from '../../types';
import {
  DetectedWatermarkRegion,
  WatermarkAnalysisResult,
  RenderedImageResult,
  analyzeProductImage,
  renderProcessedProductImage,
} from '../../services/watermarkProcessor';
import { uploadImageToStorage, uploadProcessedBlobToStorage } from '../../services/storageService';
import { saveProcessedWatermarkRecord, saveWatermarkSettings } from '../../services/firestoreDataService';

export type ReviewInputSource =
  | { kind: 'file'; file: File }
  | { kind: 'url'; url: string; name: string };

export interface WatermarkReviewItemState {
  id: string;
  source: File | string;
  fileName: string;
  file?: File;
  status: 'queued' | 'ready' | 'regenerating' | 'saving' | 'approved' | 'error';
  originalUrl: string;
  analysis?: WatermarkAnalysisResult;
  rendered?: RenderedImageResult;
  regions: DetectedWatermarkRegion[];
  applyOfficialLogo: boolean;
  localSettings: WatermarkSettings;
  savedUrl?: string;
  errorMsg?: string;
}

interface WatermarkReviewModalProps {
  isOpen: boolean;
  files: File[];
  existingUrls?: string[];
  settings: WatermarkSettings;
  folder?: string;
  onSettingsSaved?: (updated: WatermarkSettings) => void;
  onCancel: () => void;
  onComplete: (approvedUrls: string[]) => void;
}

type CompareMode = 'side-by-side' | 'split' | 'original' | 'processed';

const POSITION_OPTIONS: Array<{ value: WatermarkPosition; label: string }> = [
  { value: 'bottom-right', label: 'Bottom Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'top-left', label: 'Top Left' },
  { value: 'custom', label: 'Custom' },
];

export const WatermarkReviewModal: React.FC<WatermarkReviewModalProps> = ({
  isOpen,
  files,
  existingUrls = [],
  settings,
  folder = 'products',
  onSettingsSaved,
  onCancel,
  onComplete,
}) => {
  const [items, setItems] = useState<WatermarkReviewItemState[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [compareMode, setCompareMode] = useState<CompareMode>('side-by-side');
  const [splitPercent, setSplitPercent] = useState(50);
  const [isDrawingBox, setIsDrawingBox] = useState(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);
  const [isBatchSaving, setIsBatchSaving] = useState(false);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [defaultSavedMsg, setDefaultSavedMsg] = useState('');

  const originalBoxRef = useRef<HTMLDivElement | null>(null);
  const processedBoxRef = useRef<HTMLDivElement | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const filesKey = files.map((f) => `${f.name}:${f.size}:${f.lastModified}`).join('|');
  const existingUrlsKey = existingUrls.map((u) => u.slice(0, 60) + ':' + u.length).join('|');

  useEffect(() => {
    const hasInputs = files.length > 0 || existingUrls.length > 0;
    if (!isOpen || !hasInputs) return;

    const objectUrlsToRevoke: string[] = [];
    const initialItems: WatermarkReviewItemState[] =
      files.length > 0
        ? files.map((file, idx) => {
            const objUrl = URL.createObjectURL(file);
            objectUrlsToRevoke.push(objUrl);
            return {
              id: `wm-item-${Date.now()}-${idx}`,
              source: file,
              fileName: file.name,
              file,
              status: 'queued',
              originalUrl: objUrl,
              regions: [],
              applyOfficialLogo: settings.enabled && !!(settings.logoDataUrl || settings.logoUrl),
              localSettings: { ...settings },
            };
          })
        : existingUrls.map((url, idx) => ({
            id: `wm-item-${Date.now()}-${idx}`,
            source: url,
            fileName: `product_image_${idx + 1}.webp`,
            status: 'queued',
            originalUrl: url,
            regions: [],
            applyOfficialLogo: settings.enabled && !!(settings.logoDataUrl || settings.logoUrl),
            localSettings: { ...settings },
          }));

    setItems(initialItems);
    setActiveIndex(0);
    setDefaultSavedMsg('');

    let cancelled = false;

    (async () => {
      for (let i = 0; i < initialItems.length; i++) {
        if (cancelled || !isMountedRef.current) break;
        const it = initialItems[i];
        try {
          const analysis = await analyzeProductImage(it.source, settings);
          if (cancelled || !isMountedRef.current) break;
          const shouldApplyLogo =
            settings.enabled &&
            !!(settings.logoDataUrl || settings.logoUrl) &&
            !(settings.preventDuplicateLogo && analysis.officialLogoMatch.detected);

          const rendered = await renderProcessedProductImage(it.source, {
            settings,
            regionsToRemove: analysis.detectedRegions,
            applyOfficialLogo: shouldApplyLogo,
          });
          if (cancelled || !isMountedRef.current) break;
          setItems((prev) =>
            prev.map((item, idx) =>
              idx === i
                ? {
                    ...item,
                    status: 'ready',
                    analysis,
                    rendered,
                    regions: analysis.detectedRegions,
                    applyOfficialLogo: shouldApplyLogo,
                  }
                : item
            )
          );
        } catch (err: any) {
          if (cancelled || !isMountedRef.current) break;
          const rawMsg = err?.message || 'Processing failed';
          const friendlyMsg =
            typeof it.source === 'string' && !it.source.startsWith('data:')
              ? 'This cloud image cannot be edited directly in browser due to Storage CORS. Please re-upload the photo from your device.'
              : rawMsg;
          setItems((prev) =>
            prev.map((item, idx) =>
              idx === i ? { ...item, status: 'error', errorMsg: friendlyMsg } : item
            )
          );
        }
        await new Promise((r) => setTimeout(r, 0));
      }
    })();

    return () => {
      cancelled = true;
      objectUrlsToRevoke.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [isOpen, filesKey, existingUrlsKey]);

  if (!isOpen || items.length === 0) return null;

  const activeItem = items[activeIndex] || items[0];

  const updateItem = (idx: number, patch: Partial<WatermarkReviewItemState>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleToggleRegion = (regionId: string) => {
    const updatedRegions = activeItem.regions.map((r) =>
      r.id === regionId ? { ...r, selectedForRemoval: !r.selectedForRemoval } : r
    );
    updateItem(activeIndex, { regions: updatedRegions });
  };

  const handleRemoveManualRegion = (regionId: string) => {
    const updatedRegions = activeItem.regions.filter((r) => r.id !== regionId);
    updateItem(activeIndex, { regions: updatedRegions });
  };

  const handleRegenerate = async (idx = activeIndex, overrideItem?: WatermarkReviewItemState) => {
    const target = overrideItem || items[idx];
    if (!target) return;

    try {
      updateItem(idx, { status: 'regenerating', errorMsg: undefined });
      const rendered = await renderProcessedProductImage(target.source, {
        settings: target.localSettings,
        regionsToRemove: target.regions,
        applyOfficialLogo: target.applyOfficialLogo,
      });
      updateItem(idx, {
        status: 'ready',
        rendered,
      });
    } catch (err: any) {
      updateItem(idx, {
        status: 'ready',
        errorMsg: err?.message || 'Regeneration failed',
      });
    }
  };

  const handleSaveAsDefaultSettings = async () => {
    try {
      setSavingDefaults(true);
      setDefaultSavedMsg('');
      const saved = await saveWatermarkSettings({
        ...settings,
        ...activeItem.localSettings,
        logoUrl: settings.logoUrl,
        logoDataUrl: settings.logoDataUrl,
        logoName: settings.logoName,
        logoWidth: settings.logoWidth,
        logoHeight: settings.logoHeight,
      });
      if (onSettingsSaved) onSettingsSaved(saved);
      setDefaultSavedMsg('Saved as default for future uploads.');
    } catch (err: any) {
      updateItem(activeIndex, { errorMsg: err?.message || 'Failed to save default settings' });
    } finally {
      setSavingDefaults(false);
    }
  };

  // Manual rectangle drawing on Original Preview to mark old watermark
  const getRelativePointer = (el: HTMLDivElement | null, clientX: number, clientY: number) => {
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleFinishDrawManualBox = () => {
    if (!isDrawingBox || !drawStart || !drawCurrent) {
      setIsDrawingBox(false);
      setDrawStart(null);
      setDrawCurrent(null);
      return;
    }

    const x = Math.min(drawStart.x, drawCurrent.x);
    const y = Math.min(drawStart.y, drawCurrent.y);
    const w = Math.abs(drawCurrent.x - drawStart.x);
    const h = Math.abs(drawCurrent.y - drawStart.y);

    setIsDrawingBox(false);
    setDrawStart(null);
    setDrawCurrent(null);

    if (w < 0.03 || h < 0.02) return;

    const newRegion: DetectedWatermarkRegion = {
      id: `manual-${Date.now()}`,
      bbox: { x, y, w, h },
      confidence: 1,
      zoneLabel: 'Manual Selection',
      reason: 'Manually selected old watermark area',
      isUncertain: false,
      selectedForRemoval: true,
      isManual: true,
    };

    const nextRegions = [...activeItem.regions, newRegion];
    const updatedItem = { ...activeItem, regions: nextRegions };
    updateItem(activeIndex, { regions: nextRegions });
    handleRegenerate(activeIndex, updatedItem);
  };

  const handleClickCustomPosition = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeItem.localSettings.position !== 'custom') return;
    const pt = getRelativePointer(processedBoxRef.current, e.clientX, e.clientY);
    const nextSettings: WatermarkSettings = {
      ...activeItem.localSettings,
      customX: Math.round(pt.x * 100),
      customY: Math.round(pt.y * 100),
    };
    const updatedItem = { ...activeItem, localSettings: nextSettings };
    updateItem(activeIndex, { localSettings: nextSettings });
    handleRegenerate(activeIndex, updatedItem);
  };

  const saveSingleApprovedItem = async (idx: number, useOriginalInstead = false): Promise<string | null> => {
    const item = items[idx];
    if (!item) return null;
    if (item.status === 'approved' && item.savedUrl) return item.savedUrl;

    try {
      if (!useOriginalInstead && !item.rendered) {
        updateItem(idx, {
          status: 'error',
          errorMsg: 'Processed preview not ready. Click Regenerate Preview or Use Original.',
        });
        return null;
      }

      updateItem(idx, { status: 'saving', errorMsg: undefined });

      let finalUrl = '';
      if (useOriginalInstead) {
        if (item.file) {
          const res = await uploadImageToStorage(item.file, folder);
          finalUrl = res.url;
        } else {
          finalUrl = item.originalUrl;
        }
      } else if (item.rendered) {
        const uploadRes = await uploadProcessedBlobToStorage(item.rendered.blob, item.fileName, folder, {
          aspectRatio: item.rendered.aspectRatioLabel,
          oldWatermarkRemoved: String(item.rendered.oldWatermarkRemoved),
          watermarkApplied: String(item.rendered.watermarkApplied),
        });
        finalUrl = uploadRes.url;

        saveProcessedWatermarkRecord({
          id: `wm_${Date.now()}_${idx}`,
          originalName: item.fileName,
          processedUrl: uploadRes.url,
          storagePath: uploadRes.storagePath,
          width: item.rendered.width,
          height: item.rendered.height,
          aspectRatioLabel: item.rendered.aspectRatioLabel,
          sizeKb: item.rendered.sizeKb,
          watermarkApplied: item.rendered.watermarkApplied,
          duplicateSkipped: Boolean(item.analysis?.officialLogoMatch.detected),
          oldWatermarkRemoved: item.rendered.oldWatermarkRemoved,
          removedRegionsCount: item.rendered.removedRegionsCount,
          createdAt: new Date().toISOString(),
        }).catch((err) => console.warn('Could not save watermark reference log:', err));
      }

      updateItem(idx, { status: 'approved', savedUrl: finalUrl });
      return finalUrl;
    } catch (err: any) {
      updateItem(idx, {
        status: 'ready',
        errorMsg: err?.message || 'Failed to upload image',
      });
      return null;
    }
  };

  const handleApproveCurrent = async (useOriginalInstead = false) => {
    const url = await saveSingleApprovedItem(activeIndex, useOriginalInstead);
    if (!url) return;

    const updatedSnapshot = items.map((it, i) =>
      i === activeIndex ? { ...it, status: 'approved' as const, savedUrl: url } : it
    );

    const nextPendingIdx = updatedSnapshot.findIndex((it) => it.status !== 'approved');
    if (nextPendingIdx !== -1) {
      setActiveIndex(nextPendingIdx);
    } else {
      const urls = updatedSnapshot.map((it) => it.savedUrl).filter(Boolean) as string[];
      onComplete(urls);
    }
  };

  const handleApproveAllReady = async () => {
    setIsBatchSaving(true);
    const collectedUrls: string[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].status === 'queued') continue;
      const saved = await saveSingleApprovedItem(i, false);
      if (saved) collectedUrls.push(saved);
    }
    setIsBatchSaving(false);

    if (collectedUrls.length === items.length) {
      onComplete(collectedUrls);
    }
  };

  const updateLocalWatermarkSetting = (patch: Partial<WatermarkSettings>) => {
    const nextSettings = { ...activeItem.localSettings, ...patch };
    const updatedItem = { ...activeItem, localSettings: nextSettings };
    updateItem(activeIndex, { localSettings: nextSettings });
    // Trigger live preview regeneration
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      handleRegenerate(activeIndex, updatedItem);
    }, 180);
  };

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const readyCount = items.filter((i) => i.status === 'ready' || i.status === 'approved').length;
  const approvedCount = items.filter((i) => i.status === 'approved').length;

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white text-slate-900 w-full max-w-6xl rounded-xl shadow-2xl border border-slate-200 overflow-hidden my-4 flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="text-base font-semibold flex items-center gap-2">
              <Stamp className="w-4 h-4 text-slate-300" />
              Watermark Preview &amp; Approval
            </h3>
            <p className="text-xs text-slate-300">
              Customize logo watermark, review before/after, remove old watermarks if needed, and approve ({readyCount}/{items.length} ready)
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Batch Queue Strip */}
        {items.length > 1 && (
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto flex-shrink-0">
            <span className="text-xs font-medium text-slate-700 whitespace-nowrap mr-1">
              Batch ({approvedCount}/{items.length} approved):
            </span>
            {items.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors flex-shrink-0 cursor-pointer ${
                  idx === activeIndex
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                <img
                  src={it.rendered?.previewUrl || it.originalUrl}
                  alt={it.fileName}
                  className="w-7 h-9 rounded object-cover border border-slate-200"
                />
                <div className="max-w-[110px]">
                  <div className="text-[11px] font-medium truncate">{it.fileName}</div>
                  <div className="text-[10px] opacity-80 flex items-center gap-1">
                    {it.status === 'queued' && (
                      <>
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        Processing...
                      </>
                    )}
                    {it.status === 'ready' && 'Ready'}
                    {it.status === 'regenerating' && 'Updating...'}
                    {it.status === 'saving' && 'Saving...'}
                    {it.status === 'approved' && (
                      <span className="text-emerald-400 font-semibold flex items-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Approved
                      </span>
                    )}
                    {it.status === 'error' && <span className="text-red-400">Error</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Main Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 bg-slate-50">
          {/* LEFT: Visual Comparison Stage (7 cols) */}
          <div className="lg:col-span-7 space-y-3">
            {/* View Mode Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-200">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'side-by-side', label: 'Before & After' },
                    { id: 'split', label: 'Split Slider' },
                    { id: 'original', label: 'Original' },
                    { id: 'processed', label: 'Processed' },
                  ] as Array<{ id: CompareMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCompareMode(m.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      compareMode === m.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {activeItem.analysis && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  {activeItem.analysis.width}×{activeItem.analysis.height} ({activeItem.analysis.aspectRatioLabel})
                </span>
              )}
            </div>

            {/* Preview Area */}
            {activeItem.status === 'queued' ? (
              <div className="h-[420px] bg-white rounded-xl border border-slate-200 flex flex-col items-center justify-center space-y-2">
                <Loader2 className="w-7 h-7 text-slate-700 animate-spin" />
                <p className="text-sm font-medium text-slate-800">Processing image...</p>
                <p className="text-xs text-slate-500">
                  Analyzing old watermarks and preserving original quality
                </p>
              </div>
            ) : (
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                {compareMode === 'side-by-side' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Original */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                        <span>Original</span>
                        <span className="text-[10px] text-slate-500">
                          Drag box to erase old mark
                        </span>
                      </div>
                      <div
                        ref={originalBoxRef}
                        onMouseDown={(e) => {
                          const pt = getRelativePointer(originalBoxRef.current, e.clientX, e.clientY);
                          setIsDrawingBox(true);
                          setDrawStart(pt);
                          setDrawCurrent(pt);
                        }}
                        onMouseMove={(e) => {
                          if (!isDrawingBox) return;
                          setDrawCurrent(getRelativePointer(originalBoxRef.current, e.clientX, e.clientY));
                        }}
                        onMouseUp={handleFinishDrawManualBox}
                        className="relative w-full aspect-[9/16] max-h-[430px] mx-auto rounded-lg overflow-hidden bg-slate-900 border border-slate-200 cursor-crosshair select-none"
                      >
                        <img
                          src={activeItem.originalUrl}
                          alt="Original"
                          className="w-full h-full object-contain pointer-events-none"
                        />

                        {activeItem.regions.map((reg) => (
                          <div
                            key={reg.id}
                            style={{
                              left: `${reg.bbox.x * 100}%`,
                              top: `${reg.bbox.y * 100}%`,
                              width: `${reg.bbox.w * 100}%`,
                              height: `${reg.bbox.h * 100}%`,
                            }}
                            className={`absolute border-2 pointer-events-none rounded ${
                              reg.selectedForRemoval
                                ? 'border-emerald-400 bg-emerald-500/20'
                                : reg.isUncertain
                                ? 'border-amber-400 bg-amber-500/15 border-dashed'
                                : 'border-red-400 bg-red-500/10'
                            }`}
                          >
                            <span className="absolute -top-4 left-0 text-[9px] px-1 rounded bg-black/80 text-white whitespace-nowrap">
                              {reg.isManual ? 'Manual' : `${Math.round(reg.confidence * 100)}%`}
                            </span>
                          </div>
                        ))}

                        {isDrawingBox && drawStart && drawCurrent && (
                          <div
                            style={{
                              left: `${Math.min(drawStart.x, drawCurrent.x) * 100}%`,
                              top: `${Math.min(drawStart.y, drawCurrent.y) * 100}%`,
                              width: `${Math.abs(drawCurrent.x - drawStart.x) * 100}%`,
                              height: `${Math.abs(drawCurrent.y - drawStart.y) * 100}%`,
                            }}
                            className="absolute border-2 border-amber-400 bg-amber-400/25 pointer-events-none"
                          />
                        )}
                      </div>
                    </div>

                    {/* Processed */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-900">
                        <span>Processed Preview</span>
                        {activeItem.rendered && (
                          <span className="text-[11px] font-mono text-slate-500">
                            {activeItem.rendered.sizeKb} KB
                          </span>
                        )}
                      </div>
                      <div
                        ref={processedBoxRef}
                        onClick={handleClickCustomPosition}
                        title={
                          activeItem.localSettings.position === 'custom'
                            ? 'Click anywhere to move watermark'
                            : undefined
                        }
                        className={`relative w-full aspect-[9/16] max-h-[430px] mx-auto rounded-lg overflow-hidden bg-slate-900 border border-slate-300 ${
                          activeItem.localSettings.position === 'custom' ? 'cursor-crosshair' : ''
                        }`}
                      >
                        {activeItem.status === 'regenerating' ? (
                          <div className="w-full h-full flex flex-col items-center justify-center text-white gap-2">
                            <Loader2 className="w-6 h-6 animate-spin" />
                            <span className="text-xs">Updating preview...</span>
                          </div>
                        ) : (
                          <img
                            src={activeItem.rendered?.previewUrl || activeItem.originalUrl}
                            alt="Processed"
                            className="w-full h-full object-contain"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {compareMode === 'split' && (
                  <div className="space-y-2.5">
                    <div className="relative w-full max-w-[300px] aspect-[9/16] mx-auto rounded-lg overflow-hidden bg-slate-900 border border-slate-300 select-none">
                      <img
                        src={activeItem.rendered?.previewUrl || activeItem.originalUrl}
                        alt="After"
                        className="absolute inset-0 w-full h-full object-contain"
                      />
                      <div
                        style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                        className="absolute inset-0"
                      >
                        <img
                          src={activeItem.originalUrl}
                          alt="Before"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div
                        style={{ left: `${splitPercent}%` }}
                        className="absolute inset-y-0 w-0.5 bg-white shadow pointer-events-none"
                      >
                        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-900 border-2 border-white text-white flex items-center justify-center shadow">
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px]">
                        Before
                      </span>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-900/90 text-white text-[10px]">
                        After
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPercent}
                      onChange={(e) => setSplitPercent(Number(e.target.value))}
                      className="w-full max-w-[300px] mx-auto block accent-slate-900 cursor-pointer"
                    />
                  </div>
                )}

                {(compareMode === 'original' || compareMode === 'processed') && (
                  <div className="relative w-full max-w-[310px] aspect-[9/16] mx-auto rounded-lg overflow-hidden bg-slate-900 border border-slate-200">
                    <img
                      src={
                        compareMode === 'original'
                          ? activeItem.originalUrl
                          : activeItem.rendered?.previewUrl || activeItem.originalUrl
                      }
                      alt={compareMode}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: Watermark Controls, Old Watermark Detection & Approval (5 cols) */}
          <div className="lg:col-span-5 space-y-3.5">
            {activeItem.analysis?.officialLogoMatch.detected && (
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 space-y-1.5">
                <div className="flex items-start gap-2 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <span>
                    Official logo already detected ({activeItem.analysis.officialLogoMatch.zoneLabel} •{' '}
                    {Math.round(activeItem.analysis.officialLogoMatch.confidence * 100)}%)
                  </span>
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!activeItem.applyOfficialLogo}
                    onChange={(e) => {
                      const nextApply = !e.target.checked;
                      const updated = { ...activeItem, applyOfficialLogo: nextApply };
                      updateItem(activeIndex, { applyOfficialLogo: nextApply });
                      handleRegenerate(activeIndex, updated);
                    }}
                    className="rounded"
                  />
                  <span>Prevent duplicate watermark</span>
                </label>
              </div>
            )}

            {activeItem.analysis?.placementOverlapsJewellery && activeItem.applyOfficialLogo && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>{activeItem.analysis.jewelleryCoverageWarning}</span>
              </div>
            )}

            {/* Watermark Customisation Controls */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-slate-600" />
                  Watermark Settings
                </h4>
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeItem.applyOfficialLogo}
                    disabled={!settings.logoUrl}
                    onChange={(e) => {
                      const updated = { ...activeItem, applyOfficialLogo: e.target.checked };
                      updateItem(activeIndex, { applyOfficialLogo: e.target.checked });
                      handleRegenerate(activeIndex, updated);
                    }}
                    className="rounded"
                  />
                  <span>Apply Logo</span>
                </label>
              </div>

              {/* Position */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {POSITION_OPTIONS.map((pos) => (
                  <button
                    key={pos.value}
                    type="button"
                    onClick={() => updateLocalWatermarkSetting({ position: pos.value })}
                    className={`py-1.5 px-1.5 rounded-md text-[11px] border cursor-pointer ${
                      activeItem.localSettings.position === pos.value
                        ? 'bg-slate-900 text-white border-slate-900 font-medium'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>

              {/* Size & Opacity */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                    <span>Size</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {activeItem.localSettings.sizePercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={45}
                    value={activeItem.localSettings.sizePercent}
                    onChange={(e) =>
                      updateLocalWatermarkSetting({ sizePercent: Number(e.target.value) })
                    }
                    className="w-full accent-slate-900 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                    <span>Opacity</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {activeItem.localSettings.opacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeItem.localSettings.opacity}
                    onChange={(e) =>
                      updateLocalWatermarkSetting({ opacity: Number(e.target.value) })
                    }
                    className="w-full accent-slate-900 cursor-pointer"
                  />
                </div>
              </div>

              {/* Horizontal & Vertical Offset / Custom Position */}
              {activeItem.localSettings.position === 'custom' ? (
                <div className="space-y-1.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span className="flex items-center gap-1 font-medium text-slate-800">
                      <Move className="w-3 h-3" />
                      Custom Position
                    </span>
                    <span>Click on Processed Preview</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[10px] text-slate-600">
                        Horizontal X: {activeItem.localSettings.customX}%
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={activeItem.localSettings.customX}
                        onChange={(e) =>
                          updateLocalWatermarkSetting({ customX: Number(e.target.value) })
                        }
                        className="w-full accent-slate-900"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600">
                        Vertical Y: {activeItem.localSettings.customY}%
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={activeItem.localSettings.customY}
                        onChange={(e) =>
                          updateLocalWatermarkSetting({ customY: Number(e.target.value) })
                        }
                        className="w-full accent-slate-900"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                      <span>Horizontal Offset</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {activeItem.localSettings.offsetX}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={activeItem.localSettings.offsetX}
                      onChange={(e) =>
                        updateLocalWatermarkSetting({ offsetX: Number(e.target.value) })
                      }
                      className="w-full accent-slate-900 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                      <span>Vertical Offset</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {activeItem.localSettings.offsetY}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={activeItem.localSettings.offsetY}
                      onChange={(e) =>
                        updateLocalWatermarkSetting({ offsetY: Number(e.target.value) })
                      }
                      className="w-full accent-slate-900 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleRegenerate(activeIndex)}
                  disabled={activeItem.status === 'queued' || activeItem.status === 'regenerating'}
                  className="flex-1 py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${activeItem.status === 'regenerating' ? 'animate-spin' : ''}`} />
                  Regenerate Preview
                </button>
                <button
                  type="button"
                  onClick={handleSaveAsDefaultSettings}
                  disabled={savingDefaults}
                  className="py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingDefaults ? 'Saving...' : 'Save as Default'}
                </button>
              </div>
              {defaultSavedMsg && (
                <p className="text-[11px] text-emerald-700 font-medium">{defaultSavedMsg}</p>
              )}
            </div>

            {/* Existing / Old Watermark Detection */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Eraser className="w-3.5 h-3.5 text-slate-600" />
                  Old Watermark Detection
                </h4>
                <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">
                  {activeItem.regions.length} detected
                </span>
              </div>

              {activeItem.regions.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No external watermark detected. You can drag a box on the Original image to manually erase an old watermark.
                </p>
              ) : (
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {activeItem.regions.map((reg) => (
                    <div
                      key={reg.id}
                      className={`p-2 rounded-lg border text-xs space-y-0.5 ${
                        reg.isUncertain
                          ? 'bg-amber-50 border-amber-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={reg.selectedForRemoval}
                            onChange={() => handleToggleRegion(reg.id)}
                            className="rounded"
                          />
                          <span>{reg.zoneLabel}</span>
                          {reg.isUncertain && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 font-semibold">
                              Confirm
                            </span>
                          )}
                        </label>
                        {reg.isManual && (
                          <button
                            type="button"
                            onClick={() => handleRemoveManualRegion(reg.id)}
                            className="text-red-600 hover:text-red-800 p-0.5 cursor-pointer"
                            title="Remove box"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 pl-5">{reg.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {activeItem.errorMsg && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {activeItem.errorMsg}
              </div>
            )}

            {/* Approval Actions */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={
                  activeItem.status === 'queued' ||
                  activeItem.status === 'regenerating' ||
                  activeItem.status === 'saving' ||
                  activeItem.status === 'error' ||
                  !activeItem.rendered ||
                  isBatchSaving
                }
                onClick={() => handleApproveCurrent(false)}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {activeItem.status === 'saving' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving to Cloud...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Approve &amp; Save
                  </>
                )}
              </button>

              {items.length > 1 && readyCount === items.length && (
                <button
                  type="button"
                  disabled={isBatchSaving}
                  onClick={handleApproveAllReady}
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isBatchSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Layers className="w-4 h-4" />
                  )}
                  Approve &amp; Save All ({items.length})
                </button>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeItem.status === 'saving' || isBatchSaving}
                  onClick={() => handleApproveCurrent(true)}
                  className="flex-1 py-2 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Use Original (Skip Watermark)
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="py-2 px-4 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
