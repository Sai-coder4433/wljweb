import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Sliders,
  Layers,
  Eye,
  Loader2,
  Stamp,
  CheckCircle2,
  Eraser,
  Plus,
  Trash2,
  ArrowLeftRight,
} from 'lucide-react';
import { WatermarkSettings, WatermarkPosition } from '../../types';
import {
  DetectedWatermarkRegion,
  WatermarkAnalysisResult,
  RenderedImageResult,
  processBatchImagesInBackground,
  renderProcessedProductImage,
} from '../../services/watermarkProcessor';
import { uploadImageToStorage, uploadProcessedBlobToStorage } from '../../services/storageService';
import { saveProcessedWatermarkRecord } from '../../services/firestoreDataService';

export interface WatermarkReviewItemState {
  id: string;
  file: File;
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
  settings: WatermarkSettings;
  folder?: string;
  onCancel: () => void;
  onComplete: (approvedUrls: string[]) => void;
}

type CompareMode = 'side-by-side' | 'split' | 'original' | 'processed';

export const WatermarkReviewModal: React.FC<WatermarkReviewModalProps> = ({
  isOpen,
  files,
  settings,
  folder = 'products',
  onCancel,
  onComplete,
}) => {
  const [items, setItems] = useState<WatermarkReviewItemState[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [compareMode, setCompareMode] = useState<CompareMode>('side-by-side');
  const [splitPercent, setSplitPercent] = useState(50);
  const [showManualAdjust, setShowManualAdjust] = useState(false);
  const [isDrawingBox, setIsDrawingBox] = useState(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);
  const [isBatchSaving, setIsBatchSaving] = useState(false);

  const originalBoxRef = useRef<HTMLDivElement | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Initialize queue & run background batch processing whenever modal opens with files
  useEffect(() => {
    if (!isOpen || files.length === 0) return;

    const initialItems: WatermarkReviewItemState[] = files.map((file, idx) => ({
      id: `wm-item-${Date.now()}-${idx}`,
      file,
      status: 'queued',
      originalUrl: URL.createObjectURL(file),
      regions: [],
      applyOfficialLogo: settings.enabled && !!settings.logoUrl,
      localSettings: { ...settings },
    }));

    setItems(initialItems);
    setActiveIndex(0);
    setShowManualAdjust(false);

    let cancelled = false;

    processBatchImagesInBackground(
      initialItems.map((it) => ({ id: it.id, file: it.file })),
      settings,
      (idx, output) => {
        if (cancelled || !isMountedRef.current) return;
        setItems((prev) =>
          prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  status: 'ready',
                  analysis: output.analysis,
                  rendered: output.rendered,
                  regions: output.analysis.detectedRegions,
                  applyOfficialLogo: output.applyOfficialLogo,
                }
              : item
          )
        );
      },
      (idx, _file, error) => {
        if (cancelled || !isMountedRef.current) return;
        setItems((prev) =>
          prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  status: 'error',
                  errorMsg: error.message || 'Processing failed',
                }
              : item
          )
        );
      }
    );

    return () => {
      cancelled = true;
      initialItems.forEach((it) => {
        URL.revokeObjectURL(it.originalUrl);
      });
    };
  }, [isOpen, files]);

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
      const rendered = await renderProcessedProductImage(target.file, {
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

  // Manual rectangle drawing on Original Preview to mark old watermark
  const getRelativePointer = (clientX: number, clientY: number) => {
    if (!originalBoxRef.current) return { x: 0, y: 0 };
    const rect = originalBoxRef.current.getBoundingClientRect();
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
      reason: 'ॲडमिनने स्वतः निवडलेला जुना वॉटरमार्क भाग',
      isUncertain: false,
      selectedForRemoval: true,
      isManual: true,
    };

    const nextRegions = [...activeItem.regions, newRegion];
    const updatedItem = { ...activeItem, regions: nextRegions };
    updateItem(activeIndex, { regions: nextRegions });
    handleRegenerate(activeIndex, updatedItem);
  };

  // Upload approved image & save metadata reference
  const saveSingleApprovedItem = async (idx: number, useOriginalInstead = false): Promise<string | null> => {
    const item = items[idx];
    if (!item) return null;
    if (item.status === 'approved' && item.savedUrl) return item.savedUrl;

    try {
      updateItem(idx, { status: 'saving', errorMsg: undefined });

      let finalUrl = '';
      if (useOriginalInstead || !item.rendered) {
        const res = await uploadImageToStorage(item.file, folder);
        finalUrl = res.url;
      } else {
        const uploadRes = await uploadProcessedBlobToStorage(item.rendered.blob, item.file.name, folder, {
          aspectRatio: item.rendered.aspectRatioLabel,
          oldWatermarkRemoved: String(item.rendered.oldWatermarkRemoved),
          watermarkApplied: String(item.rendered.watermarkApplied),
        });
        finalUrl = uploadRes.url;

        // Store processed image reference in Firestore asynchronously
        saveProcessedWatermarkRecord({
          id: `wm_${Date.now()}_${idx}`,
          originalName: item.file.name,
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
        errorMsg: err?.message || 'अपलोड करताना त्रुटी आली',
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

  const readyCount = items.filter((i) => i.status !== 'queued').length;
  const approvedCount = items.filter((i) => i.status === 'approved').length;

  return (
    <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[#FAF8F5] text-[#29231F] w-full max-w-6xl rounded-2xl shadow-2xl border border-[#D5C9B8] overflow-hidden my-4 flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#3C0015] text-[#F3F0EA] flex items-center justify-between border-b border-[#A37B30]/40 flex-shrink-0">
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#E0C068] flex items-center gap-2">
              <Stamp className="w-4 h-4 text-[#E0C068]" />
              वॉटरमार्क प्रिव्ह्यू व मंजुरी (Image Preview &amp; Approval)
            </h3>
            <p className="text-[11px] text-[#E8DCC4]/80">
              फोटो तपासून जुना वॉटरमार्क काढा आणि अधिकृत WLJ लोगो लावून सेव्ह करा • {readyCount}/{items.length} तयार
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Batch Queue Strip (when 2+ images uploaded) */}
        {items.length > 1 && (
          <div className="px-5 py-2.5 bg-[#F2EDE4] border-b border-[#D5C9B8] flex items-center gap-2 overflow-x-auto flex-shrink-0">
            <span className="text-[11px] font-bold text-[#3C0015] whitespace-nowrap mr-1">
              बॅच रांग ({approvedCount}/{items.length} पूर्ण):
            </span>
            {items.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition-all flex-shrink-0 cursor-pointer ${
                  idx === activeIndex
                    ? 'bg-[#3C0015] text-[#E0C068] border-[#3C0015] shadow-xs'
                    : 'bg-white text-[#29231F] border-[#D5C9B8] hover:border-[#A37B30]'
                }`}
              >
                <img
                  src={it.rendered?.previewUrl || it.originalUrl}
                  alt={it.file.name}
                  className="w-7 h-9 rounded object-cover border border-white/30"
                />
                <div className="max-w-[110px]">
                  <div className="text-[10px] font-semibold truncate">{it.file.name}</div>
                  <div className="text-[9px] opacity-80 flex items-center gap-1">
                    {it.status === 'queued' && (
                      <>
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        प्रक्रिया सुरू...
                      </>
                    )}
                    {it.status === 'ready' && 'तपासणीसाठी तयार'}
                    {it.status === 'regenerating' && 'पुन्हा तयार होत आहे...'}
                    {it.status === 'saving' && 'सेव्ह होत आहे...'}
                    {it.status === 'approved' && (
                      <span className="text-emerald-400 font-bold flex items-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> मंजूर
                      </span>
                    )}
                    {it.status === 'error' && <span className="text-red-400">त्रुटी</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Main Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Visual Comparison Stage (7 cols) */}
          <div className="lg:col-span-7 space-y-3">
            {/* View Mode Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-xl border border-[#D5C9B8]">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'side-by-side', label: 'आधी व नंतर (Side-by-Side)' },
                    { id: 'split', label: 'स्लायडर तुलना (Compare)' },
                    { id: 'original', label: 'मूळ फोटो (Original)' },
                    { id: 'processed', label: 'अंतिम फोटो (Processed)' },
                  ] as Array<{ id: CompareMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCompareMode(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      compareMode === m.id
                        ? 'bg-[#3C0015] text-[#E0C068] font-bold'
                        : 'text-[#5A4D41] hover:bg-[#FAF8F5]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {activeItem.analysis && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FAF0D8] text-[#3C0015] font-bold border border-[#D7B95F]/50">
                  {activeItem.analysis.width}×{activeItem.analysis.height} ({activeItem.analysis.aspectRatioLabel})
                </span>
              )}
            </div>

            {/* Preview Canvas Area */}
            {activeItem.status === 'queued' ? (
              <div className="h-[420px] bg-white rounded-2xl border border-[#D5C9B8] flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-[#8B2131] animate-spin" />
                <p className="text-xs font-serif font-bold text-[#3C0015]">
                  फोटो विश्लेषण आणि वॉटरमार्क प्रक्रिया सुरू आहे...
                </p>
                <p className="text-[11px] text-[#7A6B5D]">
                  जुना लोगो शोधला जात आहे व दागिन्यांचे तपशील सुरक्षित ठेवले जात आहेत
                </p>
              </div>
            ) : (
              <div className="bg-white p-3 rounded-2xl border border-[#D5C9B8] shadow-xs">
                {/* SIDE BY SIDE */}
                {compareMode === 'side-by-side' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Original with Detection Boxes + Manual Draw */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#5A4D41]">
                        <span>मूळ फोटो (Original)</span>
                        <span className="text-[10px] text-[#8B2131] font-normal">
                          जुना लोगो काढण्यासाठी बॉक्स ड्रॅग करू शकता
                        </span>
                      </div>
                      <div
                        ref={originalBoxRef}
                        onMouseDown={(e) => {
                          const pt = getRelativePointer(e.clientX, e.clientY);
                          setIsDrawingBox(true);
                          setDrawStart(pt);
                          setDrawCurrent(pt);
                        }}
                        onMouseMove={(e) => {
                          if (!isDrawingBox) return;
                          setDrawCurrent(getRelativePointer(e.clientX, e.clientY));
                        }}
                        onMouseUp={handleFinishDrawManualBox}
                        className="relative w-full aspect-[9/16] max-h-[430px] mx-auto rounded-xl overflow-hidden bg-[#1F000B] border border-[#D5C9B8] cursor-crosshair select-none"
                      >
                        <img
                          src={activeItem.originalUrl}
                          alt="Original"
                          className="w-full h-full object-contain pointer-events-none"
                        />

                        {/* Detected & Manual Region Overlays */}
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

                        {/* Active manual drag rectangle */}
                        {isDrawingBox && drawStart && drawCurrent && (
                          <div
                            style={{
                              left: `${Math.min(drawStart.x, drawCurrent.x) * 100}%`,
                              top: `${Math.min(drawStart.y, drawCurrent.y) * 100}%`,
                              width: `${Math.abs(drawCurrent.x - drawStart.x) * 100}%`,
                              height: `${Math.abs(drawCurrent.y - drawStart.y) * 100}%`,
                            }}
                            className="absolute border-2 border-[#E0C068] bg-[#E0C068]/25 pointer-events-none"
                          />
                        )}
                      </div>
                    </div>

                    {/* Processed Image */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#3C0015]">
                        <span>प्रक्रिया केलेला फोटो (Processed)</span>
                        {activeItem.rendered && (
                          <span className="text-[10px] font-mono text-[#7A6B5D] font-normal">
                            {activeItem.rendered.sizeKb} KB
                          </span>
                        )}
                      </div>
                      <div className="relative w-full aspect-[9/16] max-h-[430px] mx-auto rounded-xl overflow-hidden bg-[#1F000B] border border-[#D7B95F]">
                        {activeItem.status === 'regenerating' ? (
                          <div className="w-full h-full flex flex-col items-center justify-center text-[#E0C068] gap-2">
                            <Loader2 className="w-7 h-7 animate-spin" />
                            <span className="text-xs">पुन्हा प्रक्रिया सुरू...</span>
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

                {/* SPLIT BEFORE/AFTER COMPARISON */}
                {compareMode === 'split' && (
                  <div className="space-y-2.5">
                    <div className="relative w-full max-w-[300px] aspect-[9/16] mx-auto rounded-xl overflow-hidden bg-[#1F000B] border-2 border-[#D7B95F] select-none">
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
                        className="absolute inset-y-0 w-0.5 bg-[#E0C068] shadow-[0_0_8px_#000] pointer-events-none"
                      >
                        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#3C0015] border-2 border-[#E0C068] text-[#E0C068] flex items-center justify-center shadow">
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[9px]">
                        आधी (Before)
                      </span>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#3C0015]/90 text-[#E0C068] text-[9px]">
                        नंतर (After)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPercent}
                      onChange={(e) => setSplitPercent(Number(e.target.value))}
                      className="w-full max-w-[300px] mx-auto block accent-[#3C0015] cursor-pointer"
                    />
                  </div>
                )}

                {/* SINGLE ORIGINAL OR PROCESSED */}
                {(compareMode === 'original' || compareMode === 'processed') && (
                  <div className="relative w-full max-w-[310px] aspect-[9/16] mx-auto rounded-xl overflow-hidden bg-[#1F000B] border border-[#D5C9B8]">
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

          {/* RIGHT: Detection Analysis, Manual Adjustments & Approval (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Official Logo Duplicate Guard Alert */}
            {activeItem.analysis?.officialLogoMatch.detected && (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 space-y-2">
                <div className="flex items-start gap-2 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <span>
                    या फोटोवर अधिकृत WLJ लोगो आधीपासूनच आढळला ({activeItem.analysis.officialLogoMatch.zoneLabel} •{' '}
                    {Math.round(activeItem.analysis.officialLogoMatch.confidence * 100)}%)
                  </span>
                </div>
                <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!activeItem.applyOfficialLogo}
                    onChange={(e) => {
                      const nextApply = !e.target.checked;
                      const updated = { ...activeItem, applyOfficialLogo: nextApply };
                      updateItem(activeIndex, { applyOfficialLogo: nextApply });
                      handleRegenerate(activeIndex, updated);
                    }}
                    className="rounded text-blue-700"
                  />
                  <span>डुप्लिकेट लोगो टाळा (नवीन लोगो पुन्हा लावू नका)</span>
                </label>
              </div>
            )}

            {/* Jewellery Protection Warning */}
            {activeItem.analysis?.placementOverlapsJewellery && activeItem.applyOfficialLogo && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>{activeItem.analysis.jewelleryCoverageWarning}</span>
              </div>
            )}

            {/* Detected Old Watermarks Card */}
            <div className="bg-white p-4 rounded-xl border border-[#D5C9B8] space-y-3">
              <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-2">
                <h4 className="text-xs font-serif font-bold text-[#3C0015] flex items-center gap-1.5">
                  <Eraser className="w-3.5 h-3.5 text-[#8B2131]" />
                  जुना वॉटरमार्क शोध (Existing Watermark Detection)
                </h4>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#FAF8F5] border border-[#E5DFD5] font-mono">
                  {activeItem.regions.length} आढळले
                </span>
              </div>

              {activeItem.regions.length === 0 ? (
                <p className="text-[11px] text-[#7A6B5D] leading-relaxed">
                  कोपऱ्यांमध्ये कोणताही जुना बाह्य वॉटरमार्क आढळला नाही. आवश्यक असल्यास मूळ फोटोवर माऊस ड्रॅग करून स्वतः भाग निवडू शकता.
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {activeItem.regions.map((reg) => (
                    <div
                      key={reg.id}
                      className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                        reg.isUncertain
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-[#FAF8F5] border-[#E5DFD5]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer font-semibold text-[#29231F]">
                          <input
                            type="checkbox"
                            checked={reg.selectedForRemoval}
                            onChange={() => handleToggleRegion(reg.id)}
                            className="rounded text-[#3C0015]"
                          />
                          <span>{reg.zoneLabel}</span>
                          {reg.isUncertain && (
                            <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 font-bold">
                              खात्री करा (Uncertain)
                            </span>
                          )}
                        </label>
                        {reg.isManual && (
                          <button
                            type="button"
                            onClick={() => handleRemoveManualRegion(reg.id)}
                            className="text-red-600 hover:text-red-800 p-0.5 cursor-pointer"
                            title="बॉक्स काढा"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[10.5px] text-[#7A6B5D] pl-5">{reg.reason}</p>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleRegenerate(activeIndex)}
                disabled={activeItem.status === 'queued' || activeItem.status === 'regenerating'}
                className="w-full py-2 px-3 rounded-xl bg-[#FAF0D8] hover:bg-[#F3E2BA] text-[#3C0015] border border-[#D7B95F] text-xs font-serif font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${activeItem.status === 'regenerating' ? 'animate-spin' : ''}`} />
                पुन्हा तयार करा (Regenerate Preview)
              </button>
            </div>

            {/* Manual Watermark Adjustment Accordion */}
            <div className="bg-white p-4 rounded-xl border border-[#D5C9B8] space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowManualAdjust(!showManualAdjust)}
                  className="text-xs font-serif font-bold text-[#3C0015] flex items-center gap-1.5 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-[#8B2131]" />
                  <span>लोगो आकार व जागा बदला (Manual Adjustment)</span>
                </button>
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeItem.applyOfficialLogo}
                    disabled={!settings.logoUrl}
                    onChange={(e) => {
                      const updated = { ...activeItem, applyOfficialLogo: e.target.checked };
                      updateItem(activeIndex, { applyOfficialLogo: e.target.checked });
                      handleRegenerate(activeIndex, updated);
                    }}
                    className="rounded text-[#3C0015]"
                  />
                  <span>WLJ लोगो लावा</span>
                </label>
              </div>

              {showManualAdjust && (
                <div className="pt-2 border-t border-[#E5DFD5] space-y-3 animate-in fade-in duration-150">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'custom'] as WatermarkPosition[]
                    ).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => {
                          const nextSettings = { ...activeItem.localSettings, position: pos };
                          updateItem(activeIndex, { localSettings: nextSettings });
                        }}
                        className={`py-1 px-2 rounded-lg text-[10px] border cursor-pointer ${
                          activeItem.localSettings.position === pos
                            ? 'bg-[#3C0015] text-[#E0C068] border-[#3C0015] font-bold'
                            : 'bg-[#FAF8F5] text-[#5A4D41] border-[#D5C9B8]'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-0.5">
                      <span>आकार (Size)</span>
                      <span className="font-mono font-bold">{activeItem.localSettings.sizePercent}%</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={45}
                      value={activeItem.localSettings.sizePercent}
                      onChange={(e) =>
                        updateItem(activeIndex, {
                          localSettings: {
                            ...activeItem.localSettings,
                            sizePercent: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[#3C0015]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-0.5">
                      <span>पारदर्शकता (Opacity)</span>
                      <span className="font-mono font-bold">{activeItem.localSettings.opacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={activeItem.localSettings.opacity}
                      onChange={(e) =>
                        updateItem(activeIndex, {
                          localSettings: {
                            ...activeItem.localSettings,
                            opacity: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[#3C0015]"
                    />
                  </div>

                  {activeItem.localSettings.position === 'custom' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px]">X: {activeItem.localSettings.customX}%</span>
                        <input
                          type="range"
                          min={5}
                          max={95}
                          value={activeItem.localSettings.customX}
                          onChange={(e) =>
                            updateItem(activeIndex, {
                              localSettings: {
                                ...activeItem.localSettings,
                                customX: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-[#3C0015]"
                        />
                      </div>
                      <div>
                        <span className="text-[10px]">Y: {activeItem.localSettings.customY}%</span>
                        <input
                          type="range"
                          min={5}
                          max={95}
                          value={activeItem.localSettings.customY}
                          onChange={(e) =>
                            updateItem(activeIndex, {
                              localSettings: {
                                ...activeItem.localSettings,
                                customY: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-[#3C0015]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRegenerate(activeIndex)}
                    className="w-full py-1.5 rounded-lg bg-[#3C0015] text-[#E0C068] text-[11px] font-bold cursor-pointer"
                  >
                    बदल लागू करा (Apply &amp; Regenerate)
                  </button>
                </div>
              )}
            </div>

            {activeItem.errorMsg && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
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
                  isBatchSaving
                }
                onClick={() => handleApproveCurrent(false)}
                className="w-full py-3 px-4 rounded-xl bg-[#3C0015] hover:bg-[#500018] text-[#E0C068] text-xs font-serif font-bold tracking-wider uppercase shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {activeItem.status === 'saving' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    क्लाऊडवर सेव्ह होत आहे...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    मंजूर करा व सेव्ह करा (Approve &amp; Save)
                  </>
                )}
              </button>

              {items.length > 1 && readyCount === items.length && (
                <button
                  type="button"
                  disabled={isBatchSaving}
                  onClick={handleApproveAllReady}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-serif font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isBatchSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Layers className="w-4 h-4" />
                  )}
                  सर्व {items.length} फोटो एकदम मंजूर व सेव्ह करा
                </button>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeItem.status === 'saving' || isBatchSaving}
                  onClick={() => handleApproveCurrent(true)}
                  className="flex-1 py-2 px-3 rounded-xl border border-[#D5C9B8] bg-white hover:bg-[#FAF8F5] text-[11px] font-medium text-[#5A4D41] cursor-pointer"
                >
                  मूळ फोटो तसाच वापरा (Skip Watermark)
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="py-2 px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-[11px] font-medium text-red-700 cursor-pointer"
                >
                  रद्द करा
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
